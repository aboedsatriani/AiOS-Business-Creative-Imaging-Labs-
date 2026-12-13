import type {
  AspectRatio,
  CostCalculationInput,
  CostCalculationResult,
  EngineUser,
  GenerationMode,
  ModelConfig,
  OutputResolution,
  TierLimits,
  UserTier,
} from '../types/engine.types';
import type {
  CoreModelRegistryItem,
  CorePromptPreset,
  CoreUserProfile,
} from '../types/coreEngine';
import type { PromptPresetRecord } from '../engine/prompt-engine/compiler';
import {
  calculateCreditCost,
  calculateMinCreditPriceUsd,
  convertUsdToIdrBucket,
  getTierLimits,
  MODE_MULTIPLIERS,
  RESOLUTION_MULTIPLIERS,
  TIER_LIMITS,
} from '../credits/cost-formula';
import {
  AccessErrorCode,
  assertAdminAccess,
  assertGenerationEntitlement,
  EngineAccessError,
  resolveEffectiveTier,
} from '../auth/access-guard';

export {
  assertAdminAccess,
  assertGenerationEntitlement,
  calculateCreditCost,
  calculateMinCreditPriceUsd,
  convertUsdToIdrBucket,
  EngineAccessError,
  getTierLimits,
  MODE_MULTIPLIERS,
  RESOLUTION_MULTIPLIERS,
  resolveEffectiveTier,
  TIER_LIMITS,
};
export type { AccessErrorCode };

export const SUPPORTED_ASPECT_RATIOS: readonly AspectRatio[] = [
  '1:1',
  '4:5',
  '16:9',
  '9:16',
  '3:2',
] as const;

export const SUPPORTED_RESOLUTIONS: readonly OutputResolution[] = [
  '1K',
  '2K',
  '4K',
] as const;

export const SUPPORTED_GENERATION_MODES: readonly GenerationMode[] = [
  'GENERATE',
  'IMG2IMG',
  'UPSCALE_4X',
  'INPAINT',
] as const;

const RESOLUTION_RANK: Readonly<Record<OutputResolution, number>> = {
  '1K': 1,
  '2K': 2,
  '4K': 3,
} as const;

export function resolveEffectiveUserTier(
  user: EngineUser,
  now: Date = new Date(),
): UserTier {
  return resolveEffectiveTier(user, now);
}

export function getTierLimitsForUser(
  user: EngineUser,
  now: Date = new Date(),
): TierLimits {
  const effectiveTier = resolveEffectiveTier(user, now);
  return getTierLimits(effectiveTier);
}

export function calculateEngineJobCost(
  input: CostCalculationInput,
): CostCalculationResult {
  return calculateCreditCost(input);
}

export function isResolutionSupportedByModel(
  requested: OutputResolution,
  modelMax: OutputResolution,
): boolean {
  return RESOLUTION_RANK[requested] <= RESOLUTION_RANK[modelMax];
}

export interface JobPolicyValidationResult {
  allowed: boolean;
  reason?: string;
  errorCode?: AccessErrorCode;
  statusCode?: number;
  effectiveTier: UserTier;
  limits: TierLimits;
}

export function validateJobAgainstPolicy(params: {
  user: EngineUser | null;
  model: ModelConfig;
  mode: GenerationMode;
  resolution: OutputResolution;
  batchSize: number;
  activeJobCount?: number;
  currentCreditBalance?: number;
  requiredCredits?: number;
  now?: Date;
}): JobPolicyValidationResult {
  const {
    user,
    model,
    mode,
    resolution,
    batchSize,
    activeJobCount = 0,
    now,
  } = params;

  const effectiveTier: UserTier = user ? resolveEffectiveTier(user, now) : 'FREE';
  const limits = getTierLimits(effectiveTier);
  const requiredCredits =
    params.requiredCredits ??
    calculateCreditCost({
      baseModelWeight: model.baseCreditCost,
      resolution,
      mode,
      batchSize,
    }).totalCredits;
  const currentCreditBalance = params.currentCreditBalance ?? requiredCredits;

  try {
    assertGenerationEntitlement({
      user,
      model,
      mode,
      resolution,
      activeJobsCount: activeJobCount,
      currentCreditBalance,
      requiredCredits,
    });
  } catch (err) {
    if (err instanceof EngineAccessError) {
      return {
        allowed: false,
        reason: err.message,
        errorCode: err.code,
        statusCode: err.statusCode,
        effectiveTier,
        limits,
      };
    }
    throw err;
  }

  if (!isResolutionSupportedByModel(resolution, model.maxResolution)) {
    return {
      allowed: false,
      reason: `Model "${model.displayName}" mendukung resolusi maksimal ${model.maxResolution}.`,
      errorCode: 'RESOLUTION_LOCKED',
      statusCode: 403,
      effectiveTier,
      limits,
    };
  }

  return {
    allowed: true,
    effectiveTier,
    limits,
  };
}

export function toEngineUser(profile: CoreUserProfile): EngineUser {
  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name ?? null,
    oauthProvider: profile.oauth_provider,
    role: profile.role,
    tier: profile.tier,
    proExpiresAt: profile.pro_expires_at ?? null,
    isSuspended: profile.is_suspended,
  };
}

export function toModelConfig(item: CoreModelRegistryItem): ModelConfig {
  return {
    id: item.slug,
    slug: item.slug,
    displayName: item.display_name,
    provider: item.provider,
    providerModelId: item.provider_model_id,
    promptStrategy: item.prompt_strategy,
    baseCreditCost: item.base_credit_cost,
    apiUnitCostUsd: item.api_unit_cost_usd,
    isProOnly: item.is_pro_only,
    maxResolution: item.max_resolution,
    isActive: item.is_active,
  };
}

export function toPromptPresetRecord(
  preset: CorePromptPreset | null | undefined,
): PromptPresetRecord | null {
  if (!preset) return null;
  const blocks = preset.template_blocks ?? {};
  return {
    id: preset.slug,
    slug: preset.slug,
    styleName: preset.style_name,
    templateBlocks: {
      environment:
        blocks.environment ??
        'clean minimalist commercial studio setting with uncluttered background',
      lighting:
        blocks.lighting ??
        'balanced diffused studio lighting with natural soft shadows',
      camera:
        blocks.camera ??
        'shot on 85mm prime lens, crisp optical focus, editorial framing',
      materiality:
        blocks.materiality ??
        'authentic natural surface textures and realistic light reflections',
    },
    negativePrompt: preset.negative_prompt ?? null,
    defaultParams: preset.default_params ?? {},
    isProOnly: preset.is_pro_only,
  };
}

