'use client';

import React, { useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { SemanticTone } from '../../types/formula-ui.types';
import type { InlineMetricData } from '../../types/pulse.types';

interface InlineMetricTokenProps {
  metric: InlineMetricData;
  isActive?: boolean;
  onInspect: (metric: InlineMetricData) => void;
}

const TONE_STYLES: Record<SemanticTone, string> = {
  healthy: 'text-[#A8F0D6] decoration-[#A8F0D6]/50 hover:bg-[#A8F0D6]/10',
  mint: 'text-[#A8F0D6] decoration-[#A8F0D6]/50 hover:bg-[#A8F0D6]/10',
  ai: 'text-[#8FEAFF] decoration-[#8FEAFF]/50 hover:bg-[#8FEAFF]/10',
  cyan: 'text-[#8FEAFF] decoration-[#8FEAFF]/50 hover:bg-[#8FEAFF]/10',
  growth: 'text-[#F2C16B] decoration-[#F2C16B]/50 hover:bg-[#F2C16B]/10',
  gold: 'text-[#F2C16B] decoration-[#F2C16B]/50 hover:bg-[#F2C16B]/10',
  alert: 'text-[#FF7A8A] decoration-[#FF7A8A]/50 hover:bg-[#FF7A8A]/10',
  coral: 'text-[#FF7A8A] decoration-[#FF7A8A]/50 hover:bg-[#FF7A8A]/10',
  neutral: 'text-[#F4F7FC] decoration-white/35 hover:bg-white/5',
};

export function InlineMetricToken({
  metric,
  isActive = false,
  onInspect,
}: InlineMetricTokenProps) {
  const [hovered, setHovered] = useState(false);
  const tooltipId = useId();

  return (
    <span className="relative inline-block align-baseline">
      <button
        type="button"
        aria-describedby={hovered ? tooltipId : undefined}
        aria-expanded={isActive}
        onClick={() => onInspect(metric)}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        className={`inline cursor-pointer rounded px-1 py-0.5 font-sans font-medium tabular-nums underline decoration-dotted decoration-[1.5px] underline-offset-[6px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A8F0D6] ${
          TONE_STYLES[metric.tone]
        } ${isActive ? 'bg-white/10' : ''}`}
      >
        {metric.label}
      </button>

      <AnimatePresence>
        {hovered && (
          <motion.span
            id={tooltipId}
            role="tooltip"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-2.5 hidden w-64 -translate-x-1/2 rounded-lg border border-white/12 bg-[#16203A] px-3.5 py-2.5 text-left font-sans text-xs font-normal leading-relaxed text-[#D6E1F5] shadow-2xl sm:block"
          >
            <span className="block font-medium text-[#F4F7FC]">
              {metric.drawer.title}
            </span>
            <span className="mt-0.5 block text-[#A5B4CF]">
              {metric.hoverPreview}
            </span>
            <span className="mt-1.5 block text-[11px] font-medium text-[#8FEAFF]">
              Klik untuk buka rincian →
            </span>
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
