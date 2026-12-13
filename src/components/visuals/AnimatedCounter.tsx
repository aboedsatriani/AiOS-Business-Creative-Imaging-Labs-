'use client';

import React, { useEffect, useRef } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  formatAnimatedValue,
  type AnimatedCounterFormat,
} from '../../utils/visualsMath';

export interface AnimatedCounterProps {
  value: number;
  format?: AnimatedCounterFormat;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

export function AnimatedCounter({
  value,
  format = 'number',
  decimals = 0,
  prefix = '',
  suffix = '',
  className = '',
}: AnimatedCounterProps) {
  const prefersReducedMotion = useReducedMotion();
  const isFirstMountRef = useRef(true);
  const motionVal = useMotionValue(prefersReducedMotion ? value : 0);

  const springVal = useSpring(motionVal, {
    stiffness: 92,
    damping: 22,
    mass: 0.7,
  });

  const displayText = useTransform(springVal, (latest) => {
    const formatted = formatAnimatedValue(latest, format, decimals);
    return `${prefix}${formatted}${suffix}`;
  });

  useEffect(() => {
    if (prefersReducedMotion) {
      motionVal.jump(value);
      isFirstMountRef.current = false;
      return;
    }

    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      motionVal.set(value);
      return;
    }

    motionVal.set(value);
  }, [value, prefersReducedMotion, motionVal]);

  if (prefersReducedMotion) {
    return (
      <span className={`tabular-nums ${className}`}>
        {prefix}
        {formatAnimatedValue(value, format, decimals)}
        {suffix}
      </span>
    );
  }

  return (
    <motion.span className={`tabular-nums ${className}`}>
      {displayText}
    </motion.span>
  );
}
