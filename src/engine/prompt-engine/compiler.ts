import type {
  AspectRatio,
  GenerationMode,
  ModelConfig,
  OutputResolution,
} from '../../types/engine.types';
import {
  normalizePromptToVisualEnglish,
  type NormalizePromptOptions,
} from './normalizer';
import { sanitizeAndValidatePrompt } from './policy-guard';

export interface PromptPresetBlocks {
  environment: string;
  lighting: string;
  camera: string;
  materiality: string;
}

export interface PromptPresetRecord {
  id: string;
  slug: string;
  styleName: string;
  templateBlocks: PromptPresetBlocks;
  negativePrompt: string | null;
  defaultParams: Record<string, unknown>;
  isProOnly: boolean;
}

export interface RawPromptInput {
  userPrompt: string;
  mode: GenerationMode;
  resolution: OutputResolution;
  aspectRatio: AspectRatio;
  batchSize: number;
  seed?: number;
  creativityLevel?: number; // 0.1 (ketat/upscale) s.d. 1.0 (eksploratif)
}

export interface CompiledProviderParams {
  aspectRatio: AspectRatio;
  resolution: OutputResolution;
  batchSize: number;
  seed: number;
  steps: number;
  guidanceScale: number;
  denoisingStrength?: number;
  scaleFactor?: number;
}

export interface CompiledPromptPayload {
  positivePrompt: string;
  negativePrompt?: string;
  detectedLanguage: 'id' | 'en';
  usedLlmNormalizer: boolean;
  appliedPresetId?: string;
  providerParams: CompiledProviderParams;
}

const DEFAULT_BLOCKS: PromptPresetBlocks = {
  environment: 'clean minimalist commercial studio setting with uncluttered background',
  lighting: 'balanced diffused studio lighting with natural soft shadows',
  camera: 'shot on 85mm prime lens, crisp optical focus, editorial framing',
  materiality: 'authentic natural surface textures and realistic light reflections',
};

const DEFAULT_NEGATIVE_PROMPT =
  'blurry, lowres, deformed geometry, garbled text, synthetic plastic skin, oversaturated, watermark, signature';

function resolveDeterministicParams(
  model: ModelConfig,
  input: RawPromptInput,
  preset: PromptPresetRecord | null
): CompiledProviderParams {
  const presetDefaults = preset?.defaultParams ?? {};
  const seed =
    typeof input.seed === 'number' && Number.isInteger(input.seed)
      ? input.seed
      : Math.floor(Math.random() * 2_147_483_647);

  const creativity = Math.min(Math.max(input.creativityLevel ?? 0.5, 0.1), 1.0);
  const isFastModel = model.slug.includes('schnell') || model.slug.includes('fast');

  const steps =
    typeof presetDefaults.steps === 'number'
      ? presetDefaults.steps
      : isFastModel
        ? 4
        : 28;

  const guidanceScale =
    typeof presetDefaults.guidanceScale === 'number'
      ? presetDefaults.guidanceScale
      : 3.5;

  const baseParams: CompiledProviderParams = {
    aspectRatio: input.aspectRatio,
    resolution: input.resolution,
    batchSize: input.batchSize,
    seed,
    steps,
    guidanceScale,
  };

  if (input.mode === 'UPSCALE_4X' || model.promptStrategy === 'UPSCALER') {
    // Denoising dijaga rendah (0.15 - 0.35) agar struktur objek & teks asli tidak berubah
    const clampedDenoise = Number((0.15 + creativity * 0.2).toFixed(2));
    baseParams.denoisingStrength =
      typeof presetDefaults.denoisingStrength === 'number'
        ? presetDefaults.denoisingStrength
        : clampedDenoise;
    baseParams.scaleFactor =
      typeof presetDefaults.scaleFactor === 'number'
        ? presetDefaults.scaleFactor
        : 4;
  } else if (input.mode === 'IMG2IMG' || input.mode === 'INPAINT') {
    baseParams.denoisingStrength = Number((0.35 + creativity * 0.45).toFixed(2));
  }

  return baseParams;
}

export async function compileSmartPrompt(
  input: RawPromptInput,
  model: ModelConfig,
  preset: PromptPresetRecord | null = null,
  normalizerOptions?: NormalizePromptOptions
): Promise<CompiledPromptPayload> {
  // 1. Policy Guard & Sanitasi
  const cleanPrompt = sanitizeAndValidatePrompt(input.userPrompt);

  // 2. Normalisasi ID -> EN Visual Terms
  const { normalized, detectedLanguage, usedLlm } =
    await normalizePromptToVisualEnglish(cleanPrompt, normalizerOptions);

  // 3. Rakit 6 Blok Terstruktur
  const blocks = preset?.templateBlocks ?? DEFAULT_BLOCKS;
  const providerParams = resolveDeterministicParams(model, input, preset);

  // 4. Format Sesuai Prompt Strategy Model
  if (model.promptStrategy === 'UPSCALER' || input.mode === 'UPSCALE_4X') {
    const upscaleDirective = [
      `High-resolution 4x restoration of: ${normalized}.`,
      blocks.environment,
      blocks.camera,
      blocks.materiality,
    ].join(' ');

    return {
      positivePrompt: upscaleDirective,
      negativePrompt: preset?.negativePrompt ?? DEFAULT_NEGATIVE_PROMPT,
      detectedLanguage,
      usedLlmNormalizer: usedLlm,
      appliedPresetId: preset?.id,
      providerParams,
    };
  }

  if (model.promptStrategy === 'NATURAL_PROSE') {
    // Optimal untuk Gemini 3.1 Flash Image, Gemini 3 Pro Image, dan keluarga FLUX
    const prose = [
      `${normalized}, staged in ${blocks.environment}.`,
      `${blocks.lighting}.`,
      `${blocks.camera}, showcasing ${blocks.materiality}.`,
    ].join(' ');

    return {
      positivePrompt: prose,
      detectedLanguage,
      usedLlmNormalizer: usedLlm,
      appliedPresetId: preset?.id,
      providerParams,
    };
  }

  // TAG_WEIGHTED (untuk model SDXL / diffusion klasik)
  const tagged = [
    `(${normalized}:1.2)`,
    blocks.environment,
    blocks.lighting,
    blocks.camera,
    blocks.materiality,
    'commercial photography, ultra detailed',
  ].join(', ');

  return {
    positivePrompt: tagged,
    negativePrompt: preset?.negativePrompt ?? DEFAULT_NEGATIVE_PROMPT,
    detectedLanguage,
    usedLlmNormalizer: usedLlm,
    appliedPresetId: preset?.id,
    providerParams,
  };
}
