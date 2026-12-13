'use client';

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { LucideIcon } from 'lucide-react';

export type CommercialTone = 'mint' | 'cyan' | 'gold' | 'coral' | 'neutral';

export interface SemanticIconTileProps {
  icon: LucideIcon;
  tone?: CommercialTone;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  interactive?: boolean;
  'aria-hidden'?: boolean;
}

const TONE_STYLES: Record<
  CommercialTone,
  {
    wrapper: string;
    icon: string;
    glow: string;
  }
> = {
  mint: {
    wrapper:
      'bg-gradient-to-br from-[#A8F0D6]/20 via-[#A8F0D6]/10 to-[#16203A]/60 border-[#A8F0D6]/30 shadow-[inset_0_1px_0_rgba(168,240,214,0.28)]',
    icon: 'text-[#A8F0D6]',
    glow: 'group-hover:border-[#A8F0D6]/55 group-hover:shadow-[0_0_20px_rgba(168,240,214,0.18)]',
  },
  cyan: {
    wrapper:
      'bg-gradient-to-br from-[#8FEAFF]/20 via-[#8FEAFF]/10 to-[#16203A]/60 border-[#8FEAFF]/30 shadow-[inset_0_1px_0_rgba(143,234,255,0.28)]',
    icon: 'text-[#8FEAFF]',
    glow: 'group-hover:border-[#8FEAFF]/55 group-hover:shadow-[0_0_20px_rgba(143,234,255,0.18)]',
  },
  gold: {
    wrapper:
      'bg-gradient-to-br from-[#F2C16B]/22 via-[#F2C16B]/10 to-[#16203A]/60 border-[#F2C16B]/35 shadow-[inset_0_1px_0_rgba(242,193,107,0.3)]',
    icon: 'text-[#F2C16B]',
    glow: 'group-hover:border-[#F2C16B]/60 group-hover:shadow-[0_0_20px_rgba(242,193,107,0.18)]',
  },
  coral: {
    wrapper:
      'bg-gradient-to-br from-[#FF7A8A]/22 via-[#FF7A8A]/10 to-[#16203A]/60 border-[#FF7A8A]/35 shadow-[inset_0_1px_0_rgba(255,122,138,0.28)]',
    icon: 'text-[#FF7A8A]',
    glow: 'group-hover:border-[#FF7A8A]/60 group-hover:shadow-[0_0_20px_rgba(255,122,138,0.18)]',
  },
  neutral: {
    wrapper:
      'bg-gradient-to-br from-white/12 via-white/5 to-[#16203A]/60 border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]',
    icon: 'text-[#E8EEFA]',
    glow: 'group-hover:border-white/30 group-hover:shadow-[0_0_16px_rgba(255,255,255,0.08)]',
  },
};

const SIZE_STYLES: Record<
  NonNullable<SemanticIconTileProps['size']>,
  { box: string; icon: string }
> = {
  sm: { box: 'h-9 w-9 rounded-lg', icon: 'h-4 w-4' },
  md: { box: 'h-10 w-10 rounded-xl', icon: 'h-[18px] w-[18px]' },
  lg: { box: 'h-12 w-12 rounded-xl', icon: 'h-5 w-5' },
};

export function SemanticIconTile({
  icon: Icon,
  tone = 'mint',
  size = 'md',
  className = '',
  interactive = true,
  'aria-hidden': ariaHidden = true,
}: SemanticIconTileProps) {
  const prefersReducedMotion = useReducedMotion();
  const toneClass = TONE_STYLES[tone];
  const sizeClass = SIZE_STYLES[size];

  return (
    <motion.span
      aria-hidden={ariaHidden}
      whileHover={interactive && !prefersReducedMotion ? { scale: 1.06 } : undefined}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className={`inline-flex shrink-0 items-center justify-center border backdrop-blur-sm transition-all duration-200 ${sizeClass.box} ${toneClass.wrapper} ${interactive ? toneClass.glow : ''} ${className}`}
    >
      <Icon
        className={`${sizeClass.icon} ${toneClass.icon} transition-transform duration-200 group-hover:scale-110`}
        strokeWidth={1.85}
      />
    </motion.span>
  );
}
