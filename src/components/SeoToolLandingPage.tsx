import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Loader2,
  Minus,
  Plus,
} from 'lucide-react';
import {
  REGISTRY_MEDIA_MAP,
  SEO_GALLERY_MAP,
} from '../data/mediaAssets';
import { SeoToolPage } from '../data/phase3Data';
import {
  ASPECT_RATIO_OPTIONS,
  AspectRatioOption,
} from '../data/studioRegistry';
import {
  buildFaqPageJsonLd,
  buildSoftwareAppJsonLd,
  buildToolHash,
  getOtherSeoTools,
} from '../utils/phase3Helpers';
import {
  ContextDispatchPayload,
  getModeMeta,
  validateAndBuildDispatchPayload,
} from '../utils/studioOrchestrator';
import { SmartVisualMedia } from './SmartVisualMedia';

interface SeoToolLandingPageProps {
  tool: SeoToolPage;
  onNavigateHome: () => void;
  onNavigateHomeSection: (sectionId: string) => void;
  onNavigateTool: (slug: string) => void;
}

const TOOL_SOFTWARE_SCHEMA_ID = 'cil-tool-software-jsonld';
const TOOL_FAQ_SCHEMA_ID = 'cil-tool-faq-jsonld';

const HOME_DEFAULT_TITLE = 'Creative Imaging Labs™ — AI Production Studio';
const HOME_DEFAULT_DESCRIPTION =
  'Studio orkestrasi kreatif multi-model AI untuk produksi visual komersial, sintesis video sinematik, komparasi 4-engine paralel, dan 4x print upscaling.';

export function SeoToolLandingPage({
  tool,
  onNavigateHome,
  onNavigateHomeSection,
  onNavigateTool,
}: SeoToolLandingPageProps) {
  const [prompt, setPrompt] = useState<string>(
    () => tool.samplePrompts[0]?.promptText ?? '',
  );
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('4:5');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isDispatching, setIsDispatching] = useState<boolean>(false);
  const [dispatchedPayload, setDispatchedPayload] =
    useState<ContextDispatchPayload | null>(null);
  const [openToolFaqId, setOpenToolFaqId] = useState<string | null>(
    tool.toolFaqs[0]?.id ?? null,
  );

  const promptRef = useRef<HTMLTextAreaElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const modeMeta = getModeMeta(tool.heroMode);
  const otherTools = getOtherSeoTools(tool.slug);
  const livingGalleryTiles =
    SEO_GALLERY_MAP[tool.slug] ?? SEO_GALLERY_MAP['gemini-image'];

  // Sync prompt & FAQ state when switching across #/tools/[slug] pages
  useEffect(() => {
    setPrompt(tool.samplePrompts[0]?.promptText ?? '');
    setValidationError(null);
    setDispatchedPayload(null);
    setIsDispatching(false);
    setOpenToolFaqId(tool.toolFaqs[0]?.id ?? null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [tool]);

  // Dynamic <title>, <meta name="description">, and JSON-LD (SoftwareApplication + FAQPage)
  useEffect(() => {
    document.title = tool.seoTitle;

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', tool.metaDescription);
    }

    const injectJsonLd = (id: string, payload: unknown) => {
      const existing = document.getElementById(id);
      if (existing) {
        existing.remove();
      }
      const script = document.createElement('script');
      script.id = id;
      script.type = 'application/ld+json';
      script.text = JSON.stringify(payload);
      document.head.appendChild(script);
    };

    injectJsonLd(TOOL_SOFTWARE_SCHEMA_ID, buildSoftwareAppJsonLd(tool));
    injectJsonLd(
      TOOL_FAQ_SCHEMA_ID,
      buildFaqPageJsonLd(
        tool.toolFaqs.map((faq) => ({
          id: faq.id,
          category: 'Engine & Workflow',
          question: faq.question,
          answer: faq.answer,
        })),
      ),
    );

    return () => {
      document.title = HOME_DEFAULT_TITLE;
      const desc = document.querySelector('meta[name="description"]');
      if (desc) {
        desc.setAttribute('content', HOME_DEFAULT_DESCRIPTION);
      }
      document.getElementById(TOOL_SOFTWARE_SCHEMA_ID)?.remove();
      document.getElementById(TOOL_FAQ_SCHEMA_ID)?.remove();
    };
  }, [tool]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleDispatch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isDispatching) {
      return;
    }

    const result = validateAndBuildDispatchPayload({
      mode: tool.heroMode,
      modelId: tool.defaultModelId,
      aspectRatio,
      prompt,
      referenceFileName:
        tool.heroMode === 'upscale' ? 'aset-studio-sampel.png' : null,
    });

    if (!result.ok || !result.payload) {
      setValidationError(
        result.error ?? 'Tuliskan prompt terlebih dahulu sebelum menjalankan.',
      );
      setDispatchedPayload(null);
      promptRef.current?.focus();
      return;
    }

    const alignedPayload: ContextDispatchPayload = {
      ...result.payload,
      modelId: tool.slug,
      modelName: tool.defaultModelLabel,
      providerGroup: tool.providerGateway,
      estimatedCredits: tool.creditCost,
      creditEstimateText: tool.creditDisplay,
      unitLabel: tool.creditUnit,
    };

    setValidationError(null);
    setIsDispatching(true);
    timerRef.current = window.setTimeout(() => {
      setIsDispatching(false);
      setDispatchedPayload(alignedPayload);
    }, 320);
  };

  return (
    <article
      data-testid={`seo-tool-page-${tool.slug}`}
      className="relative mx-auto w-full max-w-[1160px] px-5 pt-7 pb-20 sm:px-8 sm:pt-10 sm:pb-28"
    >
      {/* Editorial Breadcrumb + Back to Home Button */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[rgba(168,240,214,0.10)] pb-5">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs text-[#A8B5CF]"
        >
          <a
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHome();
            }}
            className="hover:text-[#A8F0D6] transition-colors"
          >
            Beranda
          </a>
          <ChevronRight className="h-3.5 w-3.5 text-[#6F7F9E]" aria-hidden="true" />
          <span>Studio Engine</span>
          <ChevronRight className="h-3.5 w-3.5 text-[#6F7F9E]" aria-hidden="true" />
          <span className="font-medium text-[#F4F7FB]">{tool.engineName}</span>
        </nav>

        <button
          type="button"
          onClick={onNavigateHome}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[rgba(168,240,214,0.18)] bg-[#15203B]/60 px-4 py-1.5 text-xs font-medium text-[#F4F7FB] hover:border-[#A8F0D6] hover:text-[#A8F0D6] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Kembali ke Beranda</span>
        </button>
      </div>

      {/* Context-Preserving Action Hero */}
      <header className="mx-auto mt-10 max-w-[880px] text-center">
        <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#A8B5CF]">
          <span className="text-[#A8F0D6]">{tool.providerGateway}</span>
          <span aria-hidden="true">·</span>
          <span>Kecepatan {tool.speedTier}</span>
          <span
            data-testid="seo-hero-credit-badge"
            className={`tabular-nums rounded-md bg-[#15203B]/75 px-2 py-0.5 font-semibold ${
              tool.creditCost === 0 ? 'text-[#A8F0D6]' : 'text-[#F2C16B]'
            }`}
          >
            {tool.creditDisplay}
          </span>
        </div>

        <h1 className="font-display-editorial mx-auto mt-4 max-w-[820px] text-[2.25rem] font-medium leading-[1.08] text-[#F4F7FB] sm:text-[3.4rem] [text-wrap:balance]">
          {tool.h1}
        </h1>

        <p className="mx-auto mt-4 max-w-[660px] text-[15px] leading-[1.68] text-[#A8B5CF] sm:text-[16.5px]">
          {tool.subtitle}
        </p>
      </header>

      {/* Pre-Locked Interactive Action Console */}
      <div className="mx-auto mt-9 max-w-[860px]">
        <form
          onSubmit={handleDispatch}
          noValidate
          className="rounded-2xl border border-[rgba(168,240,214,0.14)] bg-[#15203B]/68 backdrop-blur-md shadow-[0_28px_84px_-30px_rgba(4,9,22,0.78)]"
        >
          {/* Locked Mode & Model Context Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(168,240,214,0.10)] px-5 py-3.5 sm:px-6">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-lg bg-[#A8F0D6] px-2.5 py-1 font-semibold text-[#10182D]">
                {modeMeta.tabLabel}
              </span>
              <span className="font-medium text-[#F4F7FB]">
                {tool.defaultModelLabel}
              </span>
              <span className="text-[#8B9BB8]">· {tool.providerGateway}</span>
            </div>

            <span
              className={`tabular-nums text-xs font-semibold ${
                tool.creditCost === 0 ? 'text-[#A8F0D6]' : 'text-[#F2C16B]'
              }`}
            >
              {tool.creditDisplay}
            </span>
          </div>

          {/* Prompt Textarea */}
          <div className="px-5 pt-4 pb-3 sm:px-6">
            <label htmlFor="seo-tool-prompt" className="sr-only">
              Prompt produksi untuk {tool.engineName}
            </label>
            <textarea
              ref={promptRef}
              id="seo-tool-prompt"
              rows={3}
              value={prompt}
              onChange={(event) => {
                setPrompt(event.target.value);
                if (validationError) {
                  setValidationError(null);
                }
              }}
              placeholder={modeMeta.placeholder}
              className="min-h-[96px] w-full resize-none bg-transparent text-[15px] leading-[1.64] text-[#F4F7FB] placeholder:text-[#8B9BB8] focus:outline-none"
            />
          </div>

          {/* Controls + Submit Row */}
          <div className="flex flex-col gap-4 border-t border-[rgba(168,240,214,0.10)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              {modeMeta.showAspectRatio ? (
                <div
                  role="group"
                  aria-label="Rasio aspek"
                  className="inline-flex items-center gap-1 rounded-xl border border-[rgba(168,240,214,0.10)] bg-[#10182D]/60 p-1"
                >
                  {ASPECT_RATIO_OPTIONS.map((ratio) => {
                    const selected = aspectRatio === ratio;
                    return (
                      <button
                        key={ratio}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setAspectRatio(ratio);
                          setDispatchedPayload(null);
                        }}
                        className={`tabular-nums min-h-[34px] rounded-lg px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                          selected
                            ? 'border border-[rgba(168,240,214,0.28)] bg-[#1B294A] text-[#A8F0D6]'
                            : 'border border-transparent text-[#A8B5CF] hover:text-[#F4F7FB]'
                        }`}
                      >
                        {ratio}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="tabular-nums text-xs text-[#A8B5CF]">
                  {tool.creditCost === 0
                    ? 'Eksekusi lokal deterministik · 0 kredit (Unlimited)'
                    : 'Rasio aspek asli dipertahankan otomatis · Output 4x'}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isDispatching}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#A8F0D6] hover:bg-[#8FEAFF] px-6 py-2 text-sm font-semibold text-[#10182D] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-75"
            >
              {isDispatching ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Menyiapkan Konteks...</span>
                </>
              ) : (
                <>
                  <span>Jalankan {tool.engineName}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </div>

          {validationError && (
            <div
              role="alert"
              className="mx-5 mb-4 flex items-start gap-2 rounded-xl border border-[#FF7A8A]/28 bg-[#FF7A8A]/10 px-3.5 py-2.5 text-xs text-[#FF7A8A] sm:mx-6"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Live Dispatch Feedback */}
          <AnimatePresence>
            {dispatchedPayload && (
              <motion.div
                role="status"
                aria-live="polite"
                data-testid="seo-dispatch-feedback"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="border-t border-[rgba(168,240,214,0.16)] bg-[#10182D]/72 px-5 py-4 sm:px-6 rounded-b-2xl"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-[#A8F0D6]">
                    <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Konteks {dispatchedPayload.modelName} siap dikirim ke{' '}
                      {dispatchedPayload.targetRoute}
                    </span>
                  </div>
                  <span className="tabular-nums font-semibold text-[#F2C16B]">
                    {dispatchedPayload.creditEstimateText} ·{' '}
                    {dispatchedPayload.dispatchId}
                  </span>
                </div>
                <p className="mt-2 text-xs text-[#A8B5CF]">
                  {dispatchedPayload.aspectRatio
                    ? `Rasio ${dispatchedPayload.aspectRatio} · `
                    : 'Rasio asli · '}
                  Auto-refund aktif jika terblokir moderasi · Prompt: “
                  {dispatchedPayload.prompt}”
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </form>

        {/* Tailored Sample Prompt Chips */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <span className="text-xs font-medium text-[#8B9BB8]">
            Contoh prompt {tool.engineName}:
          </span>
          {tool.samplePrompts.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => {
                setPrompt(sample.promptText);
                setValidationError(null);
                setDispatchedPayload(null);
                promptRef.current?.focus();
              }}
              className="min-h-[36px] rounded-full border border-[rgba(168,240,214,0.14)] bg-[#15203B]/55 px-3.5 py-1.5 text-xs font-medium text-[#A8B5CF] hover:border-[rgba(168,240,214,0.34)] hover:text-[#F4F7FB] transition-colors cursor-pointer"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3-Tile Living Output Gallery (Tailored per Engine Category) */}
      <section
        aria-labelledby="seo-living-gallery-heading"
        data-testid="seo-living-output-gallery"
        className="mt-14 sm:mt-16"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium tracking-[0.06em] text-[#A8F0D6]">
              Galeri Output Hidup · {tool.engineName}
            </p>
            <h2
              id="seo-living-gallery-heading"
              className="font-display-editorial mt-1.5 text-[26px] sm:text-[32px] font-medium text-[#F4F7FB]"
            >
              Contoh Hasil Produksi {tool.engineName}
            </h2>
          </div>
          <span className="tabular-nums text-xs font-medium text-[#8B9BB8]">
            {tool.providerGateway} · {tool.creditDisplay}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
          {livingGalleryTiles.map((tile) => (
            <figure key={tile.id} className="group flex flex-col">
              <div className="overflow-hidden rounded-2xl border border-[rgba(168,240,214,0.12)]">
                <SmartVisualMedia
                  assetId={tile.assetId}
                  motionMode={tile.motionMode}
                  aspectClassName="aspect-[16/10]"
                  showPlayControls={tile.motionMode === 'ken-burns-video'}
                  motionBadgeLabel={
                    tile.motionMode === 'ken-burns-video'
                      ? '5s · LIVE MOTION'
                      : '4x SCAN'
                  }
                />
              </div>
              <figcaption className="mt-3">
                <p className="text-sm font-semibold text-[#F4F7FB]">
                  {tile.caption}
                </p>
                <p className="tabular-nums mt-0.5 text-xs text-[#8B9BB8]">
                  {tile.specLabel}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* 3-Step Engine Workflow Strip */}
      <section
        aria-labelledby="seo-workflow-heading"
        className="mt-20 border-t border-[rgba(168,240,214,0.12)] pt-12"
      >
        <h2
          id="seo-workflow-heading"
          className="font-display-editorial text-[28px] sm:text-[34px] font-medium text-[#F4F7FB]"
        >
          Alur Kerja {tool.engineName}
        </h2>
        <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-0 md:divide-x md:divide-[rgba(168,240,214,0.12)]">
          {tool.workflowSteps.map((step, idx) => (
            <div
              key={step.number}
              className={
                idx === 0 ? 'md:pr-8' : idx === 1 ? 'md:px-8' : 'md:pl-8'
              }
            >
              <span className="tabular-nums text-xs font-semibold tracking-[0.08em] text-[#F2C16B]">
                {step.number}
              </span>
              <h3 className="font-display-editorial mt-1.5 text-[23px] font-semibold text-[#F4F7FB]">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-[1.68] text-[#A8B5CF]">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Transparent Tier Capacity Table */}
      <section
        aria-labelledby="seo-capacity-heading"
        className="mt-20 border-t border-[rgba(168,240,214,0.12)] pt-12"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium tracking-[0.06em] text-[#A8F0D6]">
              Kapasitas Produksi per Paket
            </p>
            <h2
              id="seo-capacity-heading"
              className="font-display-editorial mt-2 text-[28px] sm:text-[34px] font-medium text-[#F4F7FB]"
            >
              Estimasi Output {tool.engineName} Berdasarkan Tier
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onNavigateHomeSection('pricing')}
            className="inline-flex min-h-[40px] w-fit items-center gap-1.5 rounded-full bg-[#A8F0D6] hover:bg-[#8FEAFF] px-5 py-2 text-xs font-semibold text-[#10182D] transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>Lihat Paket Harga ($3–$15)</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-8 overflow-x-auto rounded-2xl border border-[rgba(168,240,214,0.12)] bg-[#15203B]/45">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-[rgba(168,240,214,0.12)] text-xs text-[#8B9BB8]">
              <tr>
                <th className="px-5 py-4 font-medium">Paket Langganan</th>
                <th className="px-5 py-4 font-medium">Harga Bulanan</th>
                <th className="px-5 py-4 font-medium">Kuota Kredit (Kantong 1)</th>
                <th className="px-5 py-4 font-medium">Estimasi Kapasitas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(168,240,214,0.08)]">
              {tool.tierCapacities.map((row) => (
                <tr key={row.tierId} className="hover:bg-[#15203B]/65">
                  <td className="px-5 py-4 font-semibold text-[#F4F7FB]">
                    {row.tierName}
                  </td>
                  <td className="tabular-nums px-5 py-4 text-[#A8B5CF]">
                    {row.priceSummary}
                  </td>
                  <td className="tabular-nums px-5 py-4 font-semibold text-[#F2C16B]">
                    {row.monthlyCredits} kredit/bln
                  </td>
                  <td className="tabular-nums px-5 py-4 font-medium text-[#A8F0D6]">
                    {row.estimatedOutput}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-[#8B9BB8]">
          Hemat 15% pada siklus tahunan · Butuh tambahan mendadak? Paket
          Top-Up permanen (+180 cr Rp80.000/$5 · +400 cr Rp160.000/$10 · +620 cr
          Rp240.000/$15) tidak pernah hangus.
        </p>
      </section>

      {/* Tool-Specific FAQ Accordion + Non-Affiliation Notice */}
      <section
        aria-labelledby="seo-tool-faq-heading"
        className="mt-20 border-t border-[rgba(168,240,214,0.12)] pt-12"
      >
        <h2
          id="seo-tool-faq-heading"
          className="font-display-editorial text-[28px] sm:text-[32px] font-medium text-[#F4F7FB]"
        >
          Tanya Jawab {tool.engineName}
        </h2>
        <div className="mt-6 divide-y divide-[rgba(168,240,214,0.12)] border-y border-[rgba(168,240,214,0.12)]">
          {tool.toolFaqs.map((faq) => {
            const open = openToolFaqId === faq.id;
            return (
              <div key={faq.id} className="py-4 sm:py-5">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenToolFaqId(open ? null : faq.id)}
                  className="flex w-full items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-[15.5px] font-medium text-[#F4F7FB]">
                    {faq.question}
                  </span>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[rgba(168,240,214,0.16)] text-[#A8F0D6]">
                    {open ? (
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </span>
                </button>
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.18 }}
                      className="overflow-hidden"
                    >
                      <p className="pt-3 text-sm leading-[1.7] text-[#A8B5CF]">
                        {faq.answer}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        <p className="mt-6 text-xs leading-relaxed text-[#8B9BB8]">
          Pemberitahuan Non-Afiliasi: {tool.engineName} diakses secara
          independen oleh Creative Imaging Labs™ melalui {tool.providerGateway}{' '}
          berizin. Seluruh merek dagang pihak ketiga dimiliki oleh masing-masing
          pemegangnya tanpa afiliasi langsung dengan Creative Imaging Labs™.
        </p>
      </section>

      {/* Internal SEO Cross-Link Mesh (Links to the other 6 #/tools/[slug]) */}
      <section
        aria-labelledby="seo-crosslink-heading"
        className="mt-20 border-t border-[rgba(168,240,214,0.12)] pt-12"
      >
        <h2
          id="seo-crosslink-heading"
          className="font-display-editorial text-[26px] sm:text-[30px] font-medium text-[#F4F7FB]"
        >
          Jelajahi Engine &amp; Utilitas Lainnya
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {otherTools.map((other) => {
            const mediaSpec = REGISTRY_MEDIA_MAP[other.slug] ?? {
              assetId: 'skincare-amber-macro',
              motionMode: 'static-zoom' as const,
              overlayTag: other.speedTier,
            };
            return (
              <a
                key={other.slug}
                href={buildToolHash(other.slug)}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateTool(other.slug);
                }}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[rgba(168,240,214,0.12)] bg-[#15203B]/45 transition-colors hover:border-[rgba(168,240,214,0.32)] hover:bg-[#15203B]/75"
              >
                <div>
                  <SmartVisualMedia
                    assetId={mediaSpec.assetId}
                    motionMode={mediaSpec.motionMode}
                    aspectClassName="aspect-[16/9]"
                    motionBadgeLabel={mediaSpec.overlayTag}
                  />
                  <div className="p-5 pb-2">
                    <div className="flex items-center justify-between gap-2 text-[11.5px]">
                      <span className="text-[#8B9BB8]">{other.providerGateway}</span>
                      <span
                        className={`tabular-nums font-semibold ${
                          other.creditCost === 0
                            ? 'text-[#A8F0D6]'
                            : 'text-[#F2C16B]'
                        }`}
                      >
                        {other.creditDisplay}
                      </span>
                    </div>
                    <h3 className="font-display-editorial mt-2 text-[22px] font-semibold text-[#F4F7FB] group-hover:text-[#A8F0D6] transition-colors">
                      {other.engineName}
                    </h3>
                  </div>
                </div>
                <span className="px-5 pb-5 pt-2 inline-flex items-center gap-1 text-xs font-medium text-[#A8B5CF] group-hover:text-[#8FEAFF]">
                  <span>Buka halaman engine</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </a>
            );
          })}
        </div>
      </section>
    </article>
  );
}
