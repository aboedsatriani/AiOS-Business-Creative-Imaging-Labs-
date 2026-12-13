'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Package, X } from 'lucide-react';
import type { SemanticTone } from '../../types/formula-ui.types';
import type { ContextualDrawerPayload } from '../../types/pulse.types';
import { AppLink } from '../ui/AppLink';

interface ContextualSlideDrawerProps {
  drawer: ContextualDrawerPayload | null;
  workspaceMeta?: string;
  onClose: () => void;
  onEscalateFormula?: (formulaId: string) => void;
}

const EASE_CALM = [0.22, 1, 0.36, 1] as const;

const TONE_TEXT: Record<SemanticTone, string> = {
  mint: 'text-[#A8F0D6]',
  healthy: 'text-[#A8F0D6]',
  cyan: 'text-[#8FEAFF]',
  ai: 'text-[#8FEAFF]',
  gold: 'text-[#F2C16B]',
  growth: 'text-[#F2C16B]',
  coral: 'text-[#FF7A8A]',
  alert: 'text-[#FF7A8A]',
  neutral: 'text-slate-100',
};

function DrawerRowThumbnail({
  src,
  alt,
  label,
}: {
  src: string;
  alt: string;
  label: string;
}) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        aria-label={label}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-gradient-to-br from-[#1B294A] to-[#10182D] text-[#A8F0D6]"
      >
        <Package className="h-4 w-4" />
      </div>
    );
  }

  return (
    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-white/15 bg-[#10182D]">
      <img
        src={src}
        alt={alt}
        width={44}
        height={44}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className="h-full w-full object-cover"
      />
    </div>
  );
}

export function ContextualSlideDrawer({
  drawer,
  workspaceMeta,
  onClose,
  onEscalateFormula,
}: ContextualSlideDrawerProps) {
  useEffect(() => {
    if (!drawer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawer, onClose]);

  const handleEscalateClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    formulaId: string,
  ) => {
    event.preventDefault();
    onClose();
    if (onEscalateFormula) {
      onEscalateFormula(formulaId);
      return;
    }
    if (typeof window !== 'undefined') {
      window.location.hash = `#/mission/${encodeURIComponent(formulaId)}`;
    }
  };

  return (
    <AnimatePresence>
      {drawer && (
        <>
          {/* Scrim tipis tanpa menggelapkan kanvas narasi secara pekat */}
          <motion.div
            key="drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-[#0A0F1E]/35 backdrop-blur-[2px]"
          />

          <motion.aside
            key="drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-label={drawer.title}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.36, ease: EASE_CALM }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[440px] flex-col bg-[#16203A]/95 backdrop-blur-xl border-l border-white/10 shadow-2xl"
          >
            {/* Header Drawer */}
            <div className="flex items-start justify-between px-7 pt-8 pb-6 border-b border-white/10">
              <div className="space-y-1.5 pr-4">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#8FEAFF]">
                  {drawer.eyebrow}
                </p>
                <h2 className="font-serif text-3xl font-normal text-white leading-tight">
                  {drawer.title}
                </h2>
                {workspaceMeta && (
                  <p className="text-xs text-slate-400 pt-0.5">{workspaceMeta}</p>
                )}
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup panel rincian"
                className="rounded-full p-2 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Konten Rincian */}
            <div className="flex-1 overflow-y-auto px-7 py-6 space-y-8">
              <p className="text-sm text-slate-300 leading-relaxed">
                {drawer.summary}
              </p>

              {drawer.highlightMetric && (
                <div className="pb-6 border-b border-white/10">
                  <p className="text-xs uppercase tracking-[0.14em] text-slate-400">
                    {drawer.highlightMetric.label}
                  </p>
                  <p
                    className={`font-serif text-4xl mt-1 tabular-nums ${
                      TONE_TEXT[drawer.highlightMetric.tone]
                    }`}
                  >
                    {drawer.highlightMetric.value}
                  </p>
                </div>
              )}

              <ul className="divide-y divide-white/10">
                {drawer.rows.map((row) => (
                  <li
                    key={row.id}
                    className="py-4 flex items-center justify-between gap-3.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {row.thumbnailUrl && (
                        <DrawerRowThumbnail
                          src={row.thumbnailUrl}
                          alt={row.thumbnailAlt ?? row.primary}
                          label={row.primary}
                        />
                      )}
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-sm font-medium text-white truncate">
                          {row.primary}
                        </p>
                        <p className="text-xs text-slate-400 leading-snug">
                          {row.secondary}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-sm font-semibold tabular-nums shrink-0 ${
                        TONE_TEXT[row.tone ?? 'neutral']
                      }`}
                    >
                      {row.metric}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Eskalasi ke Lapisan 2: Unified Mission Canvas */}
            {drawer.escalateFormula && (
              <div className="px-7 py-6 border-t border-white/10 space-y-2.5 bg-[#10182D]/60">
                <p className="text-xs text-slate-400 leading-relaxed">
                  {drawer.escalateFormula.helperText}
                </p>
                <AppLink
                  href={`/mission/${encodeURIComponent(drawer.escalateFormula.formulaId)}`}
                  onClick={(e) =>
                    handleEscalateClick(e, drawer.escalateFormula!.formulaId)
                  }
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#A8F0D6] px-6 py-3 text-sm font-semibold text-[#10182D] hover:bg-[#8FEAFF] transition-colors"
                >
                  {drawer.escalateFormula.buttonLabel}
                  <ArrowUpRight className="h-4 w-4" />
                </AppLink>
                {drawer.secondaryFormula && (
                  <AppLink
                    href={`/mission/${encodeURIComponent(drawer.secondaryFormula.formulaId)}`}
                    onClick={(e) =>
                      handleEscalateClick(e, drawer.secondaryFormula!.formulaId)
                    }
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-[#8FEAFF]/30 px-6 py-2.5 text-xs font-medium text-[#8FEAFF] hover:border-[#A8F0D6] hover:text-[#A8F0D6] transition-colors"
                  >
                    {drawer.secondaryFormula.buttonLabel}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </AppLink>
                )}
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
