import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Code2,
  Film,
  ImagePlus,
  Layers,
  Loader2,
  Maximize2,
  Paperclip,
  Pause,
  Play,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  HERO_COMPARE_RENDERS,
  HERO_SHOWCASE_TILES,
  HeroShowcaseTile,
  STUDIO_MEDIA_ASSETS,
} from '../data/mediaAssets';
import { PromptTemplate } from '../data/promptTemplates';
import {
  ASPECT_RATIO_OPTIONS,
  AspectRatioOption,
  QUICK_RECIPES,
  QuickRecipe,
  SAMPLE_REFERENCE_ASSETS,
  STUDIO_MODES,
  StudioMode,
  TRUST_POLICY_ITEMS,
} from '../data/studioRegistry';
import {
  ContextDispatchPayload,
  estimateCreditCost,
  getDefaultModelForMode,
  getModeMeta,
  getModelsForMode,
  resolveModelForMode,
  validateAndBuildDispatchPayload,
} from '../utils/studioOrchestrator';
import { PromptLibrary } from './PromptLibrary';
import { SmartVisualMedia } from './SmartVisualMedia';

export interface ExternalModelRequest {
  mode: StudioMode;
  modelId: string;
  nonce: number;
}

interface HeroSectionProps {
  activeMode: StudioMode;
  onModeChange: (mode: StudioMode) => void;
  promptInputRef: React.RefObject<HTMLTextAreaElement | null>;
  navNotice: string | null;
  onDismissNavNotice: () => void;
  externalModelRequest?: ExternalModelRequest | null;
}

const MODE_DEFAULT_PREVIEW_ASSET: Record<StudioMode, string> = {
  image: 'skincare-amber-macro',
  video: 'coffee-pour-cinema',
  compare: 'skincare-amber-macro',
  upscale: 'product-fragrance-glass',
};

function getPreviewAssetForSelection(
  mode: StudioMode,
  modelId: string,
  promptText: string,
): string {
  const lower = promptText.toLowerCase();
  if (lower.includes('kopi') || lower.includes('espresso') || lower.includes('kafe')) {
    return 'coffee-pour-cinema';
  }
  if (lower.includes('tenun') || lower.includes('batik') || lower.includes('jaket')) {
    return 'fashion-editorial-coat';
  }
  if (lower.includes('kemasan') || lower.includes('teh') || lower.includes('poster')) {
    return 'packaging-editorial-ceramic';
  }
  if (modelId === 'flux-pro') {
    return 'fashion-editorial-coat';
  }
  if (modelId === 'gpt-image') {
    return 'packaging-editorial-ceramic';
  }
  if (modelId === 'veo-video') {
    return 'architecture-pavilion-dusk';
  }
  if (modelId === 'kling-omni') {
    return 'coffee-pour-cinema';
  }
  return MODE_DEFAULT_PREVIEW_ASSET[mode];
}

function getAspectClassForHeroPreview(ratio: AspectRatioOption, mode: StudioMode): string {
  if (mode === 'upscale' || mode === 'video') {
    return 'w-full h-[240px] sm:h-[360px]';
  }
  switch (ratio) {
    case '1:1':
    case '9:16':
    case '16:9':
    case '4:5':
    default:
      return 'w-full h-[240px] sm:h-[360px]';
  }
}

export function HeroSection({
  activeMode,
  onModeChange,
  promptInputRef,
  navNotice,
  onDismissNavNotice,
  externalModelRequest,
}: HeroSectionProps) {
  const [selectedModelId, setSelectedModelId] = useState<string>(
    () => getDefaultModelForMode(activeMode).id,
  );
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('4:5');
  const [prompt, setPrompt] = useState<string>('');
  const [referenceFileName, setReferenceFileName] = useState<string | null>(null);
  const [isReferencePanelOpen, setIsReferencePanelOpen] = useState<boolean>(false);
  const [referenceFeedback, setReferenceFeedback] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isPromptLibraryOpen, setIsPromptLibraryOpen] = useState<boolean>(false);
  const [appliedTemplateMeta, setAppliedTemplateMeta] = useState<{
    title: string;
    previewAssetId: string;
  } | null>(null);

  // 1.6s AI Synthesis animation + Live Interactive Result Canvas states
  const [isSynthesizing, setIsSynthesizing] = useState<boolean>(false);
  const [dispatchedPayload, setDispatchedPayload] =
    useState<ContextDispatchPayload | null>(null);
  const [showRawJson, setShowRawJson] = useState<boolean>(false);
  const [selectedCompareId, setSelectedCompareId] = useState<string>('cmp-gemini');
  const [videoTimeSec, setVideoTimeSec] = useState<number>(1.8);
  const [isVideoPlaying, setIsVideoPlaying] = useState<boolean>(true);
  const [upscaleSplitPercent, setUpscaleSplitPercent] = useState<number>(42);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dispatchTimerRef = useRef<number | null>(null);

  const modeMeta = getModeMeta(activeMode);
  const availableModels = getModelsForMode(activeMode);
  const resolvedModel = resolveModelForMode(activeMode, selectedModelId);
  const creditEstimate = estimateCreditCost(activeMode, resolvedModel.id);

  const activePreviewAssetId = useMemo(
    () =>
      appliedTemplateMeta?.previewAssetId ??
      getPreviewAssetForSelection(activeMode, resolvedModel.id, prompt),
    [appliedTemplateMeta, activeMode, resolvedModel.id, prompt],
  );
  const activePreviewAsset =
    STUDIO_MEDIA_ASSETS[activePreviewAssetId] ??
    STUDIO_MEDIA_ASSETS['skincare-amber-macro'];

  const duplicatedShowcaseTiles = useMemo(
    () => [...HERO_SHOWCASE_TILES, ...HERO_SHOWCASE_TILES],
    [],
  );

  useEffect(() => {
    const modelsForNextMode = getModelsForMode(activeMode);
    if (!modelsForNextMode.some((m) => m.id === selectedModelId)) {
      setSelectedModelId(getDefaultModelForMode(activeMode).id);
    }
    setValidationError(null);
  }, [activeMode, selectedModelId]);

  useEffect(() => {
    if (!externalModelRequest) {
      return;
    }
    const resolved = resolveModelForMode(
      externalModelRequest.mode,
      externalModelRequest.modelId,
    );
    setSelectedModelId(resolved.id);
    setDispatchedPayload(null);
    setValidationError(null);
  }, [externalModelRequest]);

  // Smooth looping 00:00 -> 00:05 timecode counter for video mode
  useEffect(() => {
    if (activeMode !== 'video' || !isVideoPlaying) {
      return;
    }
    const intervalId = window.setInterval(() => {
      setVideoTimeSec((prev) => {
        const next = prev + 0.1;
        return next >= 5.0 ? 0.0 : Number(next.toFixed(1));
      });
    }, 100);
    return () => window.clearInterval(intervalId);
  }, [activeMode, isVideoPlaying]);

  useEffect(() => {
    return () => {
      if (dispatchTimerRef.current !== null) {
        window.clearTimeout(dispatchTimerRef.current);
      }
    };
  }, []);

  const handleModeSelect = (nextMode: StudioMode) => {
    onModeChange(nextMode);
    setDispatchedPayload(null);
    setValidationError(null);
    setAppliedTemplateMeta(null);
  };

  const triggerSynthesisPreview = (payload: ContextDispatchPayload) => {
    if (dispatchTimerRef.current !== null) {
      window.clearTimeout(dispatchTimerRef.current);
    }
    setValidationError(null);
    setIsSynthesizing(true);
    setShowRawJson(false);

    dispatchTimerRef.current = window.setTimeout(() => {
      setIsSynthesizing(false);
      setDispatchedPayload(payload);
    }, 1600);
  };

  const handleRecipeClick = (recipe: QuickRecipe) => {
    onModeChange(recipe.mode);
    setSelectedModelId(getDefaultModelForMode(recipe.mode).id);
    setAspectRatio(recipe.defaultRatio);
    setPrompt(recipe.promptText);
    setValidationError(null);
    setDispatchedPayload(null);
    setAppliedTemplateMeta(null);

    if (recipe.mode === 'upscale' && !referenceFileName) {
      setReferenceFileName(SAMPLE_REFERENCE_ASSETS[0].fileName);
      setReferenceFeedback(
        `Referensi sampel "${SAMPLE_REFERENCE_ASSETS[0].fileName}" otomatis dilampirkan untuk uji 4x Upscale.`,
      );
    }

    window.requestAnimationFrame(() => {
      promptInputRef.current?.focus();
    });
  };

  const handleSelectPromptTemplate = (template: PromptTemplate) => {
    const targetModeMeta = getModeMeta(template.mode);

    if (template.mode !== activeMode) {
      onModeChange(template.mode);
      setSelectedModelId(getDefaultModelForMode(template.mode).id);
    }

    if (targetModeMeta.showAspectRatio) {
      setAspectRatio(template.recommendedRatio);
    }

    setPrompt(template.promptText);
    setValidationError(null);
    setDispatchedPayload(null);
    setAppliedTemplateMeta({
      title: template.title,
      previewAssetId: template.previewAssetId,
    });

    if (template.mode === 'upscale' && !referenceFileName) {
      setReferenceFileName(SAMPLE_REFERENCE_ASSETS[0].fileName);
      setReferenceFeedback(
        `Referensi sampel "${SAMPLE_REFERENCE_ASSETS[0].fileName}" otomatis dilampirkan untuk uji 4x Upscale.`,
      );
    }

    setIsPromptLibraryOpen(false);
    window.requestAnimationFrame(() => {
      promptInputRef.current?.focus();
    });
  };

  const handleChainFromImage = (targetMode: 'upscale' | 'video') => {
    const assetName = `${activePreviewAsset.id}-master.png`;
    setReferenceFileName(assetName);
    setReferenceFeedback(`Aset "${activePreviewAsset.title}" diteruskan via Asset-ID.`);
    onModeChange(targetMode);
    setSelectedModelId(getDefaultModelForMode(targetMode).id);

    const nextPrompt =
      targetMode === 'upscale'
        ? prompt.trim() ||
          `Tingkatkan ketajaman detail makro ${activePreviewAsset.title} menjadi master cetak 4K tanpa artefak plastik.`
        : prompt.trim() ||
          `Gerakan kamera sinematik dolly-in mengelilingi ${activePreviewAsset.title}, cahaya studio natural 24fps.`;

    setPrompt(nextPrompt);

    const result = validateAndBuildDispatchPayload({
      mode: targetMode,
      modelId: getDefaultModelForMode(targetMode).id,
      aspectRatio,
      prompt: nextPrompt,
      referenceFileName: assetName,
    });
    if (result.ok && result.payload) {
      triggerSynthesisPreview(result.payload);
    }
  };

  const handleShowcaseTileClick = (tile: HeroShowcaseTile) => {
    onModeChange(tile.targetMode);
    const matchingModels = getModelsForMode(tile.targetMode);
    const matched = matchingModels.find(
      (m) => m.name.toLowerCase() === tile.engineName.toLowerCase(),
    );
    if (matched) {
      setSelectedModelId(matched.id);
    } else {
      setSelectedModelId(getDefaultModelForMode(tile.targetMode).id);
    }
    const asset = STUDIO_MEDIA_ASSETS[tile.assetId];
    if (asset) {
      setPrompt(
        `Produksi studio komersial terinspirasi "${asset.title}" menggunakan ${tile.engineName} (${tile.creditLabel}), pencahayaan editorial presisi.`,
      );
    }
    setDispatchedPayload(null);
    window.requestAnimationFrame(() => {
      promptInputRef.current?.focus();
    });
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    setReferenceFileName(file.name);
    setReferenceFeedback(`Berkas referensi "${file.name}" siap dikirim ke konteks studio.`);
    setIsReferencePanelOpen(false);
    setValidationError(null);
  };

  const handleAttachSampleReference = (fileName: string, label: string) => {
    setReferenceFileName(fileName);
    setReferenceFeedback(`Referensi "${label}" (${fileName}) terlampir pada sesi ini.`);
    setIsReferencePanelOpen(false);
    setValidationError(null);
  };

  const handleClearReference = () => {
    setReferenceFileName(null);
    setReferenceFeedback(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSynthesizing) {
      return;
    }

    const result = validateAndBuildDispatchPayload({
      mode: activeMode,
      modelId: resolvedModel.id,
      aspectRatio,
      prompt,
      referenceFileName,
    });

    if (!result.ok || !result.payload) {
      setValidationError(result.error ?? 'Mohon lengkapi prompt sebelum melanjutkan.');
      setDispatchedPayload(null);
      promptInputRef.current?.focus();
      return;
    }

    triggerSynthesisPreview(result.payload);
  };

  const selectedCompareOption =
    HERO_COMPARE_RENDERS.find((item) => item.id === selectedCompareId) ??
    HERO_COMPARE_RENDERS[0];

  const formattedTimecode = `00:0${Math.min(5, Math.floor(videoTimeSec))}.${Math.floor(
    (videoTimeSec % 1) * 10,
  )}`;

  return (
    <section
      id="top"
      aria-labelledby="hero-display-heading"
      className="relative mx-auto w-full max-w-[1160px] px-5 pt-7 pb-16 sm:px-8 sm:pt-10 lg:pt-11 sm:pb-24"
    >
      {/* Quiet Inline Notice */}
      <AnimatePresence>
        {navNotice && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="mx-auto mb-7 flex max-w-[760px] items-center justify-between gap-3 rounded-xl bg-[#15203B]/80 px-4 py-2.5 text-xs sm:text-[13px] text-[#A8B5CF] border border-[rgba(168,240,214,0.14)]"
          >
            <span>{navNotice}</span>
            <button
              type="button"
              onClick={onDismissNavNotice}
              aria-label="Tutup pemberitahuan"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#A8B5CF] hover:text-[#F4F7FB] transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Editorial Header Copy */}
      <div className="mx-auto max-w-[840px] text-center">
        <div className="inline-flex max-w-full items-center justify-center rounded-full border border-[rgba(168,240,214,0.14)] bg-[#15203B]/45 px-4 py-1.5 text-[12px] sm:text-[13px] font-medium text-[#A8B5CF]">
          <span className="leading-snug">
            Multi-Model AI Orchestration · Satu Workspace, Tanpa Berpindah Platform
          </span>
        </div>

        <h1
          id="hero-display-heading"
          className="font-display-editorial mx-auto mt-5 max-w-[820px] text-[2.45rem] font-medium leading-[1.06] text-[#F4F7FB] sm:text-[3.5rem] lg:text-[4.3rem] [text-wrap:balance]"
        >
          Satu Studio Presisi untuk{' '}
          <span className="bg-gradient-to-r from-[#A8F0D6] via-[#8FEAFF] to-[#A8F0D6] bg-clip-text font-semibold italic text-transparent">
            Semua Engine AI
          </span>{' '}
          Terdepan.
        </h1>

        <p className="mx-auto mt-3.5 max-w-[630px] text-[15px] leading-[1.62] text-[#A8B5CF] sm:mt-4 sm:text-[16px]">
          Produksi visual komersial, sintesis video sinematik, komparasi 4-engine
          paralel, hingga 4x print upscaling dalam satu kanvas studio hidup.
        </p>
      </div>

      {/* Interactive Action Console + Live Interactive Result Canvas */}
      <div
        id="action-console"
        className="mx-auto mt-8 max-w-[960px] scroll-mt-24 sm:mt-9"
      >
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-2xl bg-[#15203B]/68 backdrop-blur-md border border-[rgba(168,240,214,0.14)] shadow-[0_28px_84px_-30px_rgba(4,9,22,0.78)] overflow-hidden"
        >
          {/* Mode Tabs Bar */}
          <div className="flex flex-col gap-3 border-b border-[rgba(168,240,214,0.10)] px-4 pt-4 pb-3.5 sm:px-6 sm:pt-5 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="tablist"
              aria-label="Mode orkestrasi studio"
              className="grid w-full grid-cols-2 gap-1 rounded-xl bg-[#10182D]/65 p-1 sm:inline-flex sm:w-auto"
            >
              {STUDIO_MODES.map((tab) => {
                const isActive = activeMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    id={`studio-tab-${tab.id}`}
                    aria-selected={isActive}
                    aria-controls="studio-console-panel"
                    onClick={() => handleModeSelect(tab.id)}
                    className={`relative min-h-[40px] rounded-lg px-3.5 py-2 text-xs sm:text-[13px] font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'text-[#10182D]'
                        : 'text-[#A8B5CF] hover:text-[#F4F7FB]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="cil-active-mode-pill"
                        transition={{
                          type: 'spring',
                          stiffness: 460,
                          damping: 36,
                        }}
                        className="absolute inset-0 rounded-lg bg-[#A8F0D6]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{tab.tabLabel}</span>
                  </button>
                );
              })}
            </div>

            <p className="hidden text-xs text-[#8B9BB8] whitespace-nowrap lg:block">
              {modeMeta.helperHint}
            </p>
          </div>

          {/* Prompt Input Surface */}
          <div
            id="studio-console-panel"
            role="tabpanel"
            aria-labelledby={`studio-tab-${activeMode}`}
            className="px-4 pt-4 pb-2.5 sm:px-6 sm:pt-4"
          >
            <label htmlFor="cil-prompt-textarea" className="sr-only">
              Prompt produksi untuk {modeMeta.tabLabel}
            </label>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
              <textarea
                ref={promptInputRef}
                id="cil-prompt-textarea"
                rows={2}
                value={prompt}
                onChange={(event) => {
                  setPrompt(event.target.value);
                  if (appliedTemplateMeta) {
                    setAppliedTemplateMeta(null);
                  }
                  if (validationError) {
                    setValidationError(null);
                  }
                }}
                placeholder={modeMeta.placeholder}
                className="min-h-[72px] w-full flex-1 resize-none bg-transparent text-[15px] leading-[1.62] text-[#F4F7FB] placeholder:text-[#8B9BB8] focus:outline-none sm:min-h-[78px] sm:text-[15.5px]"
              />

              <button
                type="button"
                onClick={() => setIsPromptLibraryOpen(true)}
                aria-expanded={isPromptLibraryOpen}
                aria-haspopup="dialog"
                data-testid="open-prompt-library-btn"
                className={`inline-flex min-h-[44px] sm:min-h-[40px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                  isPromptLibraryOpen
                    ? 'border-[rgba(168,240,214,0.42)] bg-[#A8F0D6]/14 text-[#A8F0D6]'
                    : 'border-[rgba(168,240,214,0.16)] bg-[#10182D]/65 text-[#A8B5CF] hover:border-[rgba(168,240,214,0.34)] hover:bg-[#1B294A]/70 hover:text-[#A8F0D6]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Prompt Library</span>
              </button>
            </div>

            {(referenceFileName ||
              prompt.length > 0 ||
              referenceFeedback ||
              appliedTemplateMeta) && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  {appliedTemplateMeta && (
                    <span
                      data-testid="applied-template-indicator"
                      className="text-[#A8F0D6]"
                    >
                      Template aktif: <strong className="font-medium">{appliedTemplateMeta.title}</strong>
                    </span>
                  )}
                  {referenceFileName && (
                    <span className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-[#10182D]/75 px-2.5 py-1 text-[#A8F0D6] border border-[rgba(168,240,214,0.20)]">
                      <Paperclip className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate max-w-[210px] sm:max-w-[300px]">
                        {referenceFileName}
                      </span>
                      <button
                        type="button"
                        onClick={handleClearReference}
                        aria-label={`Hapus referensi ${referenceFileName}`}
                        className="ml-0.5 rounded p-0.5 text-[#A8B5CF] hover:text-[#F4F7FB] cursor-pointer"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  )}
                  {referenceFeedback && !referenceFileName && (
                    <span className="text-[#A8B5CF]">{referenceFeedback}</span>
                  )}
                </div>

                {prompt.length > 0 && (
                  <div className="flex items-center gap-3 text-[#6F7F9E] tabular-nums ml-auto">
                    <span>{prompt.trim().length} karakter</span>
                    <button
                      type="button"
                      onClick={() => {
                        setPrompt('');
                        setDispatchedPayload(null);
                        setAppliedTemplateMeta(null);
                        promptInputRef.current?.focus();
                      }}
                      className="text-[#A8B5CF] hover:text-[#F4F7FB] transition-colors cursor-pointer"
                    >
                      Bersihkan
                    </button>
                  </div>
                )}
              </div>
            )}

            <AnimatePresence>
              {isReferencePanelOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.15 }}
                  className="mt-3 rounded-xl bg-[#10182D]/75 p-3.5 border border-[rgba(168,240,214,0.14)]"
                >
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[rgba(168,240,214,0.08)]">
                    <span className="text-xs font-medium text-[#F4F7FB]">
                      Lampirkan Gambar Referensi (Style / Komposisi / Produk)
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsReferencePanelOpen(false)}
                      aria-label="Tutup panel referensi"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#A8B5CF] hover:text-[#F4F7FB] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-[rgba(168,240,214,0.22)] bg-[#15203B]/70 px-3.5 py-2 text-xs font-medium text-[#F4F7FB] hover:border-[#A8F0D6] hover:text-[#A8F0D6] transition-colors cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Unggah dari Perangkat (PNG / JPG / WEBP)</span>
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11.5px] text-[#6F7F9E]">
                        Atau pakai sampel:
                      </span>
                      {SAMPLE_REFERENCE_ASSETS.map((sample) => (
                        <button
                          key={sample.id}
                          type="button"
                          onClick={() =>
                            handleAttachSampleReference(
                              sample.fileName,
                              sample.label,
                            )
                          }
                          className="min-h-[36px] rounded-lg bg-[#15203B]/90 px-3 py-1.5 text-xs text-[#A8B5CF] hover:text-[#A8F0D6] border border-[rgba(168,240,214,0.10)] transition-colors cursor-pointer"
                        >
                          {sample.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              tabIndex={-1}
              aria-hidden="true"
              className="hidden"
            />
          </div>

          {/* Controls Row: Model Selector, Reference Button, Aspect Ratio Pills */}
          <div className="border-t border-[rgba(168,240,214,0.10)] px-4 py-4 sm:px-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:flex-wrap">
                <div className="relative min-w-0 sm:min-w-[260px]">
                  <label htmlFor="cil-model-selector" className="sr-only">
                    Pilih engine AI
                  </label>
                  <select
                    id="cil-model-selector"
                    value={resolvedModel.id}
                    onChange={(event) => {
                      setSelectedModelId(event.target.value);
                      setDispatchedPayload(null);
                    }}
                    className="min-h-[42px] w-full appearance-none rounded-xl bg-[#10182D]/75 py-2.5 pr-9 pl-3.5 text-xs sm:text-[13px] font-medium text-[#F4F7FB] border border-[rgba(168,240,214,0.14)] hover:border-[rgba(168,240,214,0.28)] transition-colors cursor-pointer"
                  >
                    {availableModels.map((model) => (
                      <option
                        key={model.id}
                        value={model.id}
                        className="bg-[#10182D] text-[#F4F7FB]"
                      >
                        {model.name} — {model.providerGroup}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#A8B5CF]"
                    aria-hidden="true"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setIsReferencePanelOpen((prev) => !prev)}
                  aria-expanded={isReferencePanelOpen}
                  className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-[13px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    referenceFileName || isReferencePanelOpen
                      ? 'border-[rgba(168,240,214,0.34)] bg-[#A8F0D6]/12 text-[#A8F0D6]'
                      : 'border-[rgba(168,240,214,0.14)] bg-[#10182D]/60 text-[#A8B5CF] hover:border-[rgba(168,240,214,0.28)] hover:text-[#F4F7FB]'
                  }`}
                >
                  <ImagePlus className="h-4 w-4" aria-hidden="true" />
                  <span>{referenceFileName ? 'Referensi (1)' : 'Referensi'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between sm:justify-start lg:justify-end">
                <AnimatePresence mode="wait" initial={false}>
                  {modeMeta.showAspectRatio ? (
                    <motion.div
                      key="aspect-ratio-group"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.15 }}
                      role="group"
                      aria-label="Rasio aspek"
                      className="flex w-full items-center justify-between gap-1 rounded-xl bg-[#10182D]/60 p-1 border border-[rgba(168,240,214,0.10)] sm:w-auto"
                    >
                      {ASPECT_RATIO_OPTIONS.map((ratio) => {
                        const isSelected = aspectRatio === ratio;
                        return (
                          <button
                            key={ratio}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => {
                              setAspectRatio(ratio);
                              setDispatchedPayload(null);
                            }}
                            className={`tabular-nums min-h-[34px] flex-1 sm:flex-none rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                              isSelected
                                ? 'bg-[#1B294A] text-[#A8F0D6] border border-[rgba(168,240,214,0.28)]'
                                : 'border border-transparent text-[#A8B5CF] hover:text-[#F4F7FB]'
                            }`}
                          >
                            {ratio}
                          </button>
                        );
                      })}
                    </motion.div>
                  ) : (
                    <motion.p
                      key="upscale-ratio-note"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.15 }}
                      className="tabular-nums text-xs text-[#A8B5CF]"
                    >
                      Rasio asli dipertahankan · Output {resolvedModel.maxResolution}
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <AnimatePresence>
              {validationError && (
                <motion.div
                  role="alert"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.15 }}
                  className="mt-3.5 flex items-start gap-2.5 rounded-xl bg-[#FF7A8A]/10 px-3.5 py-2.5 text-xs sm:text-[13px] text-[#FF7A8A] border border-[#FF7A8A]/28"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{validationError}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Live Credit Estimator + Primary Dynamic CTA */}
            <div className="mt-4 flex flex-col gap-4 border-t border-[rgba(168,240,214,0.08)] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-col gap-0.5">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="text-xs font-medium text-[#A8B5CF]">
                    Estimasi Kredit:
                  </span>
                  <span
                    data-testid="credit-estimate-value"
                    className="tabular-nums text-[16px] font-semibold text-[#F2C16B]"
                  >
                    {creditEstimate.creditEstimateText}
                  </span>
                </div>
                <p className="tabular-nums text-[11.5px] text-[#8B9BB8]">
                  {resolvedModel.maxResolution} · Rata-rata ~
                  {resolvedModel.avgLatencySec.toFixed(1).replace('.', ',')} dtk ·{' '}
                  {resolvedModel.isDeterministic
                    ? 'Seed deterministik tersedia'
                    : 'Mode eksplorasi kreatif'}
                </p>
              </div>

              <button
                type="submit"
                disabled={isSynthesizing}
                className="inline-flex min-h-[46px] w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#A8F0D6] hover:bg-[#8FEAFF] px-6 py-2.5 text-sm font-semibold text-[#10182D] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-80 disabled:cursor-wait"
              >
                {isSynthesizing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Menyintesis Visual...</span>
                  </>
                ) : (
                  <>
                    <span>{modeMeta.ctaLabel}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </div>

          {/* LIVE INTERACTIVE RESULT CANVAS (Always visible studio canvas, reacts to mode & 1.6s synthesis) */}
          <div
            data-testid="hero-live-result-canvas"
            className="border-t border-[rgba(168,240,214,0.14)] bg-[#0C1324]/85 p-4 sm:p-6"
          >
            {/* Top Canvas Status Bar */}
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-[#A8B5CF]">
                <Sparkles className="h-3.5 w-3.5 text-[#A8F0D6]" aria-hidden="true" />
                <span className="font-medium text-[#F4F7FB]">
                  {isSynthesizing
                    ? `Sintesis AI Berlangsung · ${resolvedModel.name}`
                    : dispatchedPayload
                      ? `Hasil Pratinjau Studio · ${dispatchedPayload.modelName}`
                      : `Pratinjau Kanvas Langsung · ${modeMeta.tabLabel}`}
                </span>
                <span className="hidden text-[#6F7F9E] sm:inline">·</span>
                <span className="hidden text-[#8B9BB8] sm:inline">
                  {resolvedModel.providerGroup}
                </span>
              </div>

              <div className="flex items-center gap-2.5 tabular-nums">
                <span
                  data-testid="hero-live-credit-badge"
                  className={`rounded-lg px-2.5 py-1 text-[11.5px] font-semibold border ${
                    isSynthesizing
                      ? 'border-[#8FEAFF]/40 bg-[#8FEAFF]/12 text-[#8FEAFF]'
                      : 'border-[rgba(242,193,107,0.28)] bg-[#F2C16B]/10 text-[#F2C16B]'
                  }`}
                >
                  {isSynthesizing
                    ? `Reservasi -${creditEstimate.credits} kredit (Kantong 1)`
                    : dispatchedPayload
                      ? `-${dispatchedPayload.estimatedCredits} kredit terestimasi`
                      : creditEstimate.creditEstimateText}
                </span>
              </div>
            </div>

            {/* Mode-Specific Living Visual Output Stage */}
            <div className="relative overflow-hidden rounded-xl border border-[rgba(168,240,214,0.14)] bg-[#10182D]">
              {/* 1.6s AI Synthesis Scanline Overlay */}
              {isSynthesizing && (
                <div
                  data-testid="hero-synthesis-overlay"
                  className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between bg-[#0B1120]/45 p-4 backdrop-blur-[5px] transition-all duration-300"
                >
                  <div className="flex items-center justify-between text-xs font-medium text-[#8FEAFF]">
                    <span>Memproyeksikan latensi &amp; cahaya komersial...</span>
                    <span className="tabular-nums">1,6 dtk</span>
                  </div>
                  <div className="cil-scanline-beam h-14 w-full bg-gradient-to-b from-transparent via-[#8FEAFF]/50 to-transparent shadow-[0_0_28px_rgba(143,234,255,0.65)]" />
                  <div className="flex items-center justify-between text-[11px] text-[#A8F0D6]">
                    <span>Proteksi Auto-Refund Aktif</span>
                    <span className="tabular-nums">{resolvedModel.maxResolution}</span>
                  </div>
                </div>
              )}

              {/* MODE: IMAGE */}
              {activeMode === 'image' && (
                <div className="relative">
                  <SmartVisualMedia
                    assetId={activePreviewAsset.id}
                    motionMode="static-zoom"
                    aspectClassName={getAspectClassForHeroPreview(aspectRatio, activeMode)}
                    isSynthesizing={isSynthesizing}
                    priority
                    imageClassName={
                      isSynthesizing
                        ? 'scale-105 blur-[6px] opacity-65'
                        : 'blur-0 opacity-100'
                    }
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5">
                    <div className="max-w-[540px]">
                      <p className="text-[11.5px] font-medium text-[#A8F0D6]">
                        {activePreviewAsset.categoryLabel} · Rasio {aspectRatio}
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs sm:text-[13px] text-[#F4F7FB]">
                        {prompt.trim() ||
                          `Foto editorial ${activePreviewAsset.title} dengan pencahayaan studio terarah dan ketajaman komersial 2048px.`}
                      </p>
                    </div>

                    <div className="pointer-events-auto flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleChainFromImage('upscale')}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[rgba(168,240,214,0.34)] bg-[#10182D]/88 px-3 py-1.5 text-[11.5px] font-medium text-[#A8F0D6] backdrop-blur-md hover:border-[#A8F0D6] hover:bg-[#15203B] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Chain ke 4x Upscale</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChainFromImage('video')}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[rgba(143,234,255,0.34)] bg-[#10182D]/88 px-3 py-1.5 text-[11.5px] font-medium text-[#8FEAFF] backdrop-blur-md hover:border-[#8FEAFF] hover:bg-[#15203B] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Film className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Ubah ke Video</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* MODE: VIDEO */}
              {activeMode === 'video' && (
                <div className="relative">
                  <div className="relative h-[240px] sm:h-[360px] w-full overflow-hidden bg-[#0E162A]">
                    <img
                      src={activePreviewAsset.url}
                      alt={activePreviewAsset.alt}
                      referrerPolicy="no-referrer"
                      className={`h-full w-full object-cover cil-ken-burns-active ${
                        !isVideoPlaying ? 'cil-ken-burns-paused' : ''
                      } ${isSynthesizing ? 'blur-[6px] opacity-65' : ''}`}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#091022]/90 via-transparent to-[#091022]/30"
                    />

                    {/* Top Motion Telemetry + Play/Pause Control */}
                    <div className="absolute top-3.5 right-3.5 left-3.5 z-20 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 rounded-lg border border-[rgba(143,234,255,0.30)] bg-[#10182D]/85 px-3 py-1.5 text-[11.5px] font-medium text-[#8FEAFF] backdrop-blur-md">
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full bg-[#8FEAFF] ${
                            isVideoPlaying ? 'animate-pulse' : 'opacity-40'
                          }`}
                        />
                        <span className="tabular-nums">MOTION · 1080p 24fps</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsVideoPlaying((prev) => !prev)}
                        aria-label={isVideoPlaying ? 'Jeda klip video' : 'Putar klip video'}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[rgba(168,240,214,0.30)] bg-[#10182D]/88 px-3.5 py-1.5 text-xs font-medium text-[#F4F7FB] backdrop-blur-md hover:border-[#A8F0D6] hover:text-[#A8F0D6] transition-colors cursor-pointer"
                      >
                        {isVideoPlaying ? (
                          <>
                            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Jeda</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Putar</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Bottom Keyframe Thumbnails + 00:00 -> 00:05 Timecode Scrubber */}
                    <div className="absolute inset-x-0 bottom-0 z-20 p-4 sm:p-5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="flex items-center gap-1.5 rounded-lg border border-[rgba(168,240,214,0.18)] bg-[#10182D]/85 p-1 backdrop-blur-md">
                            <img
                              src={activePreviewAsset.url}
                              alt="Start Frame"
                              referrerPolicy="no-referrer"
                              className="h-9 w-14 rounded object-cover"
                            />
                            <span className="pr-1.5 text-[10.5px] font-medium text-[#A8B5CF]">
                              Frame Awal
                            </span>
                          </div>
                          <ArrowRight className="h-3.5 w-3.5 text-[#6F7F9E]" aria-hidden="true" />
                          <div className="flex items-center gap-1.5 rounded-lg border border-[rgba(143,234,255,0.24)] bg-[#10182D]/85 p-1 backdrop-blur-md">
                            <img
                              src={STUDIO_MEDIA_ASSETS['coffee-espresso-macro'].url}
                              alt="End Frame"
                              referrerPolicy="no-referrer"
                              className="h-9 w-14 rounded object-cover brightness-105 scale-105"
                            />
                            <span className="pr-1.5 text-[10.5px] font-medium text-[#8FEAFF]">
                              Frame Akhir
                            </span>
                          </div>
                        </div>

                        <div className="tabular-nums text-xs font-medium text-[#F4F7FB]">
                          <span className="text-[#8FEAFF]">{formattedTimecode}</span>
                          <span className="text-[#6F7F9E]"> / 00:05.0</span>
                        </div>
                      </div>

                      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#15203B]/90">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#A8F0D6] via-[#8FEAFF] to-[#F2C16B] transition-[width] duration-100"
                          style={{ width: `${(videoTimeSec / 5.0) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* MODE: 4-ENGINE COMPARE (2x2 Distinct Renders + Click-to-Select Winner) */}
              {activeMode === 'compare' && (
                <div className="p-3.5 sm:p-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {HERO_COMPARE_RENDERS.map((renderItem) => {
                      const isWinner = selectedCompareId === renderItem.id;
                      return (
                        <button
                          key={renderItem.id}
                          type="button"
                          onClick={() => setSelectedCompareId(renderItem.id)}
                          aria-pressed={isWinner}
                          className={`group/cmp relative overflow-hidden rounded-xl border text-left transition-all cursor-pointer ${
                            isWinner
                              ? 'border-[#A8F0D6] ring-1 ring-[#A8F0D6]/50'
                              : 'border-[rgba(168,240,214,0.12)] hover:border-[rgba(168,240,214,0.32)]'
                          }`}
                        >
                          <SmartVisualMedia
                            assetId={renderItem.assetId}
                            motionMode="static-zoom"
                            aspectClassName="aspect-[16/10]"
                            isSynthesizing={isSynthesizing}
                            imageClassName={
                              isSynthesizing
                                ? 'blur-[5px] opacity-65'
                                : ''
                            }
                          />
                          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 p-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#F4F7FB]">
                                {renderItem.engineLabel}
                              </span>
                              <span
                                className={`rounded-md px-2 py-0.5 text-[10.5px] font-semibold ${
                                  isWinner
                                    ? 'bg-[#A8F0D6] text-[#10182D]'
                                    : 'bg-[#10182D]/80 text-[#A8B5CF]'
                                }`}
                              >
                                {isWinner ? 'Terpilih' : renderItem.gatewayLabel}
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-1 text-[11px] text-[#A8B5CF]">
                              {renderItem.styleNote}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(168,240,214,0.10)] pt-3 text-xs">
                    <span className="text-[#A8B5CF]">
                      Pemenang terpilih:{' '}
                      <strong className="text-[#A8F0D6]">
                        {selectedCompareOption.engineLabel}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleChainFromImage('upscale')}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[rgba(168,240,214,0.28)] bg-[#15203B] px-3 py-1.5 text-[11.5px] font-semibold text-[#A8F0D6] hover:border-[#A8F0D6] hover:text-[#8FEAFF] transition-colors cursor-pointer"
                    >
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Teruskan Pemenang ke 4x Upscale</span>
                    </button>
                  </div>
                </div>
              )}

              {/* MODE: 4x UPSCALE (Instant Split Sharp-vs-Soft Reveal Preview) */}
              {activeMode === 'upscale' && (
                <div className="relative">
                  <div className="relative h-[240px] sm:h-[360px] w-full overflow-hidden bg-[#0E162A]">
                    {/* Sharp 4x Right Layer */}
                    <img
                      src={activePreviewAsset.url}
                      alt="4x CIL Precision output"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                    {/* Soft 1x Left Layer */}
                    <div
                      className="absolute inset-0"
                      style={{
                        clipPath: `inset(0 ${100 - upscaleSplitPercent}% 0 0)`,
                      }}
                    >
                      <img
                        src={activePreviewAsset.url}
                        alt="1x Raw Draft"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover blur-[3.2px] saturate-[0.82] contrast-[0.92]"
                      />
                    </div>

                    <div
                      aria-hidden="true"
                      style={{ left: `${upscaleSplitPercent}%` }}
                      className="pointer-events-none absolute inset-y-0 z-20 w-px bg-[#8FEAFF] shadow-[0_0_18px_rgba(143,234,255,0.85)]"
                    />

                    <div className="pointer-events-none absolute top-3 left-3 z-20 rounded-lg border border-[rgba(168,240,214,0.16)] bg-[#10182D]/85 px-2.5 py-1 text-[11px] text-[#A8B5CF] backdrop-blur-md">
                      1x Raw Draft
                    </div>
                    <div className="pointer-events-none absolute top-3 right-3 z-20 rounded-lg border border-[rgba(168,240,214,0.30)] bg-[#10182D]/85 px-2.5 py-1 text-[11px] font-medium text-[#A8F0D6] backdrop-blur-md">
                      4x CIL Precision · 4096 × 2304px
                    </div>

                    <div className="absolute inset-x-0 bottom-0 z-20 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-t from-[#091022]/90 via-[#091022]/45 to-transparent p-4">
                      <span className="tabular-nums text-xs text-[#F4F7FB]">
                        Belah tampilan: <strong className="text-[#8FEAFF]">{upscaleSplitPercent}%</strong>
                      </span>
                      <div className="flex items-center gap-1.5">
                        {[25, 42, 75].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => setUpscaleSplitPercent(pct)}
                            className={`tabular-nums rounded-md px-2.5 py-1 text-[11px] font-medium border cursor-pointer ${
                              upscaleSplitPercent === pct
                                ? 'border-[#A8F0D6] bg-[#15203B] text-[#A8F0D6]'
                                : 'border-[rgba(168,240,214,0.16)] bg-[#10182D]/80 text-[#A8B5CF] hover:text-[#F4F7FB]'
                            }`}
                          >
                            {pct}%
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Inline Context Dispatch Confirmation Panel (Preserved for full payload transparency) */}
          <AnimatePresence>
            {dispatchedPayload && (
              <motion.div
                role="status"
                aria-live="polite"
                data-testid="dispatch-preview-panel"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="border-t border-[rgba(168,240,214,0.16)] bg-[#10182D]/78 px-4 py-4 sm:px-6 sm:py-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs sm:text-[13px] font-semibold text-[#A8F0D6]">
                    <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Konteks siap dikirim ke {dispatchedPayload.targetRoute}
                    </span>
                    <span className="tabular-nums font-normal text-[#A8B5CF]">
                      · {dispatchedPayload.dispatchId}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setShowRawJson((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8FEAFF] hover:text-[#F4F7FB] transition-colors cursor-pointer"
                    >
                      <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {showRawJson ? 'Sembunyikan Payload' : 'Lihat Payload'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDispatchedPayload(null)}
                      aria-label="Tutup ringkasan konteks"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#A8B5CF] hover:text-[#F4F7FB] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <dl className="mt-3.5 grid grid-cols-1 gap-3 border-t border-[rgba(168,240,214,0.08)] pt-3.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <dt className="text-[#6F7F9E]">Mode &amp; Engine</dt>
                    <dd className="mt-0.5 font-medium text-[#F4F7FB]">
                      {dispatchedPayload.modeLabel} · {dispatchedPayload.modelName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6F7F9E]">Rasio &amp; Resolusi</dt>
                    <dd className="tabular-nums mt-0.5 font-medium text-[#F4F7FB]">
                      {dispatchedPayload.aspectRatio ?? 'Asli (4x Upscale)'} ·{' '}
                      {dispatchedPayload.maxResolution}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6F7F9E]">Alokasi Kredit</dt>
                    <dd className="tabular-nums mt-0.5 font-semibold text-[#F2C16B]">
                      {dispatchedPayload.creditEstimateText} (Langganan dulu)
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6F7F9E]">Referensi &amp; Proteksi</dt>
                    <dd className="mt-0.5 font-medium text-[#F4F7FB] truncate">
                      {dispatchedPayload.referenceFileName ?? 'Tanpa lampiran'} ·
                      Auto-refund aktif
                    </dd>
                  </div>
                </dl>

                {showRawJson && (
                  <pre className="mt-3 overflow-x-auto rounded-xl bg-[#0B1224] p-3.5 text-[11.5px] leading-relaxed text-[#A8B5CF] border border-[rgba(168,240,214,0.10)] tabular-nums">
                    {JSON.stringify(dispatchedPayload, null, 2)}
                  </pre>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </form>

        {/* Quick-Start Recipe Chips */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <span className="text-xs font-medium text-[#6F7F9E] mr-1">
            Resep cepat:
          </span>
          {QUICK_RECIPES.map((recipe) => (
            <button
              key={recipe.id}
              type="button"
              onClick={() => handleRecipeClick(recipe)}
              className="min-h-[36px] rounded-full border border-[rgba(168,240,214,0.12)] bg-[#15203B]/45 px-3.5 py-1.5 text-xs font-medium text-[#A8B5CF] hover:border-[rgba(168,240,214,0.32)] hover:bg-[#15203B]/85 hover:text-[#F4F7FB] transition-colors duration-150 cursor-pointer"
            >
              {recipe.label}
            </button>
          ))}
        </div>

        {/* Bottom 3-Item Anti-Dark-Pattern Trust Strip */}
        <div
          aria-label="Kebijakan transparansi kredit dan workspace"
          className="mt-9 border-t border-[rgba(168,240,214,0.12)] pt-6 sm:mt-10"
        >
          <ul className="flex flex-col items-center justify-center gap-2.5 text-center text-xs sm:flex-row sm:flex-wrap sm:gap-x-3 sm:gap-y-2 sm:text-[13px] text-[#A8B5CF]">
            {TRUST_POLICY_ITEMS.map((item, idx) => (
              <li
                key={item.id}
                className="flex items-center gap-3"
              >
                {idx > 0 && (
                  <span
                    aria-hidden="true"
                    className="hidden text-[#6F7F9E] sm:inline"
                  >
                    ·
                  </span>
                )}
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Infinite Slow-Drift Studio Showcase Strip (Pauses on Hover) */}
      <div
        aria-label="Galeri showcase hasil studio multi-model"
        data-testid="hero-showcase-marquee"
        className="cil-marquee-wrapper relative mt-12 overflow-hidden sm:mt-14"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-20 w-10 bg-gradient-to-r from-[#10182D] to-transparent sm:w-20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-20 w-10 bg-gradient-to-l from-[#10182D] to-transparent sm:w-20"
        />

        <div className="cil-marquee-track gap-4 py-1">
          {duplicatedShowcaseTiles.map((tile, idx) => (
            <button
              key={`${tile.id}-${idx}`}
              type="button"
              onClick={() => handleShowcaseTileClick(tile)}
              className="group relative w-[240px] shrink-0 overflow-hidden rounded-2xl border border-[rgba(168,240,214,0.12)] bg-[#15203B]/50 text-left transition-all duration-200 hover:border-[rgba(168,240,214,0.34)] sm:w-[275px] cursor-pointer"
            >
              <SmartVisualMedia
                assetId={tile.assetId}
                motionMode={tile.motionMode}
                aspectClassName="aspect-[16/10]"
                motionBadgeLabel={tile.badgeText}
              />

              {/* Subtle Hover Metadata Overlay */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-2 p-3.5">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#F4F7FB]">
                    {tile.engineName}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#A8B5CF] opacity-90 transition-opacity group-hover:opacity-100">
                    {tile.badgeText}
                  </p>
                </div>
                <span className="tabular-nums shrink-0 rounded-md bg-[#10182D]/82 px-2 py-0.5 text-[11px] font-semibold text-[#F2C16B] backdrop-blur-md">
                  {tile.creditLabel}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Right Slide-Over Context-Aware Prompt Library Drawer */}
      <PromptLibrary
        isOpen={isPromptLibraryOpen}
        activeMode={activeMode}
        onClose={() => setIsPromptLibraryOpen(false)}
        onSelectTemplate={handleSelectPromptTemplate}
      />
    </section>
  );
}
