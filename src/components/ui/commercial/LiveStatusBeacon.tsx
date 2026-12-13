'use client';

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { CommercialTone } from './SemanticIconTile';

export interface LiveStatusBeaconProps {
  label: string;
  tone?: Exclude<CommercialTone, 'neutral'>;
  pulse?: boolean;
  compact?: boolean;
  className?: string;
}

const BEACON_TONE: Record<
  NonNullable<LiveStatusBeaconProps['tone']>,
  {
    dot: string;
    ring: string;
    badge: string;
    text: string;
  }
> = {
  mint: {
    dot: 'bg-[#A8F0D6]',
    ring: 'bg-[#A8F0D6]/55',
    badge: 'border-[#A8F0D6]/25 bg-[#A8F0D6]/[0.08]',
    text: 'text-[#A8F0D6]',
  },
  cyan: {
    dot: 'bg-[#8FEAFF]',
    ring: 'bg-[#8FEAFF]/55',
    badge: 'border-[#8FEAFF]/25 bg-[#8FEAFF]/[0.08]',
    text: 'text-[#8FEAFF]',
  },
  gold: {
    dot: 'bg-[#F2C16B]',
    ring: 'bg-[#F2C16B]/55',
    badge: 'border-[#F2C16B]/25 bg-[#F2C16B]/[0.08]',
    text: 'text-[#F2C16B]',
  },
  coral: {
    dot: 'bg-[#FF7A8A]',
    ring: 'bg-[#FF7A8A]/55',
    badge: 'border-[#FF7A8A]/25 bg-[#FF7A8A]/[0.08]',
    text: 'text-[#FF7A8A]',
  },
};

export function LiveStatusBeacon({
  label,
  tone = 'mint',
  pulse = true,
  compact = false,
  className = '',
}: LiveStatusBeaconProps) {
  const prefersReducedMotion = useReducedMotion();
  const styles = BEACON_TONE[tone];

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border backdrop-blur-sm ${
        compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
      } font-medium ${styles.badge} ${styles.text} ${className}`}
    >
      <span className="relative flex h-2 w-2 shrink-0 items-center justify-center">
        {pulse && !prefersReducedMotion && (
          <motion.span
            aria-hidden="true"
            className={`absolute inline-flex h-full w-full rounded-full ${styles.ring}`}
            animate={{ scale: [1, 2.35], opacity: [0.75, 0] }}
            transition={{
              duration: 1.85,
              repeat: Infinity,
              ease: 'easeOut',
            }}
          />
        )}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${styles.dot}`} />
      </span>
      <span className="truncate leading-none">{label}</span>
    </span>
  );
}
