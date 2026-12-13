'use client';

import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  computeDonutGeometry,
  type DonutSegmentInput,
} from '../../utils/visualsMath';

export interface InteractiveDonutChartProps {
  title: string;
  subtitle?: string;
  segments: readonly DonutSegmentInput[];
  defaultCenterLabel: string;
  defaultCenterValue: string;
  defaultCenterSublabel?: string;
  selectedSegmentId?: string | null;
  onSelectSegment?: (segment: DonutSegmentInput) => void;
  size?: number;
  strokeWidth?: number;
  footerHint?: string;
}

const EASE_SWEEP = [0.22, 1, 0.36, 1] as const;

export function InteractiveDonutChart({
  title,
  subtitle,
  segments,
  defaultCenterLabel,
  defaultCenterValue,
  defaultCenterSublabel,
  selectedSegmentId = null,
  onSelectSegment,
  size = 188,
  strokeWidth = 18,
  footerHint,
}: InteractiveDonutChartProps) {
  const prefersReducedMotion = useReducedMotion();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(
    null,
  );

  const rawActiveId =
    hoveredId ??
    (selectedSegmentId !== undefined ? selectedSegmentId : internalSelectedId);
  const radius = (size - strokeWidth * 2.2) / 2;
  const center = size / 2;

  const geometry = useMemo(
    () => computeDonutGeometry(segments, radius, 4),
    [segments, radius],
  );

  const activeSegment = useMemo(
    () => geometry.segments.find((s) => s.id === rawActiveId) ?? null,
    [geometry.segments, rawActiveId],
  );
  const activeId = activeSegment ? activeSegment.id : null;

  const handleSegmentClick = (seg: DonutSegmentInput) => {
    if (selectedSegmentId === undefined) {
      setInternalSelectedId((prev) => (prev === seg.id ? null : seg.id));
    }
    onSelectSegment?.(seg);
  };

  const centerTitle = activeSegment ? activeSegment.label : defaultCenterLabel;
  const centerPrimary = activeSegment
    ? `${activeSegment.sharePct.toFixed(1).replace('.', ',')}%`
    : defaultCenterValue;
  const centerSecondary = activeSegment
    ? activeSegment.displayValue
    : defaultCenterSublabel;

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-white/10 bg-[#16203A]/55 p-6 backdrop-blur-sm">
      <div className="space-y-1">
        <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
          {title}
        </p>
        {subtitle && (
          <p className="text-xs text-slate-400 leading-relaxed">{subtitle}</p>
        )}
      </div>

      <div className="mt-5 flex flex-col sm:flex-row items-center gap-6">
        {/* Pure SVG Donut Ring */}
        <div
          className="relative shrink-0 flex items-center justify-center"
          style={{ width: size, height: size }}
        >
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            role="img"
            aria-label={title}
            className="overflow-visible"
          >
            {/* Base track ring */}
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="rgba(255, 255, 255, 0.07)"
              strokeWidth={strokeWidth}
            />

            {/* Interactive animated segments */}
            <g transform={`rotate(-90 ${center} ${center})`}>
              {geometry.segments.map((seg, idx) => {
                if (seg.dashLength <= 0) return null;
                const isActive = activeId === seg.id;
                const isDimmed = activeId !== null && !isActive;

                return (
                  <motion.circle
                    key={seg.id}
                    cx={center}
                    cy={center}
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isActive ? strokeWidth + 3 : strokeWidth}
                    strokeLinecap="butt"
                    strokeDasharray={`${seg.dashLength} ${seg.gapLength}`}
                    initial={
                      prefersReducedMotion
                        ? {
                            strokeDashoffset: seg.dashOffset,
                            opacity: isDimmed ? 0.38 : 1,
                          }
                        : {
                            strokeDashoffset: geometry.circumference,
                            opacity: 0,
                          }
                    }
                    animate={{
                      strokeDashoffset: seg.dashOffset,
                      opacity: isDimmed ? 0.38 : 1,
                      scale: isActive ? 1.035 : 1,
                    }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : {
                            strokeDashoffset: {
                              duration: 0.78,
                              delay: idx * 0.08,
                              ease: EASE_SWEEP,
                            },
                            opacity: { duration: 0.22 },
                            scale: { duration: 0.2, ease: EASE_SWEEP },
                          }
                    }
                    style={{
                      transformOrigin: `${center}px ${center}px`,
                      filter: isActive
                        ? `drop-shadow(0 0 10px ${seg.glowColor ?? 'rgba(168,240,214,0.38)'})`
                        : 'none',
                      cursor: 'pointer',
                    }}
                    onMouseEnter={() => setHoveredId(seg.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => handleSegmentClick(seg)}
                  />
                );
              })}
            </g>
          </svg>

          {/* Dynamic Center Readout */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
            <span className="text-[11px] font-medium tracking-wide text-slate-400 truncate max-w-[116px]">
              {centerTitle}
            </span>
            <span
              className="font-serif text-[26px] leading-tight text-white tabular-nums mt-0.5 transition-colors"
              style={activeSegment ? { color: activeSegment.color } : undefined}
            >
              {centerPrimary}
            </span>
            {centerSecondary && (
              <span className="text-[11px] text-slate-300 tabular-nums mt-0.5 truncate max-w-[118px]">
                {centerSecondary}
              </span>
            )}
          </div>
        </div>

        {/* Accessible Interactive Segment Legend */}
        <div className="w-full flex-1 space-y-1.5 min-w-0">
          {geometry.segments.map((seg) => {
            const isSelected = selectedSegmentId === seg.id;
            const isActive = activeId === seg.id;

            return (
              <button
                key={seg.id}
                type="button"
                aria-pressed={isSelected}
                aria-label={`${seg.label}: ${seg.sharePct.toFixed(1).replace('.', ',')}% (${seg.displayValue})`}
                onMouseEnter={() => setHoveredId(seg.id)}
                onMouseLeave={() => setHoveredId(null)}
                onFocus={() => setHoveredId(seg.id)}
                onBlur={() => setHoveredId(null)}
                onClick={() => handleSegmentClick(seg)}
                className={`group flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                  isSelected
                    ? 'bg-white/[0.09] ring-1 ring-white/20'
                    : isActive
                      ? 'bg-white/[0.06]'
                      : 'hover:bg-white/[0.04]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-sm transition-transform group-hover:scale-110"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-medium text-slate-100 truncate">
                      {seg.label}
                    </span>
                    {seg.sublabel && (
                      <span className="block text-[11px] text-slate-400 truncate">
                        {seg.sublabel}
                      </span>
                    )}
                  </span>
                </span>

                <span className="shrink-0 text-right tabular-nums">
                  <span className="block text-xs font-semibold text-white">
                    {seg.sharePct.toFixed(1).replace('.', ',')}%
                  </span>
                  <span className="block text-[11px] text-slate-400">
                    {seg.displayValue}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {footerHint && (
        <p className="mt-4 border-t border-white/[0.07] pt-3 text-[11px] text-slate-400">
          {footerHint}
        </p>
      )}
    </div>
  );
}
