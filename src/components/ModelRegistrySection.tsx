import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import {
  REGISTRY_MEDIA_MAP,
  STUDIO_MEDIA_ASSETS,
} from '../data/mediaAssets';
import {
  ModelRegistryFilter,
  REGISTRY_FILTER_TABS,
  RegistryModelItem,
} from '../data/phase2Registry';
import { filterRegistryModels } from '../utils/phase2Helpers';
import { buildToolHash } from '../utils/phase3Helpers';
import { SmartVisualMedia } from './SmartVisualMedia';

interface ModelRegistrySectionProps {
  onNavigateTool: (slug: string) => void;
}

function MiniVectorQrGraphic() {
  return (
    <svg
      viewBox="0 0 44 44"
      className="h-11 w-11 rounded-lg bg-[#F4F7FB] p-1.5 shadow-md"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="12" height="12" rx="1.5" fill="none" stroke="#10182D" strokeWidth="2.4" />
      <rect x="6" y="6" width="4" height="4" fill="#10182D" />
      <rect x="30" y="2" width="12" height="12" rx="1.5" fill="none" stroke="#10182D" strokeWidth="2.4" />
      <rect x="34" y="6" width="4" height="4" fill="#10182D" />
      <rect x="2" y="30" width="12" height="12" rx="1.5" fill="none" stroke="#10182D" strokeWidth="2.4" />
      <rect x="6" y="34" width="4" height="4" fill="#10182D" />
      <rect x="19" y="4" width="4" height="4" fill="#10182D" />
      <rect x="19" y="12" width="4" height="8" fill="#10182D" />
      <rect x="4" y="19" width="8" height="4" fill="#10182D" />
      <rect x="16" y="24" width="6" height="4" fill="#10182D" />
      <rect x="26" y="18" width="4" height="10" fill="#10182D" />
      <rect x="34" y="20" width="6" height="4" fill="#10182D" />
      <rect x="24" y="32" width="8" height="4" fill="#10182D" />
      <rect x="36" y="30" width="4" height="10" fill="#10182D" />
    </svg>
  );
}

function RegistryCardMedia({ model }: { model: RegistryModelItem }) {
  const mediaSpec = REGISTRY_MEDIA_MAP[model.id] ?? {
    assetId: 'skincare-amber-macro',
    motionMode: 'static-zoom' as const,
    overlayTag: model.speedTier,
  };
  const asset =
    STUDIO_MEDIA_ASSETS[mediaSpec.assetId] ??
    STUDIO_MEDIA_ASSETS['skincare-amber-macro'];

  // Special interactive/living visual #1: Auto-sweeping 4x Upscaler preview
  if (model.id === 'cil-upscale-4x') {
    return (
      <div
        data-testid={`registry-media-${model.id}`}
        className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#0E162A]"
      >
        <img
          src={asset.url}
          alt={asset.alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover contrast-[1.07] saturate-[1.06] transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div aria-hidden="true" className="cil-autosweep-clip absolute inset-0">
          <img
            src={asset.url}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover blur-[3px] saturate-[0.78] contrast-[0.9]"
          />
        </div>
        <div
          aria-hidden="true"
          className="cil-autosweep-line pointer-events-none absolute inset-y-0 z-10 w-[1.5px] bg-[#8FEAFF] shadow-[0_0_16px_rgba(143,234,255,0.85)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#091022]/85 via-transparent to-transparent"
        />
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between text-[11px] font-medium">
          <span className="rounded-md bg-[#10182D]/82 px-2 py-0.5 text-[#A8B5CF] backdrop-blur-md">
            1x Draft
          </span>
          <span className="rounded-md bg-[#10182D]/82 px-2 py-0.5 text-[#A8F0D6] backdrop-blur-md">
            4x Print · 4096px
          </span>
        </div>
      </div>
    );
  }

  // Special interactive/living visual #2: Deterministic Utilities (Hex Swatches + Vector QR)
  if (model.id === 'cil-deterministic-suite') {
    const hexSwatches = ['#10182D', '#A8F0D6', '#8FEAFF', '#F2C16B', '#FF7A8A'];
    return (
      <div
        data-testid={`registry-media-${model.id}`}
        className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#0E162A]"
      >
        <SmartVisualMedia
          assetId={mediaSpec.assetId}
          motionMode="static-zoom"
          aspectClassName="aspect-[16/10]"
        />
        {/* Live Extracted Hex Color Swatches + Mini Vector QR */}
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex items-end justify-between gap-2">
          <div className="flex flex-col gap-1.5 rounded-xl border border-[rgba(168,240,214,0.20)] bg-[#10182D]/85 p-2 backdrop-blur-md">
            <span className="text-[10px] font-medium text-[#A8F0D6]">
              Palet Merek Terdeteksi
            </span>
            <div className="flex items-center gap-1.5">
              {hexSwatches.map((hex, index) => (
                <span
                  key={hex}
                  title={hex}
                  style={{
                    backgroundColor: hex,
                    animationDelay: `${index * 180}ms`,
                  }}
                  className="h-4 w-4 rounded-full border border-white/25 animate-pulse"
                />
              ))}
            </div>
          </div>
          <MiniVectorQrGraphic />
        </div>
      </div>
    );
  }

  // Image Generation & Video Synthesis cards (static-zoom or 5s ken-burns-video loop)
  return (
    <div data-testid={`registry-media-${model.id}`} className="relative">
      <SmartVisualMedia
        assetId={mediaSpec.assetId}
        motionMode={mediaSpec.motionMode}
        aspectClassName="aspect-[16/10]"
        className="rounded-2xl"
        motionBadgeLabel={mediaSpec.overlayTag}
      />
      {mediaSpec.motionMode !== 'ken-burns-video' && (
        <span className="pointer-events-none absolute bottom-3 left-3 z-20 rounded-md bg-[#10182D]/80 px-2.5 py-1 text-[11px] font-medium text-[#A8B5CF] backdrop-blur-md">
          {mediaSpec.overlayTag}
        </span>
      )}
    </div>
  );
}

export function ModelRegistrySection({
  onNavigateTool,
}: ModelRegistrySectionProps) {
  const [activeFilter, setActiveFilter] = useState<ModelRegistryFilter>('all');
  const filteredModels = filterRegistryModels(activeFilter);

  return (
    <section
      id="model-registry"
      aria-labelledby="model-registry-heading"
      className="relative mx-auto w-full max-w-[1160px] scroll-mt-20 border-t border-[rgba(168,240,214,0.12)] px-5 py-20 sm:px-8 sm:py-28"
    >
      {/* Editorial Section Header + Filter Bar */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[520px]">
          <p className="text-xs font-medium tracking-[0.06em] text-[#A8F0D6]">
            Model Registry · Katalog Multi-Engine
          </p>
          <h2
            id="model-registry-heading"
            className="font-display-editorial mt-3 text-[2rem] font-medium leading-[1.1] text-[#F4F7FB] sm:text-[3rem] [text-wrap:balance]"
          >
            Semua Engine Komersial,{' '}
            <span className="italic text-[#8FEAFF]">Satu Meteran Kredit.</span>
          </h2>
          <p className="mt-4 text-[15px] leading-[1.68] text-[#A8B5CF] sm:text-base">
            Beralih mulus antara generasi gambar, sintesis video sinematik, dan
            utilitas studio 0 kredit dengan pratinjau visual langsung.
          </p>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter kategori engine AI"
          className="flex flex-wrap lg:flex-nowrap items-center gap-1 rounded-xl bg-[#15203B]/65 p-1 border border-[rgba(168,240,214,0.12)] w-full sm:w-fit shrink-0"
        >
          {REGISTRY_FILTER_TABS.map((tab) => {
            const isSelected = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveFilter(tab.id)}
                className={`relative min-h-[38px] flex-1 sm:flex-none rounded-lg px-3.5 py-1.5 text-xs sm:text-[13px] font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                  isSelected
                    ? 'text-[#10182D]'
                    : 'text-[#A8B5CF] hover:text-[#F4F7FB]'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="cil-registry-filter-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-lg bg-[#A8F0D6]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Media-First Living Visual Cards Grid */}
      <motion.div
        layout
        data-testid="model-registry-grid"
        className="mt-10 grid grid-cols-1 gap-x-6 gap-y-10 md:grid-cols-2 lg:grid-cols-3 sm:mt-12"
      >
        <AnimatePresence mode="popLayout">
          {filteredModels.map((model) => (
            <motion.article
              key={model.id}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="group flex flex-col justify-between"
            >
              <div>
                {/* Clean 16:10 Rounded Visual Canvas on Top */}
                <a
                  href={buildToolHash(model.id)}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateTool(model.id);
                  }}
                  aria-label={`Buka pratinjau ${model.name}`}
                  className="block rounded-2xl focus-visible:outline-offset-4"
                >
                  <RegistryCardMedia model={model} />
                </a>

                {/* Quiet Unboxed Editorial Metadata Underneath */}
                <div className="mt-4 flex items-center gap-2 text-[11.5px] font-medium text-[#8B9BB8]">
                  <span>{model.providerGateway}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      model.category === 'utility'
                        ? 'text-[#A8F0D6]'
                        : model.category === 'video'
                          ? 'text-[#8FEAFF]'
                          : 'text-[#A8B5CF]'
                    }
                  >
                    {model.speedTier}
                  </span>
                </div>

                {/* Model Name & Crisp Description */}
                <h3 className="font-display-editorial mt-1.5 text-[25px] font-semibold leading-tight text-[#F4F7FB]">
                  {model.name}
                </h3>
                <p className="mt-2 text-sm leading-[1.64] text-[#A8B5CF]">
                  {model.description}
                </p>
              </div>

              {/* Subtle Hairline Footer: Luminous Gold Credit + Detail & Studio Link */}
              <div className="mt-5 flex items-center justify-between gap-3 border-t border-[rgba(168,240,214,0.12)] pt-3.5">
                <span
                  data-testid={`registry-credit-${model.id}`}
                  className={`tabular-nums text-[15px] font-semibold ${
                    model.creditCost === 0
                      ? 'text-[#A8F0D6]'
                      : 'text-[#F2C16B]'
                  }`}
                >
                  {model.creditLabel}
                </span>

                <a
                  href={buildToolHash(model.id)}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateTool(model.id);
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2 py-1.5 text-xs sm:text-[13px] font-semibold text-[#A8F0D6] hover:text-[#8FEAFF] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Detail &amp; Studio</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </motion.article>
          ))}
        </AnimatePresence>
      </motion.div>

      {/* Legal Non-Affiliation Disclaimer Notice */}
      <div className="mt-14 border-t border-[rgba(168,240,214,0.10)] pt-6">
        <p className="max-w-[900px] text-xs leading-[1.7] text-[#8B9BB8]">
          Pemberitahuan Non-Afiliasi: Seluruh nama model, merek dagang, dan
          identitas pihak ketiga yang tercantum merupakan hak milik masing-masing
          pemegangnya. Creative Imaging Labs™ beroperasi secara independen
          sebagai studio orkestrasi kreatif yang terhubung melalui gateway API
          komersial resmi tanpa afiliasi atau dukungan langsung dari penyedia
          model terkait.
        </p>
      </div>
    </section>
  );
}
