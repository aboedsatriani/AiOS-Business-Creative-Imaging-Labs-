'use client';

import React, { useId, useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Minus, TrendingDown, TrendingUp } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  buildSmoothSvgPath,
  type AnimatedCounterFormat,
} from '../../../utils/visualsMath';
import { AnimatedCounter } from '../../visuals/AnimatedCounter';
import { SemanticIconTile, type CommercialTone } from './SemanticIconTile';

export interface TelemetryKpiCardProps {
  label: string;
  value: number;
  format?: AnimatedCounterFormat;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  sublabel?: string;
  trendLabel?: string;
  trendDirection?: 'up' | 'down' | 'neutral';
  icon: LucideIcon;
  tone?: CommercialTone;
  sparklineData?: number[];
  onClick?: () => void;
  active?: boolean;
  className?: string;
}

const SPARK_COLORS: Record<CommercialTone, { stroke: string; fill: string }> = {
  mint: { stroke: '#A8F0D6', fill: '#A8F0D6' },
  cyan: { stroke: '#8FEAFF', fill: '#8FEAFF' },
  gold: { stroke: '#F2C16B', fill: '#F2C16B' },
  coral: { stroke: '#FF7A8A', fill: '#FF7A8A' },
  neutral: { stroke: '#A5B4CF', fill: '#A5B4CF' },
};

const TREND_BADGE_STYLES: Record<'up' | 'down' | 'neutral', string> = {
  up: 'border-[#A8F0D6]/25 bg-[#A8F0D6]/10 text-[#A8F0D6]',
  down: 'border-[#FF7A8A]/28 bg-[#FF7A8A]/10 text-[#FF7A8A]',
  neutral: 'border-white/10 bg-white/[0.05] text-[#C4D0E6]',
};

export function TelemetryKpiCard({
  label,
  value,
  format = 'number',
  decimals = 0,
  prefix = '',
  suffix = '',
  sublabel,
  trendLabel,
  trendDirection = 'neutral',
  icon,
  tone = 'mint',
  sparklineData,
  onClick,
  active = false,
  className = '',
}: TelemetryKpiCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const gradientId = useId();
  const sparkColor = SPARK_COLORS[tone];

  const sparkPaths = useMemo(() => {
    if (!sparklineData || sparklineData.length < 2) return null;
    const width = 120;
    const height = 34;
    const padX = 3;
    const padY = 4;
    const min = Math.min(...sparklineData);
    const max = Math.max(...sparklineData);
    const span = max - min || 1;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;

    const pts = sparklineData.map((val, idx) => ({
      x: padX + (idx / (sparklineData.length - 1)) * innerW,
      y: padY + innerH - ((val - min) / span) * innerH,
    }));

    const line = buildSmoothSvgPath(pts, 0.2);
    const area = `${line} L ${pts[pts.length - 1].x.toFixed(2)} ${height} L ${pts[0].x.toFixed(2)} ${height} Z`;
    const last = pts[pts.length - 1];
    return { line, area, last, width, height };
  }, [sparklineData]);

  const TrendIcon =
    trendDirection === 'up'
      ? TrendingUp
      : trendDirection === 'down'
        ? TrendingDown
        : Minus;

  const isClickable = typeof onClick === 'function';
  const Container = isClickable ? motion.button : motion.div;

  return (
    <Container
      type={isClickable ? 'button' : undefined}
      onClick={onClick}
      whileHover={isClickable && !prefersReducedMotion ? { y: -2 } : undefined}
      whileTap={
        isClickable && !prefersReducedMotion ? { scale: 0.99 } : undefined
      }
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className={`group relative flex w-full flex-col justify-between overflow-hidden rounded-2xl border bg-[#16203A]/80 p-5 text-left backdrop-blur-md transition-colors duration-200 ${
        active
          ? 'border-[#8FEAFF]/55 shadow-[0_0_24px_rgba(143,234,255,0.16)]'
          : 'border-white/10 hover:border-white/20 hover:bg-[#1A2645]/85'
      } ${
        isClickable
          ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8FEAFF]/60'
          : ''
      } ${className}`}
    >
      {/* Top Row: Semantic Icon Tile + Trend Pill */}
      <div className="flex items-start justify-between gap-2">
        <SemanticIconTile icon={icon} tone={tone} size="md" />

        <div className="flex items-center gap-1.5">
          {trendLabel && (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium tabular-nums ${TREND_BADGE_STYLES[trendDirection]}`}
            >
              <TrendIcon className="h-3 w-3 shrink-0" />
              <span className="whitespace-nowrap">{trendLabel}</span>
            </span>
          )}
          {isClickable && (
            <ArrowUpRight className="h-3.5 w-3.5 text-[#6F82A6] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#8FEAFF]" />
          )}
        </div>
      </div>

      {/* Middle: Label + Highlight Counter */}
      <div className="mt-4 space-y-1">
        <p className="text-xs font-medium tracking-wide text-[#9DB0CE]">
          {label}
        </p>
        <p className="font-display text-2xl font-medium leading-tight tracking-tight text-[#F4F7FC] tabular-nums sm:text-[28px]">
          <AnimatedCounter
            value={value}
            format={format}
            decimals={decimals}
            prefix={prefix}
            suffix={suffix}
          />
        </p>
      </div>

      {/* Bottom: Sublabel + Mini Inline Sparkline */}
      <div className="mt-4 flex items-end justify-between gap-3 border-t border-white/[0.06] pt-3">
        <span className="truncate text-[11px] text-[#8DA0C1] tabular-nums">
          {sublabel ?? 'Real-time workspace'}
        </span>

        {sparkPaths && (
          <svg
            width={sparkPaths.width}
            height={sparkPaths.height}
            viewBox={`0 0 ${sparkPaths.width} ${sparkPaths.height}`}
            fill="none"
            aria-hidden="true"
            className="h-7 w-20 shrink-0 overflow-visible"
          >
            <defs>
              <linearGradient
                id={gradientId}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stopColor={sparkColor.fill}
                  stopOpacity="0.32"
                />
                <stop
                  offset="100%"
                  stopColor={sparkColor.fill}
                  stopOpacity="0"
                />
              </linearGradient>
            </defs>
            <path d={sparkPaths.area} fill={`url(#${gradientId})`} />
            <path
              d={sparkPaths.line}
              stroke={sparkColor.stroke}
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle
              cx={sparkPaths.last.x}
              cy={sparkPaths.last.y}
              r="2.5"
              fill={sparkColor.stroke}
            />
          </svg>
        )}
      </div>
    </Container>
  );
}
