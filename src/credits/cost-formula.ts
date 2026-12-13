import type {
  CostCalculationInput,
  CostCalculationResult,
  GenerationMode,
  OutputResolution,
  TierLimits,
  UserTier,
} from '../types/engine.types';

export const RESOLUTION_MULTIPLIERS: Record<OutputResolution, number> = {
  '1K': 1.0,
  '2K': 1.5,
  '4K': 2.5,
};

export const MODE_MULTIPLIERS: Record<GenerationMode, number> = {
  GENERATE: 1.0,
  IMG2IMG: 1.25,
  INPAINT: 1.25,
  UPSCALE_4X: 2.0,
};

export const TIER_LIMITS: Record<UserTier, TierLimits> = {
  FREE: {
    maxConcurrentJobs: 1,
    allowedResolutions: ['1K'],
    allowedModes: ['GENERATE'],
    queuePriority: 'low',
    rateLimitPerMinute: 5,
    applyWatermark: true,
  },
  PRO: {
    maxConcurrentJobs: 6,
    allowedResolutions: ['1K', '2K', '4K'],
    allowedModes: ['GENERATE', 'IMG2IMG', 'INPAINT', 'UPSCALE_4X'],
    queuePriority: 'high',
    rateLimitPerMinute: 30,
    applyWatermark: false,
  },
};

/**
 * Formula Bobot Kredit: C_total = ceil(W_model * M_res * M_mode * N_batch)
 */
export function calculateCreditCost(
  input: CostCalculationInput
): CostCalculationResult {
  if (input.baseModelWeight <= 0) {
    throw new Error('baseModelWeight must be greater than 0');
  }
  if (!Number.isInteger(input.batchSize) || input.batchSize < 1 || input.batchSize > 4) {
    throw new Error('batchSize must be an integer between 1 and 4');
  }

  const resolutionMultiplier = RESOLUTION_MULTIPLIERS[input.resolution];
  const modeMultiplier = MODE_MULTIPLIERS[input.mode];
  const rawCost =
    input.baseModelWeight * resolutionMultiplier * modeMultiplier * input.batchSize;

  return {
    totalCredits: Math.ceil(rawCost),
    breakdown: {
      baseWeight: input.baseModelWeight,
      resolutionMultiplier,
      modeMultiplier,
      batchSize: input.batchSize,
    },
  };
}

/**
 * Formula Harga Minimum Per Kredit (USD) untuk menjaga target gross margin (default 70%)
 */
export function calculateMinCreditPriceUsd(params: {
  cogsApiUsd: number;
  cogsInfraUsd?: number;
  baseModelWeight: number;
  targetGrossMargin?: number;
}): number {
  const infra = params.cogsInfraUsd ?? 0.002;
  const margin = params.targetGrossMargin ?? 0.7;

  if (margin <= 0 || margin >= 0.95) {
    throw new Error('targetGrossMargin must be between 0 and 0.95');
  }

  const totalUnitCogs = params.cogsApiUsd + infra;
  return totalUnitCogs / (params.baseModelWeight * (1 - margin));
}

/**
 * Konversi Harga USD -> Bucket IDR dengan FX Hedging Buffer (5%) & Payment Gateway Fee (3%)
 * Dibulatkan ke atas ke kelipatan Rp1.000
 */
export function convertUsdToIdrBucket(params: {
  priceUsd: number;
  midExchangeRate: number;
  fxBufferRate?: number;
  gatewayFeeRate?: number;
}): number {
  const fxBuffer = params.fxBufferRate ?? 0.05;
  const gatewayFee = params.gatewayFeeRate ?? 0.03;

  const grossIdr =
    params.priceUsd * params.midExchangeRate * (1 + fxBuffer + gatewayFee);
  return Math.ceil(grossIdr / 1000) * 1000;
}

export function getTierLimits(tier: UserTier): TierLimits {
  return TIER_LIMITS[tier];
}
