import crypto from 'node:crypto';
import { resolveVerifiedSession } from '../../../../engine/auth/session-verifier.ts';
import { OperationalSupabaseRepository } from '../../../../engine/db/operational-repository.ts';
import { SupabaseEngineRepository } from '../../../../engine/db/supabase-repository.ts';
import {
  GuardrailViolationError,
  runDeterministicStage,
  type WorkspaceFormulaContext,
} from '../../../../engine/formulas/deterministic-runner.ts';
import {
  ALLOWED_FORMULA_IDS,
  initMissionState,
  resolveSessionOwner,
  signRunStreamToken,
  type FormulaRunJobPayload,
} from '../../../../engine/formulas/sse-publisher.ts';
import {
  FORMULA_QUEUE_NAME,
  FormulaExecutionQueue,
  createRedisConnection,
} from '../../../../engine/queue/redis-connection.ts';
import type { DeterministicSnapshot } from '../../../../types/formula-ui.types.ts';

export const runtime = 'nodejs';

type SubscriptionTier = 'SOLO' | 'TEAM' | 'SCALE';

const PRO_ONLY_FORMULA_IDS: ReadonlySet<string> = new Set([
  'studio.short_promo_video',
  'studio.brand_jingle_bgm',
  'studio.paid_ads_kit',
  'ops.payroll_auto_run',
]);

interface RunFormulaBody {
  formulaId?: unknown;
  version?: unknown;
  inputs?: unknown;
  brandDna?: unknown;
  workspaceContext?: unknown;
  deterministic?: unknown;
  deterministicSummary?: unknown;
  boundEntitySummary?: unknown;
  subscriptionTier?: unknown;
}

function clampString(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.replace(/\0/g, '').trim().slice(0, maxLen);
}

function finiteNumber(
  value: unknown,
  fallback: number,
  min = 0,
  max = 1e11,
): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(Math.max(num, min), max);
}

function jsonResponse(
  body: unknown,
  status: number,
  extraHeaders?: Record<string, string>,
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      headers.set(k, v);
    }
  }
  return new Response(JSON.stringify(body), { status, headers });
}

async function resolveAuthenticatedSession(req: Request): Promise<{
  authenticated: boolean;
  userId: string;
  workspaceId: string;
  effectiveTier: 'FREE' | 'PRO';
  isSuspended: boolean;
  subscriptionTier: SubscriptionTier;
  setCookieHeader?: string;
}> {
  // 1. Server-verified OAuth session (Supabase JWT or HMAC-signed HttpOnly cookie)
  const verified = await resolveVerifiedSession(req);
  if (verified.authenticated && verified.user) {
    const preset = verified.workspace?.package_preset;
    const subscriptionTier: SubscriptionTier =
      preset === 'SCALE'
        ? 'SCALE'
        : preset === 'SOLOPRENEUR'
          ? 'SOLO'
          : verified.effectiveTier === 'PRO'
            ? 'TEAM'
            : 'SOLO';
    return {
      authenticated: true,
      userId: verified.user.id,
      workspaceId: verified.workspace?.id ?? verified.user.id,
      effectiveTier: verified.effectiveTier,
      isSuspended: verified.user.isSuspended,
      subscriptionTier,
    };
  }

  // 2. Preview sandbox HMAC cookie fallback (strictly server-signed, zero client header trust)
  const { ownerId, setCookieHeader } = resolveSessionOwner(req);
  const coreRepo = new SupabaseEngineRepository();
  const provisioned = await coreRepo.getPrimaryWorkspaceForUser(ownerId);
  return {
    authenticated: false,
    userId: ownerId,
    workspaceId: provisioned?.workspace.id ?? `ws_sandbox_${ownerId}`,
    effectiveTier: 'PRO',
    isSuspended: false,
    subscriptionTier: 'TEAM',
    setCookieHeader,
  };
}

/**
 * Memuat konteks operasional riil milik workspaceId aktif dari tabel:
 * `employees`, `attendance_logs`, `cashflow_ledger`, dan `catalog_items`
 * melalui OperationalSupabaseRepository (tanpa nilai produk hardcoded).
 */
async function loadWorkspaceFormulaContext(
  workspaceId: string,
  rawCtx?: unknown,
  selectedEntityId?: string,
): Promise<WorkspaceFormulaContext> {
  const operationalRepo = new OperationalSupabaseRepository();
  const liveDb = await operationalRepo.loadOperationalFormulaContext(workspaceId);

  const dbSlowMoving: WorkspaceFormulaContext['slowMovingItems'] = liveDb.catalogItems
    .filter((item) => item.stockStatus === 'Mengendap' || item.daysIdle > 21)
    .map((item) => ({
      id: item.id,
      name: item.name,
      priceIdr: item.priceIdr,
      unitHpp:
        item.unitHpp +
        item.packagingCostIdr +
        item.overheadCostIdr +
        item.channelFeeIdr,
      stockQty: item.stockQty,
      daysIdle: item.daysIdle,
    }));

  // Jika belum ada item berstatus Mengendap namun katalog sudah punya produk riil, gunakan produk riil yang tersedia saat diminta promo
  const fallbackCatalogSlow: WorkspaceFormulaContext['slowMovingItems'] =
    dbSlowMoving.length > 0
      ? dbSlowMoving
      : liveDb.catalogItems.slice(0, 3).map((item) => ({
          id: item.id,
          name: item.name,
          priceIdr: item.priceIdr,
          unitHpp:
            item.unitHpp +
            item.packagingCostIdr +
            item.overheadCostIdr +
            item.channelFeeIdr,
          stockQty: item.stockQty,
          daysIdle: item.daysIdle,
        }));

  const matchedDbItem = selectedEntityId
    ? liveDb.catalogItems.find((c) => c.id === selectedEntityId)
    : liveDb.catalogItems[0];

  const dbSelectedItem: WorkspaceFormulaContext['selectedItem'] = matchedDbItem
    ? {
        id: matchedDbItem.id,
        name: matchedDbItem.name,
        priceIdr: matchedDbItem.priceIdr,
        unitHpp: matchedDbItem.unitHpp,
        packagingCostIdr: matchedDbItem.packagingCostIdr,
      }
    : undefined;

  if (!rawCtx || typeof rawCtx !== 'object') {
    return {
      workspaceId,
      minProfitMarginPct: liveDb.minProfitMarginPct,
      slowMovingItems: fallbackCatalogSlow,
      selectedItem: dbSelectedItem,
      employees: liveDb.employees,
      attendanceLogs: liveDb.attendanceLogs,
      cashflowLedger: liveDb.cashflowLedger,
    };
  }

  const obj = rawCtx as Record<string, unknown>;
  const slowMovingItems: WorkspaceFormulaContext['slowMovingItems'] = [];

  if (Array.isArray(obj.slowMovingItems) && obj.slowMovingItems.length > 0) {
    for (const entry of obj.slowMovingItems.slice(0, 12)) {
      if (!entry || typeof entry !== 'object') continue;
      const rec = entry as Record<string, unknown>;
      const id = clampString(rec.id, 64);
      const name = clampString(rec.name, 120);
      if (!id || !name) continue;
      slowMovingItems.push({
        id,
        name,
        priceIdr: finiteNumber(rec.priceIdr, 0, 0),
        unitHpp: finiteNumber(rec.unitHpp, 0, 0),
        stockQty: finiteNumber(rec.stockQty, 0, 0, 1e7),
        daysIdle: finiteNumber(rec.daysIdle, 0, 0, 3650),
      });
    }
  } else {
    slowMovingItems.push(...fallbackCatalogSlow);
  }

  let selectedItem: WorkspaceFormulaContext['selectedItem'] = dbSelectedItem;
  if (obj.selectedItem && typeof obj.selectedItem === 'object') {
    const rec = obj.selectedItem as Record<string, unknown>;
    const id = clampString(rec.id, 64);
    const name = clampString(rec.name, 120);
    if (id && name) {
      selectedItem = {
        id,
        name,
        priceIdr: finiteNumber(rec.priceIdr, 0, 0),
        unitHpp: finiteNumber(rec.unitHpp, 0, 0),
        packagingCostIdr: finiteNumber(rec.packagingCostIdr, 0, 0),
      };
    }
  }

  return {
    workspaceId,
    minProfitMarginPct: finiteNumber(
      obj.minProfitMarginPct,
      liveDb.minProfitMarginPct,
      0,
      80,
    ),
    slowMovingItems,
    selectedItem,
    employees: liveDb.employees,
    attendanceLogs: liveDb.attendanceLogs,
    cashflowLedger: liveDb.cashflowLedger,
  };
}

/**
 * POST /api/formulas/run
 * 1. Auth & Tenant Verification + Same-Origin Guard
 * 2. 5-Minute Idempotency Lock (Redis)
 * 3. Synchronous Deterministic Stage (<300ms) + Hard Guardrails
 * 4. Replay State Initialization (initMissionState before enqueue)
 * 5. Priority Queue Dispatch (TEAM/SCALE = 1, SOLO = 10) -> HTTP 202 Accepted
 */
export async function POST(req: Request): Promise<Response> {
  // Same-origin CSRF guard for cookie-authenticated POSTs
  const originHeader = req.headers.get('origin');
  if (originHeader) {
    const expectedHost =
      req.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
      req.headers.get('host')?.trim();
    if (expectedHost) {
      try {
        const originHost = new URL(originHeader).host;
        if (originHost !== expectedHost) {
          return jsonResponse(
            {
              error: 'Permintaan lintas-origin tidak diizinkan.',
              code: 'ORIGIN_MISMATCH',
            },
            403,
          );
        }
      } catch {
        return jsonResponse(
          { error: 'Header Origin tidak valid.', code: 'INVALID_ORIGIN' },
          403,
        );
      }
    }
  }

  const session = await resolveAuthenticatedSession(req);
  const responseHeaders: Record<string, string> = {};
  if (session.setCookieHeader) {
    responseHeaders['Set-Cookie'] = session.setCookieHeader;
  }

  try {
    let body: RunFormulaBody;
    try {
      body = (await req.json()) as RunFormulaBody;
    } catch {
      return jsonResponse(
        { error: 'Body JSON tidak valid.', code: 'INVALID_JSON' },
        400,
        responseHeaders,
      );
    }

    const formulaId = clampString(body?.formulaId, 80);
    if (!formulaId) {
      return jsonResponse(
        { error: 'formulaId wajib disertakan.', code: 'MISSING_FORMULA_ID' },
        400,
        responseHeaders,
      );
    }
    if (!ALLOWED_FORMULA_IDS.has(formulaId)) {
      return jsonResponse(
        {
          error: `Formula "${formulaId}" tidak terdaftar di Narrative Command Canvas.`,
          code: 'UNKNOWN_FORMULA_ID',
        },
        400,
        responseHeaders,
      );
    }

    // Strict server-side entitlement & suspension guard
    if (session.isSuspended) {
      return jsonResponse(
        {
          error: 'Akun Anda sedang ditangguhkan. Hubungi administrator workspace.',
          code: 'ACCOUNT_SUSPENDED',
        },
        403,
        responseHeaders,
      );
    }

    if (
      session.authenticated &&
      session.effectiveTier !== 'PRO' &&
      PRO_ONLY_FORMULA_IDS.has(formulaId)
    ) {
      return jsonResponse(
        {
          error:
            'Formula multi-modal & payroll otomatis ini memerlukan paket PRO aktif.',
          code: 'PRO_REQUIRED',
          formulaId,
          upgradeUrl: '/pricing',
        },
        403,
        responseHeaders,
      );
    }

    // 2. Idempotency Guard (Anti-Double Click dalam jendela 5 menit)
    const idempotencyKey =
      clampString(req.headers.get('idempotency-key'), 120) ||
      `${session.workspaceId}:${formulaId}:${Date.now()}`;

    const redis = createRedisConnection();
    const idemCacheKey = `cil:idem:formula:${session.workspaceId}:${idempotencyKey}`;
    try {
      const existingRunId = await redis.get(idemCacheKey);
      if (existingRunId) {
        const streamToken = signRunStreamToken(
          existingRunId,
          session.workspaceId,
        );
        return jsonResponse(
          {
            runId: existingRunId,
            streamUrl: `/api/formulas/runs/${encodeURIComponent(existingRunId)}/stream?token=${encodeURIComponent(streamToken)}`,
            deterministic: null,
            isPureDeterministic: false,
            deduplicated: true,
          },
          200,
          responseHeaders,
        );
      }
    } finally {
      await redis.quit();
    }

    // Sanitize user inputs
    const rawInputs =
      body.inputs && typeof body.inputs === 'object'
        ? (body.inputs as Record<string, unknown>)
        : {};
    const sanitizedInputs: Record<string, string | number | boolean> = {};
    for (const [k, v] of Object.entries(rawInputs).slice(0, 16)) {
      const cleanKey = clampString(k, 48);
      if (!cleanKey) continue;
      if (typeof v === 'string') {
        sanitizedInputs[cleanKey] = clampString(v, 240);
      } else if (typeof v === 'number' && Number.isFinite(v)) {
        sanitizedInputs[cleanKey] = v;
      } else if (typeof v === 'boolean') {
        sanitizedInputs[cleanKey] = v;
      }
    }

    // 3. Jalur 1: Eksekusi Deterministik Sinkron (<300ms) + Hard Guardrail
    const mathStart = performance.now();
    const ctx = await loadWorkspaceFormulaContext(
      session.workspaceId,
      body.workspaceContext,
      typeof sanitizedInputs.itemId === 'string'
        ? sanitizedInputs.itemId
        : undefined,
    );
    const deterministicResult = runDeterministicStage(
      formulaId,
      sanitizedInputs,
      ctx,
    );
    const computedInMs = Math.max(
      0.1,
      Number((performance.now() - mathStart).toFixed(2)),
    );

    const runId = crypto.randomUUID();

    // Simpan idempotency mapping (5 menit / 300 detik)
    const idemRedis = createRedisConnection();
    try {
      await idemRedis.set(idemCacheKey, runId, 'EX', 300);
    } finally {
      await idemRedis.quit();
    }

    const clientDeterministic =
      body.deterministic && typeof body.deterministic === 'object'
        ? (body.deterministic as DeterministicSnapshot)
        : null;
    const resolvedSnapshot: DeterministicSnapshot | null =
      deterministicResult.snapshot ?? clientDeterministic;

    const isPureDeterministic =
      deterministicResult.isPureDeterministic ||
      sanitizedInputs.executionMode === 'math_only';

    // Jika formula murni kalkulasi (tanpa tahap AI), kembalikan langsung
    if (isPureDeterministic) {
      return jsonResponse(
        {
          runId,
          deterministic: resolvedSnapshot,
          lockedPayload: deterministicResult.lockedPayload,
          computedInMs,
          isPureDeterministic: true,
          immediateDeliverables: [],
        },
        200,
        responseHeaders,
      );
    }

    const rawBrand =
      body.brandDna && typeof body.brandDna === 'object'
        ? (body.brandDna as Record<string, unknown>)
        : {};

    const jobPayload: FormulaRunJobPayload = {
      formulaId,
      inputs: sanitizedInputs,
      brandDna: {
        businessName: clampString(
          rawBrand.businessName,
          100,
          'Lumina Botanica Atelier',
        ),
        vertical: clampString(rawBrand.vertical, 100, 'Skincare & Wellness'),
        activeBranch: clampString(rawBrand.activeBranch, 80, 'Cabang Pusat'),
        toneOfVoice: clampString(
          rawBrand.toneOfVoice,
          180,
          'Tenang, editorial, terpercaya',
        ),
        targetAudience: clampString(
          rawBrand.targetAudience,
          180,
          'Profesional urban dan pelanggan setia',
        ),
        paletteHex: Array.isArray(rawBrand.paletteHex)
          ? rawBrand.paletteHex
              .filter((hex): hex is string => typeof hex === 'string')
              .slice(0, 6)
              .map((hex) => hex.slice(0, 16))
          : undefined,
      },
      deterministic: resolvedSnapshot,
      lockedPayload: deterministicResult.lockedPayload,
      deterministicSummary:
        resolvedSnapshot?.headline ||
        clampString(body.deterministicSummary, 800) ||
        'Mengikuti data workspace aktif.',
      deterministicMetrics: (resolvedSnapshot?.metrics ?? []).map((m) => ({
        label: m.label,
        valueFormatted: m.valueFormatted || m.value,
      })),
      boundEntitySummary: clampString(body.boundEntitySummary, 400) || undefined,
    };

    // 4. Siapkan Replay State sebelum Enqueue agar EventSource tidak 404
    await initMissionState({
      runId,
      workspaceId: session.workspaceId,
      userId: session.userId,
      formulaId,
      phase: 'COMPILING',
      narrativeStage: 'Menyelaraskan Brand DNA & menyusun konteks formula...',
      progressPct: 28,
      deliverables: [],
      idempotencyKey,
      payload: jobPayload,
      computedInMs,
    });

    // 5. Jalur 2: Dorong ke Priority Queue (TEAM/SCALE = 1, SOLO = 10)
    const queueConnection = createRedisConnection();
    const queue = new FormulaExecutionQueue(FORMULA_QUEUE_NAME, {
      connection: queueConnection,
    });
    const queuePriority = session.subscriptionTier === 'SOLO' ? 10 : 1;
    try {
      await queue.add(
        `formula:${formulaId}`,
        {
          runId,
          workspaceId: session.workspaceId,
          userId: session.userId,
          formulaId,
          version: clampString(body.version, 24, '1.0.0'),
          inputs: sanitizedInputs,
          lockedMathPayload: deterministicResult.lockedPayload,
        },
        {
          jobId: runId,
          priority: queuePriority,
          attempts: 3,
          backoff: { type: 'exponential', delay: 3000 },
          removeOnComplete: { age: 24 * 3600, count: 1000 },
          removeOnFail: { age: 7 * 24 * 3600, count: 2000 },
        },
      );
    } finally {
      await queue.close();
      await queueConnection.quit();
    }

    const streamToken = signRunStreamToken(runId, session.workspaceId);

    return jsonResponse(
      {
        runId,
        streamUrl: `/api/formulas/runs/${encodeURIComponent(runId)}/stream?token=${encodeURIComponent(streamToken)}`,
        deterministic: resolvedSnapshot,
        lockedPayload: deterministicResult.lockedPayload,
        computedInMs,
        queuePriority,
        isPureDeterministic: false,
      },
      202,
      responseHeaders,
    );
  } catch (err) {
    if (err instanceof GuardrailViolationError) {
      return jsonResponse(
        { error: err.message, code: 'GUARDRAIL_VIOLATION' },
        err.statusCode,
        responseHeaders,
      );
    }
    const message =
      err instanceof Error ? err.message : 'Kesalahan internal server.';
    return jsonResponse(
      { error: message, code: 'FORMULA_RUN_FAILED' },
      500,
      responseHeaders,
    );
  }
}
