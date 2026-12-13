export type OAuthProvider = 'google' | 'apple';
export type UserRole = 'USER' | 'ADMIN';
export type UserTier = 'FREE' | 'PRO';

export type GenerationMode = 'GENERATE' | 'IMG2IMG' | 'UPSCALE_4X' | 'INPAINT';
export type OutputResolution = '1K' | '2K' | '4K';
export type AspectRatio = '1:1' | '4:5' | '16:9' | '9:16' | '3:2';
export type PromptStrategy = 'NATURAL_PROSE' | 'TAG_WEIGHTED' | 'UPSCALER';
export type JobStatus = 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface EngineUser {
  id: string;
  email: string;
  fullName: string | null;
  oauthProvider: OAuthProvider;
  role: UserRole;
  tier: UserTier;
  proExpiresAt: Date | null;
  isSuspended: boolean;
}

export interface ModelConfig {
  id: string;
  slug: string;
  displayName: string;
  provider: string;
  providerModelId: string;
  promptStrategy: PromptStrategy;
  baseCreditCost: number;
  apiUnitCostUsd: number;
  isProOnly: boolean;
  maxResolution: OutputResolution;
  isActive: boolean;
}

export interface TierLimits {
  maxConcurrentJobs: number;
  allowedResolutions: OutputResolution[];
  allowedModes: GenerationMode[];
  queuePriority: 'low' | 'high';
  rateLimitPerMinute: number;
  applyWatermark: boolean;
}

export interface CostCalculationInput {
  baseModelWeight: number;
  resolution: OutputResolution;
  mode: GenerationMode;
  batchSize: number;
}

export interface CostCalculationResult {
  totalCredits: number;
  breakdown: {
    baseWeight: number;
    resolutionMultiplier: number;
    modeMultiplier: number;
    batchSize: number;
  };
}
