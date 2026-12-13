'use client';

import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Clock, Eye } from 'lucide-react';
import type { SemanticTone } from '../../types/formula-ui.types';
import type {
  ContextualDrawerPayload,
  EphemeralSignalItem,
} from '../../types/pulse.types';
import { AppLink } from '../ui/AppLink';

interface EphemeralSignalRowProps {
  signal: EphemeralSignalItem;
  onSnooze: (signalId: string) => void;
  onInspectDrawer?: (drawer: ContextualDrawerPayload) => void;
  onExecute?: (signal: EphemeralSignalItem) => void;
}

const EASE_CALM = [0.22, 1, 0.36, 1] as const;

const TONE_DOT: Record<SemanticTone, string> = {
  mint: 'bg-[#A8F0D6]',
  healthy: 'bg-[#A8F0D6]',
  cyan: 'bg-[#8FEAFF]',
  ai: 'bg-[#8FEAFF]',
  gold: 'bg-[#F2C16B]',
  growth: 'bg-[#F2C16B]',
  coral: 'bg-[#FF7A8A]',
  alert: 'bg-[#FF7A8A]',
  neutral: 'bg-slate-400',
};

const TONE_CTA: Record<SemanticTone, string> = {
  mint: 'border-[#A8F0D6]/40 text-[#A8F0D6] hover:bg-[#A8F0D6]/10',
  healthy: 'border-[#A8F0D6]/40 text-[#A8F0D6] hover:bg-[#A8F0D6]/10',
  cyan: 'border-[#8FEAFF]/40 text-[#8FEAFF] hover:bg-[#8FEAFF]/10',
  ai: 'border-[#8FEAFF]/40 text-[#8FEAFF] hover:bg-[#8FEAFF]/10',
  gold: 'border-[#F2C16B]/45 text-[#F2C16B] hover:bg-[#F2C16B]/10',
  growth: 'border-[#F2C16B]/45 text-[#F2C16B] hover:bg-[#F2C16B]/10',
  coral: 'border-[#FF7A8A]/50 text-[#FF7A8A] hover:bg-[#FF7A8A]/10',
  alert: 'border-[#FF7A8A]/50 text-[#FF7A8A] hover:bg-[#FF7A8A]/10',
  neutral: 'border-white/20 text-white hover:bg-white/10',
};

export function EphemeralSignalRow({
  signal,
  onSnooze,
  onInspectDrawer,
  onExecute,
}: EphemeralSignalRowProps) {
  const missionHref = `/mission/${encodeURIComponent(signal.formulaId)}`;

  const handleEscalateClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    if (onExecute) {
      onExecute(signal);
      return;
    }
    if (typeof window !== 'undefined') {
      window.location.hash = `#${missionHref}`;
    }
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, marginTop: 0, marginBottom: 0 }}
      transition={{ duration: 0.35, ease: EASE_CALM }}
      className="group overflow-hidden py-6 border-b border-white/10 first:border-t"
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div className="space-y-2 max-w-[540px]">
          <div className="flex items-center gap-2.5 text-[11px] uppercase tracking-[0.16em] text-slate-400">
            <span className={`h-2 w-2 rounded-full ${TONE_DOT[signal.tone]}`} />
            <span>{signal.pillarTag}</span>
          </div>

          <h3 className="font-serif text-2xl font-normal text-white leading-snug">
            {signal.headline}
          </h3>

          <p className="text-sm text-slate-400 leading-relaxed">
            {signal.causeEffect}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <AppLink
            href={missionHref}
            onClick={handleEscalateClick}
            className={`inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-medium transition-colors ${TONE_CTA[signal.tone]}`}
          >
            {signal.actionLabel}
            <ArrowRight className="h-4 w-4" />
          </AppLink>

          {signal.detailDrawer && onInspectDrawer && (
            <button
              type="button"
              onClick={() => onInspectDrawer(signal.detailDrawer!)}
              aria-label="Lihat rincian sinyal"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-slate-400 hover:text-[#8FEAFF] transition-colors"
            >
              <Eye className="h-3.5 w-3.5" />
              Rincian
            </button>
          )}

          <button
            type="button"
            onClick={() => onSnooze(signal.id)}
            title="Tunda 24 jam"
            className="inline-flex items-center gap-1 px-2.5 py-2 text-xs text-slate-500 hover:text-slate-200 transition-colors"
          >
            <Clock className="h-3.5 w-3.5" />
            Tunda
          </button>
        </div>
      </div>
    </motion.article>
  );
}
