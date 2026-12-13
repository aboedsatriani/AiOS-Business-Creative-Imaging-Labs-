import type {
  AspectRatio,
  GenerationMode,
  JobStatus,
  OAuthProvider,
  OutputResolution,
  PromptStrategy,
  UserRole,
  UserTier,
} from './engineDomain';

export type {
  AspectRatio,
  CostCalculationInput,
  CostCalculationResult,
  EngineUser,
  GenerationMode,
  JobStatus,
  ModelConfig,
  OAuthProvider,
  OutputResolution,
  PromptStrategy,
  TierLimits,
  UserRole,
  UserTier,
} from './engineDomain';

export type CoreOAuthProvider = OAuthProvider;
export type CoreUserRole = UserRole;
export type CoreUserTier = UserTier;
export type CoreModelProvider = 'replicate' | 'fal' | 'vertex' | 'openai' | 'gemini';
export type CorePromptStrategy = PromptStrategy;
export type CoreResolution = OutputResolution;
export type CoreJobMode = GenerationMode;
export type CoreJobStatus = JobStatus;
export type CoreAspectRatio = AspectRatio;
export type CoreLedgerEntryType =
  | 'TOPUP'
  | 'BONUS'
  | 'HOLD'
  | 'DEBIT'
  | 'REFUND'
  | 'EXPIRE'
  | 'ADMIN_ADJUST';
export type CorePaymentGateway =
  | 'midtrans'
  | 'xendit'
  | 'stripe'
  | 'paypal'
  | 'lemonsqueezy';
export type CoreCurrency = 'IDR' | 'USD';
export type CorePaymentStatus =
  | 'PENDING'
  | 'PAID'
  | 'FAILED'
  | 'EXPIRED'
  | 'REFUNDED';

export interface CoreUserProfile {
  id: string;
  email: string;
  full_name?: string | null;
  avatar_url?: string | null;
  oauth_provider: CoreOAuthProvider;
  oauth_provider_id: string;
  is_private_relay: boolean;
  role: CoreUserRole;
  tier: CoreUserTier;
  pro_expires_at?: Date | null;
  is_suspended: boolean;
  credit_balance: number;
  last_ledger_id?: string | null;
  last_login_at: Date;
  created_at: Date;
  updated_at: Date;
}

export interface CoreModelRegistryItem {
  slug: string;
  display_name: string;
  provider: CoreModelProvider;
  provider_model_id: string;
  prompt_strategy: CorePromptStrategy;
  base_credit_cost: number;
  api_unit_cost_usd: number;
  is_pro_only: boolean;
  max_resolution: CoreResolution;
  is_active: boolean;
  created_at?: Date;
}

export interface CorePromptPreset {
  slug: string;
  category: string;
  style_name: string;
  template_blocks: Record<string, string>;
  negative_prompt?: string | null;
  default_params: Record<string, string | number | boolean>;
  is_pro_only: boolean;
  is_active: boolean;
  created_at?: Date;
}

export interface CoreGenerationJob {
  id: string;
  user_id: string;
  model_id: string;
  preset_id?: string | null;
  mode: CoreJobMode;
  resolution: CoreResolution;
  aspect_ratio: CoreAspectRatio | string;
  batch_size: number;
  raw_prompt: string;
  compiled_prompt: string;
  negative_prompt?: string | null;
  params: Record<string, string | number | boolean>;
  credit_cost: number;
  status: CoreJobStatus;
  output_storage_keys: string[];
  error_message?: string | null;
  latency_ms?: number | null;
  started_at?: Date | null;
  completed_at?: Date | null;
  created_at: Date;
}

export interface CoreCreditLedgerEntry {
  id: string;
  user_id: string;
  job_id?: string | null;
  entry_type: CoreLedgerEntryType;
  amount: number;
  idempotency_key: string;
  metadata: Record<string, string | number | boolean>;
  created_at: Date;
}

export interface CorePaymentTransaction {
  id: string;
  user_id: string;
  gateway: CorePaymentGateway;
  external_tx_id: string;
  plan_code: string;
  currency: CoreCurrency;
  amount: number;
  credits_granted: number;
  pro_days_granted: number;
  status: CorePaymentStatus;
  email_sent_at?: Date | null;
  webhook_payload: Record<string, string | number | boolean>;
  created_at: Date;
  updated_at: Date;
}

export interface CoreAdminAuditLog {
  id: string;
  admin_id: string;
  action: string;
  target_user_id?: string | null;
  before_state?: Record<string, string | number | boolean | null> | null;
  after_state?: Record<string, string | number | boolean | null> | null;
  created_at: Date;
}

export const BOOTSTRAPPED_ADMIN_EMAIL = 'clipopaentertainment@gmail.com';
export const WELCOME_BONUS_CREDITS = 25;

// Blueprint-synchronized volumetric limits
export const CORE_LIMITS = {
  RAW_PROMPT_MIN: 3,
  RAW_PROMPT_MAX: 2000,
  COMPILED_PROMPT_MAX: 4000,
  NEGATIVE_PROMPT_MAX: 1000,
  ERROR_MESSAGE_MAX: 500,
  FULL_NAME_MAX: 120,
  AVATAR_URL_MAX: 512,
  MAX_BATCH_SIZE: 4,
  ID_PATTERN: /^[a-zA-Z0-9_-]{1,128}$/,
  SLUG_PATTERN: /^[a-z0-9_-]{2,80}$/,
} as const;

// Exact seed models from 001_core_engine.sql + 002_seed_gemini_and_presets.sql
export const CORE_SEED_MODELS: readonly CoreModelRegistryItem[] = [
  {
    slug: 'flux-schnell-fast',
    display_name: 'Studio Fast',
    provider: 'fal',
    provider_model_id: 'fal-ai/flux/schnell',
    prompt_strategy: 'NATURAL_PROSE',
    base_credit_cost: 1,
    api_unit_cost_usd: 0.003,
    is_pro_only: false,
    max_resolution: '1K',
    is_active: true,
  },
  {
    slug: 'flux-pro-studio',
    display_name: 'Studio Pro Realism',
    provider: 'fal',
    provider_model_id: 'fal-ai/flux-pro/v1.1',
    prompt_strategy: 'NATURAL_PROSE',
    base_credit_cost: 4,
    api_unit_cost_usd: 0.04,
    is_pro_only: true,
    max_resolution: '2K',
    is_active: true,
  },
  {
    slug: 'upscaler-4x-clarity',
    display_name: '4x Clarity Upscaler',
    provider: 'replicate',
    provider_model_id: 'philz1337x/clarity-upscaler',
    prompt_strategy: 'UPSCALER',
    base_credit_cost: 3,
    api_unit_cost_usd: 0.025,
    is_pro_only: true,
    max_resolution: '4K',
    is_active: true,
  },
  {
    slug: 'gemini-flash-image',
    display_name: 'Studio Nano Flash',
    provider: 'gemini',
    provider_model_id: 'gemini-3.1-flash-image',
    prompt_strategy: 'NATURAL_PROSE',
    base_credit_cost: 2,
    api_unit_cost_usd: 0.067,
    is_pro_only: false,
    max_resolution: '4K',
    is_active: true,
  },
  {
    slug: 'gemini-pro-image',
    display_name: 'Studio Nano Pro',
    provider: 'gemini',
    provider_model_id: 'gemini-3-pro-image',
    prompt_strategy: 'NATURAL_PROSE',
    base_credit_cost: 5,
    api_unit_cost_usd: 0.134,
    is_pro_only: true,
    max_resolution: '4K',
    is_active: true,
  },
] as const;

// Exact Smart Prompt Engine presets from 002_seed_gemini_and_presets.sql
export const CORE_SEED_PRESETS: readonly CorePromptPreset[] = [
  {
    slug: 'commercial-product-studio',
    category: 'product',
    style_name: 'Commercial Product Studio',
    template_blocks: {
      environment:
        'minimalist architectural stone pedestal with subtle studio backdrop gradient',
      lighting:
        'soft diffused key light from 45 degrees with crisp rim highlight and natural contact shadow',
      camera:
        'shot on 85mm macro lens, f/4 aperture, razor-sharp product focus, editorial commercial framing',
      materiality:
        'authentic packaging surfaces, realistic specular reflections, micro-texture detail without plastic sheen',
    },
    negative_prompt:
      'blurry, distorted label text, floating object, artificial plastic gloss, watermark, lowres',
    default_params: {
      guidanceScale: 3.5,
      steps: 28,
    },
    is_pro_only: false,
    is_active: true,
  },
  {
    slug: 'culinary-editorial-hero',
    category: 'food',
    style_name: 'Culinary Editorial Hero',
    template_blocks: {
      environment:
        'warm textured artisan ceramic plate on matte rustic wood table with subtle linen napkin',
      lighting:
        'natural directional side window light with gentle bounce fill highlighting food gloss and steam',
      camera:
        'shot on 50mm lens at 45-degree hero angle, f/2.8 shallow depth of field, appetizing editorial framing',
      materiality:
        'fresh organic ingredient textures, authentic moisture sheen, realistic garnish details',
    },
    negative_prompt:
      'unappetizing, neon colors, synthetic wax food, blurry focus, distorted utensils, watermark',
    default_params: {
      guidanceScale: 3.5,
      steps: 28,
    },
    is_pro_only: false,
    is_active: true,
  },
  {
    slug: 'upscale-4x-clarity-preserve',
    category: 'upscale',
    style_name: '4x Fidelity & Texture Restore',
    template_blocks: {
      environment:
        'preserve exact original composition, geometry, brand typography, and color balance',
      lighting:
        'preserve original exposure and lighting direction while refining micro-contrast',
      camera:
        'ultra-sharp optical clarity, fine natural grain restoration without oversharpening halos',
      materiality:
        'recover subtle surface micro-textures, clean edges, zero structural hallucination',
    },
    negative_prompt:
      'altered face, mutated text, over-smoothed skin, oil painting artifacts, ringing halos, extra limbs',
    default_params: {
      denoisingStrength: 0.22,
      scaleFactor: 4,
    },
    is_pro_only: true,
    is_active: true,
  },
] as const;

export function sanitizeString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function compilePromptByStrategy(
  rawPrompt: string,
  strategy: CorePromptStrategy,
  preset?: CorePromptPreset | null,
): string {
  const cleanRaw = sanitizeString(rawPrompt, CORE_LIMITS.RAW_PROMPT_MAX);
  if (!cleanRaw) {
    return '';
  }

  const blockValues = preset
    ? Object.values(preset.template_blocks)
        .map((v) => v.trim())
        .filter(Boolean)
    : [];

  let compiled = cleanRaw;
  if (strategy === 'NATURAL_PROSE') {
    compiled = blockValues.length > 0 ? `${cleanRaw}. ${blockValues.join('. ')}.` : cleanRaw;
  } else if (strategy === 'TAG_WEIGHTED') {
    const tags = blockValues.map((v) => `(${v}:1.15)`).join(', ');
    compiled = tags ? `${cleanRaw}, ${tags}` : cleanRaw;
  } else if (strategy === 'UPSCALER') {
    const directives =
      blockValues.length > 0
        ? blockValues.join('; ')
        : '4x optical clarity reconstruction, preserve natural texture and sharp typography';
    compiled = `[UPSCALE_4X] ${cleanRaw} | Directives: ${directives}`;
  }

  return sanitizeString(compiled, CORE_LIMITS.COMPILED_PROMPT_MAX);
}

export function calculateJobCreditCost(
  model: CoreModelRegistryItem,
  batchSize: number,
): number {
  const safeBatch = Math.min(
    CORE_LIMITS.MAX_BATCH_SIZE,
    Math.max(1, Math.floor(batchSize)),
  );
  return Math.max(1, model.base_credit_cost * safeBatch);
}
