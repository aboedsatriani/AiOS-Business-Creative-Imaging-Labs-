import React from 'react';
import { ArrowRight, Clock3 } from 'lucide-react';
import type { PulseSignal, SemanticTone } from '../../types/formula-ui.types';

interface EphemeralSignalRowProps {
  signal: PulseSignal;
  onExecute: (signal: PulseSignal) => void;
  onSnooze: (signalId: string) => void;
}

const ACCENT_TEXT: Record<SemanticTone, string> = {
  healthy: 'text-[#A8F0D6]',
  mint: 'text-[#A8F0D6]',
  ai: 'text-[#8FEAFF]',
  cyan: 'text-[#8FEAFF]',
  growth: 'text-[#F2C16B]',
  gold: 'text-[#F2C16B]',
  alert: 'text-[#FF7A8A]',
  coral: 'text-[#FF7A8A]',
  neutral: 'text-[#A5B4CF]',
};

const TONE_LABEL: Record<SemanticTone, string> = {
  healthy: 'Sehat',
  mint: 'Sehat',
  ai: 'Asisten AI',
  cyan: 'Asisten AI',
  growth: 'Peluang',
  gold: 'Peluang',
  alert: 'Perlu Perhatian',
  coral: 'Perlu Perhatian',
  neutral: 'Info',
};

export const EphemeralSignalRow: React.FC<EphemeralSignalRowProps> = ({
  signal,
  onExecute,
  onSnooze,
}) => {
  return (
    <div className="group flex flex-col gap-3 border-b border-[#A8F0D6]/10 py-5 transition-colors hover:border-[#A8F0D6]/20 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-x-2 text-xs tracking-wide">
          <span className={`font-medium uppercase ${ACCENT_TEXT[signal.tone]}`}>
            {TONE_LABEL[signal.tone]}
          </span>
          <span className="text-[#6F82A6]">·</span>
          <span className="font-medium text-[#F4F7FC]">{signal.title}</span>
        </div>
        <p className="text-sm leading-relaxed text-[#A5B4CF]">
          {signal.causeEffect}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <button
          type="button"
          onClick={() => onSnooze(signal.id)}
          title="Tunda sinyal ini selama 24 jam"
          className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs text-[#6F82A6] transition-colors hover:text-[#D6E1F5]"
        >
          <Clock3 className="h-3.5 w-3.5" />
          <span>Tunda 24 jam</span>
        </button>

        <button
          type="button"
          onClick={() => onExecute(signal)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#A8F0D6] px-4 py-2 text-xs font-semibold text-[#10182D] transition-colors hover:bg-[#8FEAFF]"
        >
          <span>{signal.actionLabel}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
