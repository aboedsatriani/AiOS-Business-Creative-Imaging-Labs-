import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AspectRatio,
  BOOTSTRAPPED_ADMIN_EMAIL,
  CORE_LIMITS,
  CORE_SEED_MODELS,
  CORE_SEED_PRESETS,
  CoreAdminAuditLog,
  CoreCreditLedgerEntry,
  CoreCurrency,
  CoreGenerationJob,
  CoreJobMode,
  CoreModelRegistryItem,
  CorePaymentGateway,
  CorePaymentTransaction,
  CorePromptPreset,
  CoreResolution,
  CoreUserProfile,
  CostCalculationResult,
  sanitizeString,
  WELCOME_BONUS_CREDITS,
} from '../types/coreEngine';
import {
  assertGenerationEntitlement,
  calculateEngineJobCost,
  EngineAccessError,
  getTierLimits,
  isResolutionSupportedByModel,
  SUPPORTED_ASPECT_RATIOS,
  toEngineUser,
  toModelConfig,
  toPromptPresetRecord,
} from '../lib/enginePolicy';
import {
  PromptPolicyError,
  sanitizeAndValidatePrompt,
} from '../engine/prompt-engine/policy-guard';
import {
  compileSmartPrompt,
  type CompiledPromptPayload,
} from '../engine/prompt-engine/compiler';

function toDate(value: unknown): Date {
  if (value instanceof Timestamp) {
    return value.toDate();
  }
  if (value instanceof Date) {
    return value;
  }
  return new Date();
}

function toOptionalDate(value: unknown): Date | null {
  if (!value) {
    return null;
  }
  return toDate(value);
}

export function generateCoreId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14) + Date.now().toString(36);
  return `${prefix}_${randomPart}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
}

export function mapUserProfileDoc(data: Record<string, unknown>, id: string): CoreUserProfile {
  return {
    id,
    email: String(data.email ?? ''),
    full_name: typeof data.full_name === 'string' ? data.full_name : null,
    avatar_url: typeof data.avatar_url === 'string' ? data.avatar_url : null,
    oauth_provider: data.oauth_provider === 'apple' ? 'apple' : 'google',
    oauth_provider_id: String(data.oauth_provider_id ?? id),
    is_private_relay: Boolean(data.is_private_relay),
    role: data.role === 'ADMIN' ? 'ADMIN' : 'USER',
    tier: data.tier === 'PRO' ? 'PRO' : 'FREE',
    pro_expires_at: toOptionalDate(data.pro_expires_at),
    is_suspended: Boolean(data.is_suspended),
    credit_balance: Number(data.credit_balance ?? 0),
    last_ledger_id: typeof data.last_ledger_id === 'string' ? data.last_ledger_id : null,
    last_login_at: toDate(data.last_login_at),
    created_at: toDate(data.created_at),
    updated_at: toDate(data.updated_at),
  };
}

/**
 * Syncs the authenticated Firebase user to `/users/{uid}` and atomically grants
 * the one-time idempotent welcome bonus (`welcome_{uid}`) on first login.
 */
export async function syncAuthenticatedUser(
  firebaseUser: FirebaseUser,
): Promise<CoreUserProfile> {
  const uid = firebaseUser.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  const welcomeLedgerId = `welcome_${uid}`;
  const welcomeLedgerRef = doc(db, 'credit_ledger', welcomeLedgerId);
  const email = sanitizeString(firebaseUser.email ?? '', 254);
  const fullName = firebaseUser.displayName
    ? sanitizeString(firebaseUser.displayName, CORE_LIMITS.FULL_NAME_MAX)
    : null;
  const avatarUrl = firebaseUser.photoURL
    ? sanitizeString(firebaseUser.photoURL, CORE_LIMITS.AVATAR_URL_MAX)
    : null;
  const providerData = firebaseUser.providerData[0];
  const oauthProvider = providerData?.providerId === 'apple.com' ? 'apple' : 'google';
  const oauthProviderId = sanitizeString(providerData?.uid ?? uid, 128);
  const isPrivateRelay = email.endsWith('@privaterelay.appleid.com');
  const isBootstrappedAdmin =
    firebaseUser.emailVerified && email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

  try {
    await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(userRef);
      if (!existingSnap.exists()) {
        tx.set(userRef, {
          id: uid,
          email,
          full_name: fullName,
          avatar_url: avatarUrl,
          oauth_provider: oauthProvider,
          oauth_provider_id: oauthProviderId,
          is_private_relay: isPrivateRelay,
          role: isBootstrappedAdmin ? 'ADMIN' : 'USER',
          tier: isBootstrappedAdmin ? 'PRO' : 'FREE',
          pro_expires_at: isBootstrappedAdmin
            ? Timestamp.fromDate(new Date(Date.now() + 3650 * 86400 * 1000))
            : null,
          is_suspended: false,
          credit_balance: WELCOME_BONUS_CREDITS,
          last_ledger_id: welcomeLedgerId,
          last_login_at: serverTimestamp(),
          created_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        });

        tx.set(welcomeLedgerRef, {
          user_id: uid,
          job_id: null,
          entry_type: 'BONUS',
          amount: WELCOME_BONUS_CREDITS,
          idempotency_key: welcomeLedgerId,
          metadata: {
            source: 'welcome_onboarding',
            note: 'Saldo awal studio Core Engine',
          },
          created_at: serverTimestamp(),
        });
      } else {
        tx.update(userRef, {
          full_name: fullName,
          avatar_url: avatarUrl,
          last_login_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        });
      }
    });

    const refreshed = await runTransaction(db, async (tx) => tx.get(userRef));
    return mapUserProfileDoc(refreshed.data() as Record<string, unknown>, uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

/**
 * Loads active models from `model_registry` (falls back to bundled seed models if not yet seeded).
 */
export async function listActiveCoreModels(): Promise<{
  models: CoreModelRegistryItem[];
  seededInDb: boolean;
}> {
  const path = 'model_registry';
  try {
    const q = query(
      collection(db, path),
      where('is_active', '==', true),
      limit(25),
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return { models: [...CORE_SEED_MODELS], seededInDb: false };
    }
    const items: CoreModelRegistryItem[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        slug: String(data.slug ?? d.id),
        display_name: String(data.display_name ?? d.id),
        provider: data.provider as CoreModelRegistryItem['provider'],
        provider_model_id: String(data.provider_model_id ?? ''),
        prompt_strategy: data.prompt_strategy as CoreModelRegistryItem['prompt_strategy'],
        base_credit_cost: Number(data.base_credit_cost ?? 1),
        api_unit_cost_usd: Number(data.api_unit_cost_usd ?? 0),
        is_pro_only: Boolean(data.is_pro_only),
        max_resolution: data.max_resolution as CoreResolution,
        is_active: Boolean(data.is_active),
        created_at: toDate(data.created_at),
      };
    });
    return { models: items, seededInDb: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Loads active prompt presets from `prompt_presets` (falls back to bundled presets if not yet seeded).
 */
export async function listActivePromptPresets(): Promise<{
  presets: CorePromptPreset[];
  seededInDb: boolean;
}> {
  const path = 'prompt_presets';
  try {
    const q = query(
      collection(db, path),
      where('is_active', '==', true),
      limit(25),
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return { presets: [...CORE_SEED_PRESETS], seededInDb: false };
    }
    const items: CorePromptPreset[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        slug: String(data.slug ?? d.id),
        category: String(data.category ?? 'Studio'),
        style_name: String(data.style_name ?? d.id),
        template_blocks: (data.template_blocks ?? {}) as Record<string, string>,
        negative_prompt: typeof data.negative_prompt === 'string' ? data.negative_prompt : null,
        default_params: (data.default_params ?? {}) as Record<string, string | number | boolean>,
        is_pro_only: Boolean(data.is_pro_only),
        is_active: Boolean(data.is_active),
        created_at: toDate(data.created_at),
      };
    });
    return { presets: items, seededInDb: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Explicit Admin action to seed `model_registry` and `prompt_presets` from 001_core_engine.sql
 * and write an immutable audit entry to `admin_audit_logs`.
 */
export async function seedCoreCatalogAsAdmin(adminUid: string): Promise<void> {
  const path = 'model_registry';
  try {
    const batch = writeBatch(db);
    for (const model of CORE_SEED_MODELS) {
      batch.set(doc(db, 'model_registry', model.slug), {
        slug: model.slug,
        display_name: model.display_name,
        provider: model.provider,
        provider_model_id: model.provider_model_id,
        prompt_strategy: model.prompt_strategy,
        base_credit_cost: model.base_credit_cost,
        api_unit_cost_usd: model.api_unit_cost_usd,
        is_pro_only: model.is_pro_only,
        max_resolution: model.max_resolution,
        is_active: model.is_active,
        created_at: serverTimestamp(),
      });
    }
    for (const preset of CORE_SEED_PRESETS) {
      batch.set(doc(db, 'prompt_presets', preset.slug), {
        slug: preset.slug,
        category: preset.category,
        style_name: preset.style_name,
        template_blocks: preset.template_blocks,
        negative_prompt: preset.negative_prompt ?? null,
        default_params: preset.default_params,
        is_pro_only: preset.is_pro_only,
        is_active: preset.is_active,
        created_at: serverTimestamp(),
      });
    }

    const auditId = generateCoreId('audit_seed');
    batch.set(doc(db, 'admin_audit_logs', auditId), {
      admin_id: adminUid,
      action: 'SEED_CORE_CATALOG',
      target_user_id: null,
      before_state: { models_count: 0, presets_count: 0 },
      after_state: {
        models_count: CORE_SEED_MODELS.length,
        presets_count: CORE_SEED_PRESETS.length,
      },
      created_at: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface HoldAndQueueJobInput {
  userId: string;
  model: CoreModelRegistryItem;
  preset?: CorePromptPreset | null;
  mode: CoreJobMode;
  resolution: CoreResolution;
  aspectRatio: string;
  batchSize: number;
  rawPrompt: string;
  negativePrompt?: string;
  seed?: number;
  creativityLevel?: number;
  activeJobCount?: number;
}

/**
 * Atomic equivalent of `hold_user_credits(...)` + `INSERT INTO generation_jobs`.
 * Prevents concurrent double-spend and enforces TierLimits + cost breakdown inside a Firestore transaction.
 */
export async function holdCreditsAndQueueJob(
  input: HoldAndQueueJobInput,
): Promise<{
  jobId: string;
  creditCost: number;
  costBreakdown: CostCalculationResult;
  compiledPrompt: string;
  compiledPayload: CompiledPromptPayload;
  detectedLanguage: 'id' | 'en';
}> {
  const cleanRawPrompt = sanitizeAndValidatePrompt(input.rawPrompt);

  const safeBatch = Math.min(
    CORE_LIMITS.MAX_BATCH_SIZE,
    Math.max(1, Math.floor(input.batchSize)),
  );
  const safeAspectRatio: AspectRatio = (
    SUPPORTED_ASPECT_RATIOS as readonly string[]
  ).includes(input.aspectRatio)
    ? (input.aspectRatio as AspectRatio)
    : '1:1';

  const compiledPayload = await compileSmartPrompt(
    {
      userPrompt: cleanRawPrompt,
      mode: input.mode,
      resolution: input.resolution,
      aspectRatio: safeAspectRatio,
      batchSize: safeBatch,
      seed: input.seed,
      creativityLevel: input.creativityLevel,
    },
    toModelConfig(input.model),
    toPromptPresetRecord(input.preset),
  );

  const compiledPrompt = sanitizeString(
    compiledPayload.positivePrompt,
    CORE_LIMITS.COMPILED_PROMPT_MAX,
  );
  const cleanNegative = input.negativePrompt
    ? sanitizeString(input.negativePrompt, CORE_LIMITS.NEGATIVE_PROMPT_MAX)
    : compiledPayload.negativePrompt
      ? sanitizeString(compiledPayload.negativePrompt, CORE_LIMITS.NEGATIVE_PROMPT_MAX)
      : null;

  const costResult = calculateEngineJobCost({
    baseModelWeight: input.model.base_credit_cost,
    resolution: input.resolution,
    mode: input.mode,
    batchSize: safeBatch,
  });
  const creditCost = costResult.totalCredits;

  const jobId = generateCoreId('job');
  const holdLedgerId = `hold_${jobId}`;

  const userRef = doc(db, 'users', input.userId);
  const modelRef = doc(db, 'model_registry', input.model.slug);
  const jobRef = doc(db, 'generation_jobs', jobId);
  const holdRef = doc(db, 'credit_ledger', holdLedgerId);

  try {
    await runTransaction(db, async (tx) => {
      const [userSnap, modelSnap, existingHoldSnap] = await Promise.all([
        tx.get(userRef),
        tx.get(modelRef),
        tx.get(holdRef),
      ]);

      if (existingHoldSnap.exists()) {
        return; // Idempotent retry
      }
      if (!userSnap.exists()) {
        throw new Error('Profil pengguna belum tersinkronisasi.');
      }
      const userData = userSnap.data();
      const profile = mapUserProfileDoc(userData, input.userId);

      if (!modelSnap.exists() || !modelSnap.data().is_active) {
        throw new Error(
          `Model "${input.model.display_name}" belum di-seed di database. Admin dapat klik "Seed Katalog Core" terlebih dahulu.`,
        );
      }

      const dbModelData = modelSnap.data();
      const dbModelConfig = toModelConfig({
        slug: String(dbModelData.slug ?? input.model.slug),
        display_name: String(dbModelData.display_name ?? input.model.display_name),
        provider: dbModelData.provider as CoreModelRegistryItem['provider'],
        provider_model_id: String(
          dbModelData.provider_model_id ?? input.model.provider_model_id,
        ),
        prompt_strategy:
          dbModelData.prompt_strategy as CoreModelRegistryItem['prompt_strategy'],
        base_credit_cost: Number(
          dbModelData.base_credit_cost ?? input.model.base_credit_cost,
        ),
        api_unit_cost_usd: Number(
          dbModelData.api_unit_cost_usd ?? input.model.api_unit_cost_usd,
        ),
        is_pro_only: Boolean(dbModelData.is_pro_only),
        max_resolution: dbModelData.max_resolution as CoreResolution,
        is_active: Boolean(dbModelData.is_active),
      });

      const currentBalance = Number(userData.credit_balance ?? 0);
      const { effectiveTier } = assertGenerationEntitlement({
        user: toEngineUser(profile),
        model: dbModelConfig,
        mode: input.mode,
        resolution: input.resolution,
        activeJobsCount: input.activeJobCount ?? 0,
        currentCreditBalance: currentBalance,
        requiredCredits: creditCost,
      });

      if (!isResolutionSupportedByModel(input.resolution, dbModelConfig.maxResolution)) {
        throw new EngineAccessError(
          403,
          'RESOLUTION_LOCKED',
          `Model "${dbModelConfig.displayName}" mendukung resolusi maksimal ${dbModelConfig.maxResolution}.`,
        );
      }

      const limits = getTierLimits(effectiveTier);
      const nextBalance = currentBalance - creditCost;

      const jobParams: Record<string, string | number | boolean> = {
        provider: input.model.provider,
        provider_model_id: input.model.provider_model_id,
        prompt_strategy: input.model.prompt_strategy,
        queue_priority: limits.queuePriority,
        apply_watermark: limits.applyWatermark,
        base_weight: costResult.breakdown.baseWeight,
        resolution_multiplier: costResult.breakdown.resolutionMultiplier,
        mode_multiplier: costResult.breakdown.modeMultiplier,
        detected_language: compiledPayload.detectedLanguage,
        used_llm_normalizer: compiledPayload.usedLlmNormalizer,
        seed: compiledPayload.providerParams.seed,
        steps: compiledPayload.providerParams.steps,
        guidance_scale: compiledPayload.providerParams.guidanceScale,
      };
      if (typeof compiledPayload.providerParams.denoisingStrength === 'number') {
        jobParams.denoising_strength = compiledPayload.providerParams.denoisingStrength;
      }
      if (typeof compiledPayload.providerParams.scaleFactor === 'number') {
        jobParams.scale_factor = compiledPayload.providerParams.scaleFactor;
      }

      tx.set(jobRef, {
        user_id: input.userId,
        model_id: input.model.slug,
        preset_id: input.preset?.slug ?? null,
        mode: input.mode,
        resolution: input.resolution,
        aspect_ratio: safeAspectRatio,
        batch_size: safeBatch,
        raw_prompt: cleanRawPrompt,
        compiled_prompt: compiledPrompt,
        negative_prompt: cleanNegative,
        params: jobParams,
        credit_cost: creditCost,
        status: 'QUEUED',
        output_storage_keys: [],
        error_message: null,
        latency_ms: null,
        started_at: null,
        completed_at: null,
        created_at: serverTimestamp(),
      });

      tx.set(holdRef, {
        user_id: input.userId,
        job_id: jobId,
        entry_type: 'HOLD',
        amount: -creditCost,
        idempotency_key: holdLedgerId,
        metadata: {
          model_slug: input.model.slug,
          mode: input.mode,
          resolution: input.resolution,
          batch_size: safeBatch,
        },
        created_at: serverTimestamp(),
      });

      tx.update(userRef, {
        credit_balance: nextBalance,
        last_ledger_id: holdLedgerId,
        updated_at: serverTimestamp(),
      });
    });

    return {
      jobId,
      creditCost,
      costBreakdown: costResult,
      compiledPrompt,
      compiledPayload,
      detectedLanguage: compiledPayload.detectedLanguage,
    };
  } catch (error) {
    if (error instanceof EngineAccessError || error instanceof PromptPolicyError) {
      throw error;
    }
    if (
      error instanceof Error &&
      (error.message.includes('belum di-seed') ||
        error.message.includes('belum tersinkronisasi'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `generation_jobs/${jobId}`);
  }
}

export async function markJobProcessing(jobId: string): Promise<void> {
  const path = `generation_jobs/${jobId}`;
  try {
    await updateDoc(doc(db, 'generation_jobs', jobId), {
      status: 'PROCESSING',
      started_at: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Atomic equivalent of `commit_job_debit(p_job_id)`.
 * Transitions `HOLD -> DEBIT` and locks `generation_jobs/{jobId}` into terminal `COMPLETED`.
 */
export async function commitJobDebit(
  jobId: string,
  outputStorageKeys: string[],
  latencyMs: number,
): Promise<boolean> {
  const path = `credit_ledger/hold_${jobId}`;
  const jobRef = doc(db, 'generation_jobs', jobId);
  const holdRef = doc(db, 'credit_ledger', `hold_${jobId}`);
  const safeKeys = outputStorageKeys
    .slice(0, CORE_LIMITS.MAX_BATCH_SIZE)
    .map((k) => sanitizeString(k, 512))
    .filter(Boolean);
  const safeLatency = Math.max(0, Math.min(600000, Math.round(latencyMs)));

  try {
    return await runTransaction(db, async (tx) => {
      const [jobSnap, holdSnap] = await Promise.all([tx.get(jobRef), tx.get(holdRef)]);
      if (!jobSnap.exists() || !holdSnap.exists()) {
        return false;
      }
      if (holdSnap.data().entry_type !== 'HOLD') {
        return false;
      }

      tx.update(holdRef, {
        entry_type: 'DEBIT',
      });

      tx.update(jobRef, {
        status: 'COMPLETED',
        output_storage_keys: safeKeys,
        latency_ms: safeLatency,
        completed_at: serverTimestamp(),
      });

      return true;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Atomic, idempotent equivalent of `refund_job_credits(p_job_id)`.
 * Refunds held credits strictly when job transitions to terminal `FAILED`.
 */
export async function refundJobCredits(
  jobId: string,
  errorMessage: string,
  latencyMs: number,
): Promise<boolean> {
  const refundLedgerId = `refund_${jobId}`;
  const path = `credit_ledger/${refundLedgerId}`;
  const jobRef = doc(db, 'generation_jobs', jobId);
  const holdRef = doc(db, 'credit_ledger', `hold_${jobId}`);
  const refundRef = doc(db, 'credit_ledger', refundLedgerId);
  const safeMessage = sanitizeString(errorMessage, CORE_LIMITS.ERROR_MESSAGE_MAX);
  const safeLatency = Math.max(0, Math.min(600000, Math.round(latencyMs)));

  try {
    return await runTransaction(db, async (tx) => {
      const [jobSnap, holdSnap, existingRefundSnap] = await Promise.all([
        tx.get(jobRef),
        tx.get(holdRef),
        tx.get(refundRef),
      ]);

      if (!jobSnap.exists() || !holdSnap.exists()) {
        return false;
      }
      if (existingRefundSnap.exists()) {
        return true; // Idempotent: already refunded
      }

      const holdData = holdSnap.data();
      const uid = String(holdData.user_id);
      const refundAmount = Math.abs(Number(holdData.amount));
      const userRef = doc(db, 'users', uid);
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) {
        return false;
      }
      const nextBalance = Number(userSnap.data().credit_balance ?? 0) + refundAmount;

      tx.update(jobRef, {
        status: 'FAILED',
        error_message: safeMessage,
        latency_ms: safeLatency,
        completed_at: serverTimestamp(),
      });

      tx.set(refundRef, {
        user_id: uid,
        job_id: jobId,
        entry_type: 'REFUND',
        amount: refundAmount,
        idempotency_key: refundLedgerId,
        metadata: {
          reason: safeMessage,
          refunded_from: `hold_${jobId}`,
        },
        created_at: serverTimestamp(),
      });

      tx.update(userRef, {
        credit_balance: nextBalance,
        last_ledger_id: refundLedgerId,
        updated_at: serverTimestamp(),
      });

      return true;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listUserJobs(userId: string): Promise<CoreGenerationJob[]> {
  const path = 'generation_jobs';
  try {
    const q = query(
      collection(db, path),
      where('user_id', '==', userId),
      orderBy('created_at', 'desc'),
      limit(20),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        user_id: String(data.user_id),
        model_id: String(data.model_id),
        preset_id: typeof data.preset_id === 'string' ? data.preset_id : null,
        mode: data.mode as CoreJobMode,
        resolution: data.resolution as CoreResolution,
        aspect_ratio: String(data.aspect_ratio ?? '1:1'),
        batch_size: Number(data.batch_size ?? 1),
        raw_prompt: String(data.raw_prompt ?? ''),
        compiled_prompt: String(data.compiled_prompt ?? ''),
        negative_prompt: typeof data.negative_prompt === 'string' ? data.negative_prompt : null,
        params: (data.params ?? {}) as Record<string, string | number | boolean>,
        credit_cost: Number(data.credit_cost ?? 0),
        status: data.status as CoreGenerationJob['status'],
        output_storage_keys: Array.isArray(data.output_storage_keys)
          ? (data.output_storage_keys as string[])
          : [],
        error_message: typeof data.error_message === 'string' ? data.error_message : null,
        latency_ms: typeof data.latency_ms === 'number' ? data.latency_ms : null,
        started_at: toOptionalDate(data.started_at),
        completed_at: toOptionalDate(data.completed_at),
        created_at: toDate(data.created_at),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listUserCreditLedger(
  userId: string,
): Promise<CoreCreditLedgerEntry[]> {
  const path = 'credit_ledger';
  try {
    const q = query(
      collection(db, path),
      where('user_id', '==', userId),
      orderBy('created_at', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        user_id: String(data.user_id),
        job_id: typeof data.job_id === 'string' ? data.job_id : null,
        entry_type: data.entry_type as CoreCreditLedgerEntry['entry_type'],
        amount: Number(data.amount ?? 0),
        idempotency_key: String(data.idempotency_key ?? d.id),
        metadata: (data.metadata ?? {}) as Record<string, string | number | boolean>,
        created_at: toDate(data.created_at),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createPaymentCheckoutIntent(params: {
  userId: string;
  gateway: CorePaymentGateway;
  planCode: string;
  currency: CoreCurrency;
  amount: number;
}): Promise<string> {
  const externalTxId = generateCoreId(`tx_${params.gateway}`);
  const path = `payment_transactions/${externalTxId}`;
  try {
    await runTransaction(db, async (tx) => {
      tx.set(doc(db, 'payment_transactions', externalTxId), {
        user_id: params.userId,
        gateway: params.gateway,
        external_tx_id: externalTxId,
        plan_code: sanitizeString(params.planCode, 64),
        currency: params.currency,
        amount: Number(params.amount),
        credits_granted: 0,
        pro_days_granted: 0,
        status: 'PENDING',
        email_sent_at: null,
        webhook_payload: {
          checkout_channel: 'studio_web',
          idempotent: true,
        },
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
    });
    return externalTxId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listUserPaymentTransactions(
  userId: string,
): Promise<CorePaymentTransaction[]> {
  const path = 'payment_transactions';
  try {
    const q = query(
      collection(db, path),
      where('user_id', '==', userId),
      orderBy('created_at', 'desc'),
      limit(15),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        user_id: String(data.user_id),
        gateway: data.gateway as CorePaymentGateway,
        external_tx_id: String(data.external_tx_id ?? d.id),
        plan_code: String(data.plan_code ?? ''),
        currency: data.currency as CoreCurrency,
        amount: Number(data.amount ?? 0),
        credits_granted: Number(data.credits_granted ?? 0),
        pro_days_granted: Number(data.pro_days_granted ?? 0),
        status: data.status as CorePaymentTransaction['status'],
        email_sent_at: toOptionalDate(data.email_sent_at),
        webhook_payload: (data.webhook_payload ?? {}) as Record<
          string,
          string | number | boolean
        >,
        created_at: toDate(data.created_at),
        updated_at: toDate(data.updated_at),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function settlePaymentAsAdmin(params: {
  adminUid: string;
  txId: string;
  creditsToGrant: number;
  proDaysToGrant: number;
}): Promise<void> {
  const txRef = doc(db, 'payment_transactions', params.txId);
  const topupLedgerId = `topup_${params.txId}`;
  const topupLedgerRef = doc(db, 'credit_ledger', topupLedgerId);
  const auditRef = doc(db, 'admin_audit_logs', generateCoreId('audit_pay'));

  try {
    await runTransaction(db, async (tx) => {
      const txSnap = await tx.get(txRef);
      if (!txSnap.exists()) {
        throw new Error('Transaksi pembayaran tidak ditemukan.');
      }
      const txData = txSnap.data();
      if (txData.status !== 'PENDING') {
        return; // Idempotent webhook settlement
      }

      const targetUid = String(txData.user_id);
      const userRef = doc(db, 'users', targetUid);
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) {
        throw new Error('Pengguna target transaksi tidak ditemukan.');
      }
      const userData = userSnap.data();
      const prevBalance = Number(userData.credit_balance ?? 0);
      const nextBalance = prevBalance + params.creditsToGrant;

      const proExpiry =
        params.proDaysToGrant > 0
          ? Timestamp.fromDate(
              new Date(Date.now() + params.proDaysToGrant * 86400 * 1000),
            )
          : userData.pro_expires_at ?? null;

      tx.update(txRef, {
        status: 'PAID',
        credits_granted: params.creditsToGrant,
        pro_days_granted: params.proDaysToGrant,
        email_sent_at: serverTimestamp(),
        webhook_payload: {
          settled_by: params.adminUid,
          verified: true,
        },
        updated_at: serverTimestamp(),
      });

      if (params.creditsToGrant > 0) {
        tx.set(topupLedgerRef, {
          user_id: targetUid,
          job_id: null,
          entry_type: 'TOPUP',
          amount: params.creditsToGrant,
          idempotency_key: topupLedgerId,
          metadata: {
            external_tx_id: params.txId,
            plan_code: String(txData.plan_code ?? ''),
          },
          created_at: serverTimestamp(),
        });
      }

      tx.update(userRef, {
        credit_balance: nextBalance,
        tier: params.proDaysToGrant > 0 ? 'PRO' : userData.tier,
        pro_expires_at: proExpiry,
        last_ledger_id: params.creditsToGrant > 0 ? topupLedgerId : userData.last_ledger_id ?? null,
        updated_at: serverTimestamp(),
      });

      tx.set(auditRef, {
        admin_id: params.adminUid,
        action: 'SETTLE_PAYMENT_TX',
        target_user_id: targetUid,
        before_state: {
          credit_balance: prevBalance,
          tier: String(userData.tier ?? 'FREE'),
          status: 'PENDING',
        },
        after_state: {
          credit_balance: nextBalance,
          tier: params.proDaysToGrant > 0 ? 'PRO' : String(userData.tier ?? 'FREE'),
          status: 'PAID',
        },
        created_at: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `payment_transactions/${params.txId}`);
  }
}

export async function listAdminAuditLogs(): Promise<CoreAdminAuditLog[]> {
  const path = 'admin_audit_logs';
  try {
    const q = query(
      collection(db, path),
      orderBy('created_at', 'desc'),
      limit(15),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        admin_id: String(data.admin_id),
        action: String(data.action),
        target_user_id: typeof data.target_user_id === 'string' ? data.target_user_id : null,
        before_state: (data.before_state ?? null) as CoreAdminAuditLog['before_state'],
        after_state: (data.after_state ?? null) as CoreAdminAuditLog['after_state'],
        created_at: toDate(data.created_at),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
