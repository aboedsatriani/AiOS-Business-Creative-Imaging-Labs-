'use client';

import React, { useId, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  computeSparklineGeometry,
  formatAnimatedValue,
  type CashflowTrendPoint,
} from '../../utils/visualsMath';

export interface CashflowTrendSparklineProps {
  title?: string;
  subtitle?: string;
  data: readonly CashflowTrendPoint[];
  emptyMessage?: string;
  className?: string;
  compact?: boolean;
}

const EASE_CALM = [0.22, 1, 0.36, 1] as const;

export function CashflowTrendSparkline({
  title = 'Tren Arus Kas Berjalan',
  subtitle = 'Perbandingan kas masuk vs kas keluar per periode.',
  data,
  emptyMessage = 'Catat transaksi arus kas untuk melihat kurva perbandingan masuk dan keluar.',
  className = '',
  compact = false,
}: CashflowTrendSparklineProps) {
  const prefersReducedMotion = useReducedMotion();
  const uid = useId().replace(/:/g, '');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const svgWidth = 480;
  const svgHeight = compact ? 156 : 182;

  const geometry = useMemo(
    () =>
      computeSparklineGeometry(data, svgWidth, svgHeight, {
        top: 20,
        right: 18,
        bottom: 26,
        left: 18,
      }),
    [data, svgWidth, svgHeight],
  );

  const selectedCoord =
    activeIndex !== null && geometry.coords[activeIndex]
      ? geometry.coords[activeIndex]
      : geometry.coords[geometry.coords.length - 1] ?? null;

  const totals = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    for (const pt of data) {
      inflow += Math.max(0, pt.inflow);
      outflow += Math.max(0, pt.outflow);
    }
    return { inflow, outflow, net: inflow - outflow };
  }, [data]);

  const tooltipLeftPct =
    selectedCoord && geometry.width > 0
      ? Math.min(82, Math.max(18, (selectedCoord.x / geometry.width) * 100))
      : 50;

  return (
    <div
      className={`flex h-full flex-col justify-between rounded-2xl border border-white/10 bg-[#16203A]/55 p-6 backdrop-blur-sm ${className}`}
    >
      {/* Header + Legend */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
            {title}
          </p>
          {subtitle && (
            <p className="text-xs text-slate-400 leading-relaxed">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-4 text-[11px] text-slate-300 shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-xs bg-[#A8F0D6]"
            />
            <span>Kas Masuk</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-xs bg-[#FF7A8A]"
            />
            <span>Kas Keluar</span>
          </span>
        </div>
      </div>

      {/* Interactive Sparkline Viewport */}
      {geometry.coords.length === 0 ? (
        <div className="my-6 flex min-h-[140px] flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-[#10182D]/40 px-5 text-center">
          <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
            {emptyMessage}
          </p>
        </div>
      ) : (
        <div
          className="relative mt-5 select-none"
          onMouseLeave={() => setActiveIndex(null)}
        >
          {/* Floating Interactive Tooltip */}
          <AnimatePresence>
            {activeIndex !== null && selectedCoord && (
              <motion.div
                key={selectedCoord.point.dateKey}
                initial={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: 0, y: 4 }
                }
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 2 }}
                transition={{ duration: 0.16, ease: EASE_CALM }}
                style={{
                  left: `${tooltipLeftPct}%`,
                  transform: 'translateX(-50%)',
                }}
                className="pointer-events-none absolute -top-2 z-20 w-52 rounded-xl border border-white/15 bg-[#10182D]/95 p-3 shadow-xl backdrop-blur-md"
              >
                <p className="text-[11px] font-medium text-slate-300">
                  {selectedCoord.point.label}
                </p>
                <div className="mt-1.5 space-y-1 text-[11px] tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Masuk</span>
                    <span className="font-medium text-[#A8F0D6]">
                      +{formatAnimatedValue(selectedCoord.point.inflow, 'idr')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Keluar</span>
                    <span className="font-medium text-[#FF7A8A]">
                      -{formatAnimatedValue(selectedCoord.point.outflow, 'idr')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-1">
                    <span className="text-slate-300">Profit Bersih</span>
                    <span
                      className={`font-semibold ${
                        selectedCoord.point.net >= 0
                          ? 'text-[#A8F0D6]'
                          : 'text-[#FF7A8A]'
                      }`}
                    >
                      {selectedCoord.point.net >= 0 ? '+' : ''}
                      {formatAnimatedValue(selectedCoord.point.net, 'idr')}
                    </span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <svg
            viewBox={`0 0 ${geometry.width} ${geometry.height}`}
            role="img"
            aria-label={title}
            className="h-auto w-full overflow-visible"
          >
            <defs>
              <linearGradient
                id={`cil-inflow-grad-${uid}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="#A8F0D6" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#A8F0D6" stopOpacity="0" />
              </linearGradient>
              <linearGradient
                id={`cil-outflow-grad-${uid}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="#FF7A8A" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#FF7A8A" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Subtle Horizontal Guide Lines */}
            {[0.25, 0.55, 0.85].map((ratio) => {
              const y = 20 + ratio * (geometry.height - 46);
              return (
                <line
                  key={ratio}
                  x1={18}
                  x2={geometry.width - 18}
                  y1={y}
                  y2={y}
                  stroke="rgba(255,255,255,0.06)"
                  strokeDasharray="3 4"
                />
              );
            })}

            {/* Translucent Gradient Areas */}
            <motion.path
              d={geometry.inflowAreaPath}
              fill={`url(#cil-inflow-grad-${uid})`}
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.65, ease: EASE_CALM }}
            />
            <motion.path
              d={geometry.outflowAreaPath}
              fill={`url(#cil-outflow-grad-${uid})`}
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.65, delay: 0.08, ease: EASE_CALM }}
            />

            {/* Smooth Bezier Curves */}
            <motion.path
              d={geometry.outflowPath}
              fill="none"
              stroke="#FF7A8A"
              strokeWidth={2}
              strokeLinecap="round"
              initial={
                prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0 }
              }
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.85, delay: 0.08, ease: EASE_CALM }}
            />
            <motion.path
              d={geometry.inflowPath}
              fill="none"
              stroke="#A8F0D6"
              strokeWidth={2.4}
              strokeLinecap="round"
              initial={
                prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0 }
              }
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.85, ease: EASE_CALM }}
            />

            {/* Vertical Crosshair & Highlight Nodes */}
            {selectedCoord && activeIndex !== null && (
              <g pointerEvents="none">
                <line
                  x1={selectedCoord.x}
                  x2={selectedCoord.x}
                  y1={16}
                  y2={geometry.height - 26}
                  stroke="rgba(143,234,255,0.35)"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
                <circle
                  cx={selectedCoord.x}
                  cy={selectedCoord.yInflow}
                  r={4.5}
                  fill="#A8F0D6"
                  stroke="#10182D"
                  strokeWidth={2}
                />
                <circle
                  cx={selectedCoord.x}
                  cy={selectedCoord.yOutflow}
                  r={4}
                  fill="#FF7A8A"
                  stroke="#10182D"
                  strokeWidth={2}
                />
              </g>
            )}

            {/* Interactive Hit Targets + Date Axis Labels */}
            {geometry.coords.map((coord, idx) => {
              const colWidth =
                geometry.coords.length > 1
                  ? (geometry.width - 36) / (geometry.coords.length - 1)
                  : geometry.width;
              const rectX = Math.max(0, coord.x - colWidth / 2);
              const isSelected = activeIndex === idx;

              return (
                <g key={coord.point.dateKey}>
                  <circle
                    cx={coord.x}
                    cy={coord.yInflow}
                    r={isSelected ? 4 : 2.4}
                    fill="#A8F0D6"
                    opacity={isSelected ? 1 : 0.72}
                  />
                  <circle
                    cx={coord.x}
                    cy={coord.yOutflow}
                    r={isSelected ? 3.5 : 2}
                    fill="#FF7A8A"
                    opacity={isSelected ? 1 : 0.65}
                  />
                  <text
                    x={coord.x}
                    y={geometry.height - 6}
                    textAnchor="middle"
                    className={`fill-current text-[10px] tabular-nums transition-colors ${
                      isSelected ? 'text-[#8FEAFF]' : 'text-slate-500'
                    }`}
                  >
                    {coord.point.label}
                  </text>
                  <rect
                    x={rectX}
                    y={8}
                    width={Math.max(24, colWidth)}
                    height={geometry.height - 12}
                    fill="transparent"
                    tabIndex={0}
                    role="button"
                    aria-label={`${coord.point.label}: masuk ${formatAnimatedValue(coord.point.inflow, 'idr')}, keluar ${formatAnimatedValue(coord.point.outflow, 'idr')}`}
                    className="cursor-pointer focus:outline-none"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onFocus={() => setActiveIndex(idx)}
                    onClick={() =>
                      setActiveIndex((prev) => (prev === idx ? null : idx))
                    }
                  />
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Footer Summary Strip */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3 text-[11px] tabular-nums">
        <span className="text-slate-400">
          {selectedCoord
            ? `Sorotan ${selectedCoord.point.label}`
            : 'Ringkasan periode aktif'}
        </span>
        <div className="flex items-center gap-3">
          <span className="text-[#A8F0D6]">
            +{formatAnimatedValue(totals.inflow, 'idr')}
          </span>
          <span aria-hidden="true" className="text-white/20">
            ·
          </span>
          <span className="text-[#FF7A8A]">
            -{formatAnimatedValue(totals.outflow, 'idr')}
          </span>
          <span aria-hidden="true" className="text-white/20">
            ·
          </span>
          <span
            className={`font-semibold ${
              totals.net >= 0 ? 'text-[#A8F0D6]' : 'text-[#FF7A8A]'
            }`}
          >
            Net {totals.net >= 0 ? '+' : ''}
            {formatAnimatedValue(totals.net, 'idr')}
          </span>
        </div>
      </div>
    </div>
  );
}
