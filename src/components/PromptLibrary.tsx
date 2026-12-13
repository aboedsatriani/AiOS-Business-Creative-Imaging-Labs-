import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, BookOpen, X } from 'lucide-react';
import {
  getPromptTemplatesForMode,
  PromptTemplate,
} from '../data/promptTemplates';
import { STUDIO_MODES, StudioMode } from '../data/studioRegistry';
import { estimateCreditCost, getDefaultModelForMode, getModeMeta } from '../utils/studioOrchestrator';
import { SmartVisualMedia } from './SmartVisualMedia';

interface PromptLibraryProps {
  isOpen: boolean;
  activeMode: StudioMode;
  onClose: () => void;
  onSelectTemplate: (template: PromptTemplate) => void;
}

export function PromptLibrary({
  isOpen,
  activeMode,
  onClose,
  onSelectTemplate,
}: PromptLibraryProps) {
  const [browsingMode, setBrowsingMode] = useState<StudioMode>(activeMode);

  // Sync drawer filter tab to the active Hero studio mode whenever opened
  useEffect(() => {
    if (isOpen) {
      setBrowsingMode(activeMode);
    }
  }, [isOpen, activeMode]);

  // Escape key dismissal and background scroll lock while open
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const templates = getPromptTemplatesForMode(browsingMode);
  const browsingMeta = getModeMeta(browsingMode);
  const defaultModel = getDefaultModelForMode(browsingMode);
  const modeCreditEstimate = estimateCreditCost(browsingMode, defaultModel.id);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="prompt-library-dialog"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="prompt-library-title"
          data-testid="prompt-library-drawer"
        >
          {/* Dimmed Scrim Backdrop */}
          <div
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-[#080D1A]/75 backdrop-blur-sm"
          />

          {/* Right Slide-Over Drawer Panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex h-full w-full max-w-[490px] flex-col border-l border-[rgba(168,240,214,0.14)] bg-[#10182D] shadow-[0_0_64px_rgba(4,9,20,0.75)]"
          >
            {/* Sticky Drawer Header */}
            <div className="shrink-0 border-b border-[rgba(168,240,214,0.12)] px-5 pt-5 pb-4 sm:px-6 sm:pt-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#A8F0D6]">
                    <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Pustaka Template Studio</span>
                  </div>
                  <h2
                    id="prompt-library-title"
                    className="font-display-editorial mt-1.5 text-[28px] leading-[1.1] font-semibold text-[#F4F7FB]"
                  >
                    Prompt Library
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#A8B5CF]">
                    Pilih template siap pakai untuk langsung mengisi prompt dan rasio rekomendasi.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup Prompt Library"
                  data-testid="prompt-library-close"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[rgba(168,240,214,0.14)] bg-[#15203B]/70 text-[#A8B5CF] transition-colors duration-150 hover:border-[rgba(168,240,214,0.34)] hover:text-[#F4F7FB] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Mode Filter Tabs */}
              <div
                role="tablist"
                aria-label="Filter template berdasarkan mode studio"
                className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-[rgba(168,240,214,0.10)] bg-[#15203B]/75 p-1 sm:grid-cols-4"
              >
                {STUDIO_MODES.map((mode) => {
                  const isSelected = browsingMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      data-testid={`prompt-library-tab-${mode.id}`}
                      onClick={() => setBrowsingMode(mode.id)}
                      className={`min-h-[38px] rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                        isSelected
                          ? 'bg-[#A8F0D6] text-[#10182D] font-semibold'
                          : 'text-[#A8B5CF] hover:bg-[#1B294A]/70 hover:text-[#F4F7FB]'
                      }`}
                    >
                      {mode.shortLabel}
                    </button>
                  );
                })}
              </div>

              {/* Unboxed Mode Context & Credit Summary */}
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-[#A8B5CF]">
                  <span className="font-medium text-[#F4F7FB]">
                    {browsingMeta.tabLabel}
                  </span>
                  <span aria-hidden="true" className="text-[#6F7F9E]">
                    ·
                  </span>
                  <span className="tabular-nums">{templates.length} template</span>
                </div>
                <span className="tabular-nums font-medium text-[#F2C16B]">
                  {modeCreditEstimate.creditEstimateText}
                </span>
              </div>
            </div>

            {/* Scrollable Template Catalog */}
            <div
              role="tabpanel"
              aria-label={`Daftar template ${browsingMeta.tabLabel}`}
              className="flex-1 overflow-y-auto px-5 py-2 sm:px-6"
            >
              <div className="divide-y divide-[rgba(168,240,214,0.12)]">
                {templates.map((template) => {
                  const ratioLabel = browsingMeta.showAspectRatio
                    ? `Rasio ${template.recommendedRatio}`
                    : 'Rasio asli dipertahankan';

                  return (
                    <button
                      key={template.id}
                      type="button"
                      data-testid={`prompt-template-${template.id}`}
                      onClick={() => onSelectTemplate(template)}
                      className="group flex w-full items-start gap-3.5 py-4 text-left transition-colors duration-150 hover:bg-[#15203B]/45 focus-visible:bg-[#15203B]/60 -mx-2 px-2 rounded-xl cursor-pointer"
                    >
                      {/* Compact Studio Visual Preview */}
                      <div className="w-[76px] shrink-0 overflow-hidden rounded-lg border border-[rgba(168,240,214,0.14)] sm:w-[88px]">
                        <SmartVisualMedia
                          assetId={template.previewAssetId}
                          motionMode="static-zoom"
                          aspectClassName="aspect-[4/5]"
                          disableInteractiveHover
                          priority
                        />
                      </div>

                      {/* Template Copy & Clean Unboxed Metadata */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-[14.5px] font-semibold leading-snug text-[#F4F7FB] transition-colors group-hover:text-[#A8F0D6]">
                            {template.title}
                          </h3>
                          <ArrowUpRight
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#6F7F9E] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#8FEAFF]"
                            aria-hidden="true"
                          />
                        </div>

                        <p className="mt-0.5 text-xs text-[#A8B5CF]">
                          {template.subtitle}
                        </p>

                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#8B9BB8]">
                          {template.promptText}
                        </p>

                        <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-[#6F7F9E]">
                          <span className="tabular-nums font-medium text-[#A8B5CF]">
                            {ratioLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{template.focusTag}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quiet Drawer Footer */}
            <div className="shrink-0 border-t border-[rgba(168,240,214,0.12)] bg-[#0C1324]/75 px-5 py-3.5 sm:px-6">
              <p className="text-[11.5px] leading-relaxed text-[#8B9BB8]">
                Memilih template akan mengisi prompt, menyelaraskan mode serta rasio aspek, dan tetap dapat Anda sunting sebelum sintesis.
              </p>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
