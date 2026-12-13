'use client';

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

export type VelocityBarTone = 'mint' | 'cyan' | 'gold' | 'coral';

export interface VelocityStatusBarProps {
  /** Progress value between 0 and 100 */
  value: number;
  tone?: VelocityBarTone;
  label?: string;
  valueLabel?: string;
  className?: string;
  ariaLabel?: string;
}

const TONE_FILL: Record<VelocityBarTone, string> = {
  mint: 'bg-[#A8F0D6]',
  cyan: 'bg-[#8FEAFF]',
  gold: 'bg-[#F2C16B]',
  coral: 'bg-[#FF7A8A]',
};

const TONE_TEXT: Record<VelocityBarTone, string> = {
  mint: 'text-[#A8F0D6]',
  cyan: 'text-[#8FEAFF]',
  gold: 'text-[#F2C16B]',
  coral: 'text-[#FF7A8A]',
};

const EASE_CALM = [0.22, 1, 0.36, 1] as const;

export function VelocityStatusBar({
  value,
  tone = 'mint',
  label,
  valueLabel,
  className = '',
  ariaLabel,
}: VelocityStatusBarProps) {
  const prefersReducedMotion = useReducedMotion();
  const clamped = Number.isFinite(value)
    ? Math.min(100, Math.max(0, value))
    : 0;

  return (
    <div className={`w-full ${className}`}>
      {(label || valueLabel) && (
        <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
          {label && <span className="truncate text-slate-400">{label}</span>}
          {valueLabel && (
            <span
              className={`shrink-0 font-medium tabular-nums ${TONE_TEXT[tone]}`}
            >
              {valueLabel}
            </span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-label={ariaLabel ?? label ?? 'Indikator kecepatan'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamped)}
        className="h-1.5 w-full overflow-hidden rounded-full bg-white/10"
      >
        <motion.div
          className={`h-full w-full origin-left rounded-full ${TONE_FILL[tone]}`}
          initial={
            prefersReducedMotion
              ? { scaleX: clamped / 100 }
              : { scaleX: 0 }
          }
          animate={{ scaleX: clamped / 100 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.65, ease: EASE_CALM }
          }
        />
      </div>
    </div>
  );
}
