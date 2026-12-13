import React, { useState } from 'react';
import type { SemanticTone } from '../../types/formula-ui.types';

interface InlineMetricTokenProps {
  value: string;
  preview: string;
  tone?: SemanticTone;
  onClick: () => void;
}

const TONE_CLASSES: Record<SemanticTone, string> = {
  healthy: 'text-[#A8F0D6] decoration-[#A8F0D6]/60 hover:decoration-[#A8F0D6]',
  mint: 'text-[#A8F0D6] decoration-[#A8F0D6]/60 hover:decoration-[#A8F0D6]',
  ai: 'text-[#8FEAFF] decoration-[#8FEAFF]/60 hover:decoration-[#8FEAFF]',
  cyan: 'text-[#8FEAFF] decoration-[#8FEAFF]/60 hover:decoration-[#8FEAFF]',
  growth: 'text-[#F2C16B] decoration-[#F2C16B]/60 hover:decoration-[#F2C16B]',
  gold: 'text-[#F2C16B] decoration-[#F2C16B]/60 hover:decoration-[#F2C16B]',
  alert: 'text-[#FF7A8A] decoration-[#FF7A8A]/65 hover:decoration-[#FF7A8A]',
  coral: 'text-[#FF7A8A] decoration-[#FF7A8A]/65 hover:decoration-[#FF7A8A]',
  neutral: 'text-[#F4F7FC] decoration-[#A5B4CF]/50 hover:decoration-[#F4F7FC]',
};

export const InlineMetricToken: React.FC<InlineMetricTokenProps> = ({
  value,
  preview,
  tone = 'healthy',
  onClick,
}) => {
  const [hovered, setHovered] = useState(false);

  return (
    <span className="relative inline-block">
      <button
        type="button"
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        className={`inline cursor-pointer font-medium tabular-nums underline decoration-dashed decoration-1 underline-offset-[6px] transition-colors focus:outline-none ${TONE_CLASSES[tone]}`}
      >
        {value}
      </button>

      {hovered && (
        <span
          role="tooltip"
          className="pointer-events-none absolute left-1/2 top-full z-40 mt-2 w-max max-w-[280px] -translate-x-1/2 rounded-lg border border-[#A8F0D6]/15 bg-[#16203A] px-3 py-1.5 text-left font-sans text-xs font-normal leading-snug text-[#D6E1F5] shadow-xl"
        >
          {preview}
        </span>
      )}
    </span>
  );
};
