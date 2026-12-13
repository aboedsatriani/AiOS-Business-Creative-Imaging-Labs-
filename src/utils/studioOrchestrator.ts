import {
  AI_MODEL_REGISTRY,
  AIModelSpec,
  AspectRatioOption,
  CREDIT_POLICY,
  CreditPolicy,
  QUICK_RECIPES,
  QuickRecipe,
  STUDIO_MODES,
  StudioMode,
  StudioModeMeta,
} from '../data/studioRegistry';

export interface ContextDispatchPayload {
  dispatchId: string;
  targetRoute: '/studio';
  mode: StudioMode;
  modeLabel: string;
  modelId: string;
  modelName: string;
  providerGroup: string;
  aspectRatio: AspectRatioOption | null;
  prompt: string;
  referenceFileName: string | null;
  estimatedCredits: number;
  creditEstimateText: string;
  unitLabel: string;
  maxResolution: string;
  avgLatencySec: number;
  isDeterministic: boolean;
  policy: CreditPolicy;
  capturedAt: string;
}

export interface DispatchValidationResult {
  ok: boolean;
  error?: string;
  payload?: ContextDispatchPayload;
}

export interface DispatchInput {
  mode: StudioMode;
  modelId: string;
  aspectRatio: AspectRatioOption;
  prompt: string;
  referenceFileName: string | null;
  now?: Date;
}

export function getModeMeta(mode: StudioMode): StudioModeMeta {
  const found = STUDIO_MODES.find((item) => item.id === mode);
  if (!found) {
    return STUDIO_MODES[0];
  }
  return found;
}

export function getModelsForMode(mode: StudioMode): AIModelSpec[] {
  return AI_MODEL_REGISTRY.filter((model) => model.category === mode);
}

export function getDefaultModelForMode(mode: StudioMode): AIModelSpec {
  const models = getModelsForMode(mode);
  return models[0] ?? AI_MODEL_REGISTRY[0];
}

export function resolveModelForMode(mode: StudioMode, modelId?: string): AIModelSpec {
  const models = getModelsForMode(mode);
  if (modelId) {
    const matched = models.find((model) => model.id === modelId);
    if (matched) {
      return matched;
    }
  }
  return getDefaultModelForMode(mode);
}

export function estimateCreditCost(
  mode: StudioMode,
  modelId: string,
): {
  credits: number;
  creditEstimateText: string;
  unitLabel: string;
  model: AIModelSpec;
} {
  const model = resolveModelForMode(mode, modelId);
  return {
    credits: model.creditCost,
    creditEstimateText: model.creditEstimateText,
    unitLabel: model.unitLabel,
    model,
  };
}

export function getQuickRecipes(): readonly QuickRecipe[] {
  return QUICK_RECIPES;
}

export function buildDispatchId(mode: StudioMode, date: Date): string {
  const stamp = date.getTime().toString(36).toUpperCase().slice(-6);
  const modeCode = mode.slice(0, 3).toUpperCase();
  return `CIL-${modeCode}-${stamp}`;
}

export function validateAndBuildDispatchPayload(
  input: DispatchInput,
): DispatchValidationResult {
  const trimmedPrompt = input.prompt.trim();

  if (input.mode === 'upscale' && !input.referenceFileName && trimmedPrompt.length === 0) {
    return {
      ok: false,
      error:
        'Lampirkan gambar referensi atau tulis catatan restorasi detail terlebih dahulu sebelum menjalankan 4x Upscale.',
    };
  }

  if (input.mode !== 'upscale' && trimmedPrompt.length < 6) {
    return {
      ok: false,
      error:
        'Tuliskan deskripsi prompt minimal 6 karakter atau pilih salah satu resep cepat di bawah konsol.',
    };
  }

  const modeMeta = getModeMeta(input.mode);
  const estimate = estimateCreditCost(input.mode, input.modelId);
  const capturedDate = input.now ?? new Date();

  const payload: ContextDispatchPayload = {
    dispatchId: buildDispatchId(input.mode, capturedDate),
    targetRoute: '/studio',
    mode: input.mode,
    modeLabel: modeMeta.tabLabel,
    modelId: estimate.model.id,
    modelName: estimate.model.name,
    providerGroup: estimate.model.providerGroup,
    aspectRatio: modeMeta.showAspectRatio ? input.aspectRatio : null,
    prompt:
      trimmedPrompt.length > 0
        ? trimmedPrompt
        : 'Restorasi detail organik 4x otomatis (pertahankan tekstur asli).',
    referenceFileName: input.referenceFileName,
    estimatedCredits: estimate.credits,
    creditEstimateText: estimate.creditEstimateText,
    unitLabel: estimate.unitLabel,
    maxResolution: estimate.model.maxResolution,
    avgLatencySec: estimate.model.avgLatencySec,
    isDeterministic: estimate.model.isDeterministic,
    policy: CREDIT_POLICY,
    capturedAt: capturedDate.toISOString(),
  };

  return {
    ok: true,
    payload,
  };
}
