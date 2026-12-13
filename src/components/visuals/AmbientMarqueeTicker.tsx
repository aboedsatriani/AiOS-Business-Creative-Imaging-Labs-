'use client';

import React from 'react';
import { useReducedMotion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';

export type MarqueeTone = 'mint' | 'cyan' | 'gold' | 'coral';

export interface AmbientMarqueeItem {
  id: string;
  label: string;
  category?: string;
  tone?: MarqueeTone;
  targetId: string;
}

export interface AmbientMarqueeTickerProps {
  items: readonly AmbientMarqueeItem[];
  onSelect: (item: AmbientMarqueeItem) => void;
  ariaLabel?: string;
  durationSec?: number;
}

const TONE_ACCENT: Record<MarqueeTone, string> = {
  mint: 'text-[#A8F0D6] group-hover:text-[#c7f8e6]',
  cyan: 'text-[#8FEAFF] group-hover:text-[#bdf3ff]',
  gold: 'text-[#F2C16B] group-hover:text-[#f8d79b]',
  coral: 'text-[#FF7A8A] group-hover:text-[#ff9ca8]',
};

export function AmbientMarqueeTicker({
  items,
  onSelect,
  ariaLabel = 'Formula & sinyal siap pakai',
  durationSec = 44,
}: AmbientMarqueeTickerProps) {
  const prefersReducedMotion = useReducedMotion();

  if (items.length === 0) return null;

  if (prefersReducedMotion) {
    return (
      <nav
        aria-label={ariaLabel}
        className="w-full overflow-x-auto border-y border-white/10 py-3"
      >
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {items.map((item) => {
            const tone = item.tone ?? 'cyan';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item)}
                className="group inline-flex items-center gap-2 whitespace-nowrap py-1 text-xs text-slate-300 transition-colors hover:text-white"
              >
                {item.category && (
                  <span className={`text-[11px] font-medium ${TONE_ACCENT[tone]}`}>
                    {item.category}
                  </span>
                )}
                <span>{item.label}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#8FEAFF]" />
              </button>
            );
          })}
        </div>
      </nav>
    );
  }

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      className="cil-marquee-wrapper relative w-full overflow-hidden border-y border-white/10 py-3.5 [mask-image:linear-gradient(to_right,transparent,black_7%,black_93%,transparent)]"
    >
      <div
        className="cil-marquee-track items-center gap-10"
        style={{ animationDuration: `${durationSec}s` }}
      >
        {[0, 1].map((dupIdx) => (
          <div
            key={dupIdx}
            aria-hidden={dupIdx === 1}
            className="flex shrink-0 items-center gap-10 pr-10"
          >
            {items.map((item) => {
              const tone = item.tone ?? 'cyan';
              return (
                <button
                  key={`${dupIdx}-${item.id}`}
                  type="button"
                  tabIndex={dupIdx === 1 ? -1 : 0}
                  onClick={() => onSelect(item)}
                  className="group inline-flex items-center gap-2.5 whitespace-nowrap rounded-lg px-2 py-1 text-xs text-slate-300 transition-colors hover:bg-white/[0.04] hover:text-white"
                >
                  {item.category && (
                    <span
                      className={`text-[11px] font-medium tracking-wide ${TONE_ACCENT[tone]}`}
                    >
                      {item.category}
                    </span>
                  )}
                  {item.category && (
                    <span aria-hidden="true" className="text-white/20">
                      ·
                    </span>
                  )}
                  <span className="font-normal tracking-wide">{item.label}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#8FEAFF]" />
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
