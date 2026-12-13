'use client';

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Clock } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { SemanticIconTile, type CommercialTone } from './SemanticIconTile';

export interface InteractiveActionTileProps {
  title: string;
  subtitle?: string;
  durationLabel?: string;
  badgeLabel?: string;
  icon: LucideIcon;
  tone?: CommercialTone;
  onClick: () => void;
  className?: string;
}

export function InteractiveActionTile({
  title,
  subtitle,
  durationLabel,
  badgeLabel,
  icon,
  tone = 'mint',
  onClick,
  className = '',
}: InteractiveActionTileProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={prefersReducedMotion ? undefined : { y: -2 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className={`group relative flex w-full items-center gap-3.5 rounded-2xl border border-white/10 bg-[#16203A]/80 p-4 text-left backdrop-blur-md transition-colors duration-200 hover:border-white/20 hover:bg-[#1B2746]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8FEAFF]/60 ${className}`}
    >
      <SemanticIconTile icon={icon} tone={tone} size="lg" />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-semibold text-[#F4F7FC] transition-colors group-hover:text-white">
            {title}
          </span>
          {badgeLabel && (
            <span className="shrink-0 rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-medium text-[#A9B7D0]">
              {badgeLabel}
            </span>
          )}
        </div>

        <div className="mt-1 flex items-center gap-2.5 text-[11px] text-[#94A5C2]">
          {durationLabel && (
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap tabular-nums text-[#C4D0E6]">
              <Clock className="h-3 w-3 shrink-0 opacity-75" />
              {durationLabel}
            </span>
          )}
          {subtitle && <span className="truncate">{subtitle}</span>}
        </div>
      </div>

      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#9EB0CE] transition-all duration-200 group-hover:border-[#A8F0D6]/35 group-hover:bg-[#A8F0D6]/10 group-hover:text-[#A8F0D6]">
        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
      </span>
    </motion.button>
  );
}
