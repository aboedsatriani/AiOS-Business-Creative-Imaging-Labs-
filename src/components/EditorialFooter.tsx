import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, ShieldCheck, X } from 'lucide-react';
import {
  LEGAL_DOCS,
  LegalDocId,
  SEO_TOOL_PAGES,
} from '../data/phase3Data';
import { buildToolHash, getLegalDocument } from '../utils/phase3Helpers';

interface EditorialFooterProps {
  onNavigateHomeSection: (sectionId: string) => void;
  onNavigateTool: (slug: string) => void;
}

const LEGAL_BUTTONS: readonly { id: LegalDocId; label: string }[] = [
  { id: 'privacy-uupdp', label: 'Kebijakan Privasi & UU PDP' },
  { id: 'terms', label: 'Ketentuan Layanan' },
  { id: 'refund-credits', label: 'Aturan Dual-Bucket & Refund' },
  { id: 'trademark-notice', label: 'Pemberitahuan Merek Pihak Ketiga' },
] as const;

const STUDIO_ANCHOR_LINKS = [
  { id: 'top', label: 'Action Console & Hero' },
  { id: 'visual-proof', label: 'Bukti Visual 4x Upscaler' },
  { id: 'model-registry', label: 'Model Registry' },
  { id: 'pricing', label: 'Dual-Bucket Pricing' },
  { id: 'faq', label: 'FAQ & Kepatuhan' },
] as const;

export function EditorialFooter({
  onNavigateHomeSection,
  onNavigateTool,
}: EditorialFooterProps) {
  const [activeLegalDocId, setActiveLegalDocId] = useState<LegalDocId | null>(
    null,
  );

  const activeDoc = activeLegalDocId
    ? getLegalDocument(activeLegalDocId)
    : null;

  useEffect(() => {
    if (!activeLegalDocId) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveLegalDocId(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [activeLegalDocId]);

  return (
    <footer className="relative w-full border-t border-[rgba(168,240,214,0.12)] bg-[#10182D]">
      <div className="mx-auto max-w-[1160px] px-5 py-16 sm:px-8 sm:py-24">
        {/* 4-Column Desktop Editorial Layout */}
        <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8">
          {/* Col 1: Brand Positioning & UU PDP No. 27/2022 Commitment */}
          <div className="lg:col-span-4">
            <a
              href="#/"
              onClick={(e) => {
                e.preventDefault();
                onNavigateHomeSection('top');
              }}
              className="inline-flex flex-col focus-visible:rounded-md"
            >
              <span className="font-display-editorial text-[24px] font-semibold leading-none text-[#F4F7FB] tracking-[-0.02em]">
                Creative Imaging Labs™
              </span>
              <span className="mt-1 text-[11px] font-medium tracking-[0.06em] text-[#A8B5CF]">
                AI Production Studio · creativeimaginglabs.com
              </span>
            </a>

            <p className="mt-4 max-w-[330px] text-xs sm:text-[13px] leading-[1.7] text-[#A8B5CF]">
              Studio orkestrasi kreatif multi-model untuk produksi visual
              komersial, sintesis video sinematik, dan peningkatan resolusi 4x
              dengan transparansi kredit Dual-Bucket.
            </p>

            {/* UU PDP No. 27/2022 Commitment Strip */}
            <div className="mt-6 border-t border-[rgba(168,240,214,0.10)] pt-4">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#A8F0D6]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Komitmen Privasi UU PDP No. 27/2022</span>
              </div>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#8B9BB8]">
                Data Isolation · Zero Model Training · 1-Click Data Erasure ·
                DPO:{' '}
                <a
                  href="mailto:privacy@creativeimaginglabs.com"
                  className="text-[#A8B5CF] underline decoration-[rgba(168,240,214,0.28)] underline-offset-2 hover:text-[#F4F7FB]"
                >
                  privacy@creativeimaginglabs.com
                </a>
              </p>
            </div>
          </div>

          {/* Col 2: Programmatic Engine Pages (All 7 #/tools/[slug]) */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-semibold tracking-[0.05em] text-[#F4F7FB]">
              Programmatic Engine Pages
            </h3>
            <ul className="mt-4 space-y-2.5">
              {SEO_TOOL_PAGES.map((tool) => (
                <li key={tool.slug}>
                  <a
                    href={buildToolHash(tool.slug)}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateTool(tool.slug);
                    }}
                    className="group flex items-center justify-between gap-2 text-xs sm:text-[13px] text-[#A8B5CF] hover:text-[#F4F7FB] transition-colors"
                  >
                    <span className="truncate group-hover:text-[#A8F0D6] transition-colors">
                      {tool.engineName}
                    </span>
                    <span
                      className={`tabular-nums shrink-0 text-[11.5px] font-medium ${
                        tool.creditCost === 0
                          ? 'text-[#A8F0D6]'
                          : 'text-[#F2C16B]'
                      }`}
                    >
                      {tool.creditCost === 0
                        ? '0 cr'
                        : `${tool.creditCost} cr`}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 3: Platform & Studio */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold tracking-[0.05em] text-[#F4F7FB]">
              Platform &amp; Studio
            </h3>
            <ul className="mt-4 space-y-2.5">
              {STUDIO_ANCHOR_LINKS.map((link) => (
                <li key={link.id}>
                  <a
                    href={`#${link.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateHomeSection(link.id);
                    }}
                    className="inline-flex items-center text-xs sm:text-[13px] text-[#A8B5CF] hover:text-[#A8F0D6] transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 4: Legal & Transparansi (Opens Interactive Modal) */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-semibold tracking-[0.05em] text-[#F4F7FB]">
              Legal &amp; Transparansi
            </h3>
            <ul className="mt-4 space-y-2.5">
              {LEGAL_BUTTONS.map((btn) => (
                <li key={btn.id}>
                  <button
                    type="button"
                    onClick={() => setActiveLegalDocId(btn.id)}
                    className="group inline-flex items-center gap-1.5 text-left text-xs sm:text-[13px] text-[#A8B5CF] hover:text-[#A8F0D6] transition-colors cursor-pointer"
                  >
                    <span>{btn.label}</span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 opacity-60 group-hover:opacity-100 transition-opacity"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Hairline Bar: Copyright + Non-Affiliation Disclaimer */}
        <div className="mt-14 border-t border-[rgba(168,240,214,0.12)] pt-7 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between text-[11.5px] leading-relaxed text-[#8B9BB8]">
          <p className="text-[#A8B5CF] shrink-0">
            © 2026 Creative Imaging Labs™ (creativeimaginglabs.com). Seluruh hak cipta dilindungi.
          </p>
          <p className="max-w-[720px]">
            Seluruh merek dagang pihak ketiga (Google, Gemini, Veo, OpenAI,
            FLUX, Kling, Fal.ai) merupakan hak milik masing-masing pemegangnya.
            CIL beroperasi secara independen melalui gateway API komersial resmi
            tanpa afiliasi langsung.
          </p>
        </div>
      </div>

      {/* Interactive Legal & UU PDP Reader Modal */}
      <AnimatePresence>
        {activeDoc && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="legal-modal-title"
            data-testid="legal-reader-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setActiveLegalDocId(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#060A15]/78 p-4 backdrop-blur-sm sm:p-6"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.985 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative flex max-h-[86vh] w-full max-w-[720px] flex-col overflow-hidden rounded-2xl border border-[rgba(168,240,214,0.22)] bg-[#15203B] shadow-[0_32px_96px_-24px_rgba(3,7,18,0.92)]"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-4 border-b border-[rgba(168,240,214,0.12)] px-5 py-4 sm:px-7 sm:py-5">
                <div>
                  <span className="text-[11px] font-medium tracking-[0.05em] text-[#A8F0D6]">
                    {activeDoc.updatedLabel}
                  </span>
                  <h2
                    id="legal-modal-title"
                    className="font-display-editorial mt-1 text-[24px] sm:text-[28px] font-semibold leading-tight text-[#F4F7FB]"
                  >
                    {activeDoc.title}
                  </h2>
                  <p className="mt-1 text-xs sm:text-[13px] text-[#A8B5CF]">
                    {activeDoc.subtitle}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveLegalDocId(null)}
                  aria-label="Tutup dokumen legal"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[rgba(168,240,214,0.14)] bg-[#10182D]/65 text-[#A8B5CF] hover:text-[#F4F7FB] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Document Switcher Strip */}
              <div className="flex flex-wrap gap-1.5 border-b border-[rgba(168,240,214,0.10)] bg-[#10182D]/45 px-5 py-2.5 sm:px-7">
                {LEGAL_DOCS.map((doc) => {
                  const isActive = doc.id === activeDoc.id;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => setActiveLegalDocId(doc.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11.5px] font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#A8F0D6] text-[#10182D] font-semibold'
                          : 'text-[#A8B5CF] hover:text-[#F4F7FB]'
                      }`}
                    >
                      {doc.id === 'privacy-uupdp'
                        ? 'Privasi & UU PDP'
                        : doc.id === 'terms'
                          ? 'Ketentuan'
                          : doc.id === 'refund-credits'
                            ? 'Dual-Bucket & Refund'
                            : 'Merek Pihak Ketiga'}
                    </button>
                  );
                })}
              </div>

              {/* Scrollable Legal Prose */}
              <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5 sm:px-7 sm:py-6">
                {activeDoc.sections.map((section) => (
                  <section key={section.heading}>
                    <h3 className="text-sm font-semibold text-[#F4F7FB]">
                      {section.heading}
                    </h3>
                    <p className="mt-1.5 text-xs sm:text-[13.5px] leading-[1.75] text-[#A8B5CF]">
                      {section.body}
                    </p>
                  </section>
                ))}
              </div>

              {/* Modal Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(168,240,214,0.12)] bg-[#10182D]/55 px-5 py-3.5 sm:px-7">
                <span className="text-[11.5px] text-[#8B9BB8]">
                  Pertanyaan kepatuhan data: privacy@creativeimaginglabs.com
                </span>
                <button
                  type="button"
                  onClick={() => setActiveLegalDocId(null)}
                  className="rounded-full bg-[#A8F0D6] hover:bg-[#8FEAFF] px-4 py-1.5 text-xs font-semibold text-[#10182D] transition-colors cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </footer>
  );
}
