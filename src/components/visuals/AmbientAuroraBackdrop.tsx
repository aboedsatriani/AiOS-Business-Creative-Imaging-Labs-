'use client';

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

export interface AmbientAuroraBackdropProps {
  variant?: 'pulse' | 'admin';
  accent?: 'gold-cyan' | 'cyan-mint' | 'mint-gold';
  className?: string;
}

export function AmbientAuroraBackdrop({
  variant = 'pulse',
  accent,
  className = '',
}: AmbientAuroraBackdropProps) {
  const prefersReducedMotion = useReducedMotion();

  const resolvedAccent =
    accent ?? (variant === 'admin' ? 'gold-cyan' : 'cyan-mint');

  const primaryGlow =
    resolvedAccent === 'gold-cyan'
      ? 'radial-gradient(ellipse 65% 55% at 20% 30%, rgba(242, 193, 107, 0.14), transparent 72%)'
      : resolvedAccent === 'mint-gold'
        ? 'radial-gradient(ellipse 65% 55% at 22% 34%, rgba(168, 240, 214, 0.14), transparent 72%)'
        : 'radial-gradient(ellipse 65% 55% at 22% 35%, rgba(143, 234, 255, 0.14), transparent 72%)';

  const secondaryGlow =
    resolvedAccent === 'gold-cyan'
      ? 'radial-gradient(ellipse 58% 50% at 82% 26%, rgba(143, 234, 255, 0.13), transparent 72%)'
      : resolvedAccent === 'mint-gold'
        ? 'radial-gradient(ellipse 58% 50% at 80% 25%, rgba(242, 193, 107, 0.11), transparent 72%)'
        : 'radial-gradient(ellipse 58% 50% at 80% 25%, rgba(168, 240, 214, 0.13), transparent 72%)';

  const warmAccentGlow =
    resolvedAccent === 'gold-cyan'
      ? 'radial-gradient(ellipse 46% 40% at 52% 72%, rgba(168, 240, 214, 0.07), transparent 74%)'
      : 'radial-gradient(ellipse 46% 40% at 52% 72%, rgba(242, 193, 107, 0.07), transparent 74%)';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden select-none [mask-image:radial-gradient(ellipse_88%_82%_at_50%_40%,black_32%,transparent_96%)] ${className}`}
    >
      <motion.div
        className="absolute -inset-6"
        style={{ backgroundImage: primaryGlow }}
        animate={
          prefersReducedMotion
            ? { opacity: 0.85 }
            : {
                opacity: [0.65, 1, 0.65],
                scale: [1, 1.045, 1],
              }
        }
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : {
                duration: 14,
                repeat: Infinity,
                ease: 'easeInOut',
              }
        }
      />

      <motion.div
        className="absolute -inset-6"
        style={{ backgroundImage: secondaryGlow }}
        animate={
          prefersReducedMotion
            ? { opacity: 0.78 }
            : {
                opacity: [0.55, 0.9, 0.55],
                scale: [1.03, 0.98, 1.03],
              }
        }
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : {
                duration: 16,
                repeat: Infinity,
                ease: 'easeInOut',
              }
        }
      />

      <div
        className="absolute inset-0"
        style={{ backgroundImage: warmAccentGlow }}
      />
    </div>
  );
}
