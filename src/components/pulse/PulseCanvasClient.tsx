'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Calculator,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Megaphone,
  Package,
  PieChart,
  PlusCircle,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
  Video,
  Wallet,
  Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAsyncMission } from '../../providers/AsyncMissionProvider';
import type { WorkspacePillar } from '../../types/formula-ui.types';
import type {
  ContextualDrawerPayload,
  EphemeralSignalItem,
  GuidedMissionItem,
  InlineMetricData,
  PulseSnapshot,
  PulseStockPrioritySku,
} from '../../types/pulse.types';
import type { DonutSegmentInput } from '../../utils/visualsMath';
import {
  InteractiveActionTile,
  LiveStatusBeacon,
  SemanticIconTile,
  TelemetryKpiCard,
  type CommercialTone,
} from '../ui/commercial';
import { AmbientAuroraBackdrop } from '../visuals/AmbientAuroraBackdrop';
import { AnimatedCounter } from '../visuals/AnimatedCounter';
import { CashflowTrendSparkline } from '../visuals/CashflowTrendSparkline';
import { InteractiveDonutChart } from '../visuals/InteractiveDonutChart';
import { VelocityStatusBar } from '../visuals/VelocityStatusBar';
import { ContextualSlideDrawer } from './ContextualSlideDrawer';

interface PulseCanvasClientProps {
  snapshot: PulseSnapshot;
  onNavigatePillar?: (pillar: WorkspacePillar) => void;
  onSnoozeSignal?: (signalId: string) => void;
  onRestoreSnoozedSignals?: () => void;
  onDismissSetupGuide?: () => void;
}

type DonutBentoTab = 'profit' | 'stock' | 'team';

const EASE_CALM = [0.22, 1, 0.36, 1] as const;

const BENTO_TABS: Array<{
  id: DonutBentoTab;
  label: string;
  icon: LucideIcon;
}> = [
  { id: 'profit', label: 'Profit', icon: PieChart },
  { id: 'stock', label: 'Stok', icon: Package },
  { id: 'team', label: 'Tim', icon: Users },
];

function parseIdrString(raw?: string | null): number {
  if (!raw) return 0;
  // Exact Rupiah like Rp142.800.000
  const exactMatch = raw.match(/Rp\s*([\d.]+)(?!\s*(?:jt|M|rb))/i);
  if (exactMatch) {
    const cleaned = exactMatch[1].replace(/\./g, '');
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  // Compact Indonesian units: Rp142,8 jt / Rp1,2 M / Rp850 rb
  const compactMatch = raw.match(/Rp\s*([\d.,]+)\s*(M|jt|rb)/i);
  if (compactMatch) {
    const num = Number(compactMatch[1].replace(/\./g, '').replace(',', '.'));
    if (!Number.isFinite(num)) return 0;
    const unit = compactMatch[2].toLowerCase();
    if (unit === 'm') return Math.round(num * 1_000_000_000);
    if (unit === 'jt') return Math.round(num * 1_000_000);
    if (unit === 'rb') return Math.round(num * 1_000);
  }
  return 0;
}

function parsePercentString(raw?: string | null, fallback = 0): number {
  if (!raw) return fallback;
  const match = raw.match(/(-?[\d.,]+)\s*%/);
  if (!match) return fallback;
  const parsed = Number(match[1].replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : fallback;
}

function resolveFormulaMeta(formulaId: string): {
  icon: LucideIcon;
  tone: CommercialTone;
  shortTitle: string;
  category: string;
} {
  if (formulaId === 'fin.hpp_margin_pricing') {
    return {
      icon: Calculator,
      tone: 'mint',
      shortTitle: 'Kalkulator HPP Aman',
      category: 'Keuangan',
    };
  }
  if (formulaId === 'fin.cashflow_leak_radar') {
    return {
      icon: TrendingUp,
      tone: 'coral',
      shortTitle: 'Audit Kebocoran Kas',
      category: 'Keuangan',
    };
  }
  if (formulaId === 'growth.clearance_promo_campaign') {
    return {
      icon: Megaphone,
      tone: 'gold',
      shortTitle: 'Promo Cuci Gudang',
      category: 'Stok & Promo',
    };
  }
  if (formulaId === 'ops.payroll_auto_run') {
    return {
      icon: Users,
      tone: 'cyan',
      shortTitle: 'Payroll Otomatis',
      category: 'Tim & HR',
    };
  }
  if (formulaId === 'ops.productivity_pulse_audit') {
    return {
      icon: UserCheck,
      tone: 'cyan',
      shortTitle: 'Audit Beban Shift',
      category: 'Tim & HR',
    };
  }
  if (formulaId === 'studio.commercial_image_pack') {
    return {
      icon: Camera,
      tone: 'mint',
      shortTitle: 'Foto Produk Studio',
      category: 'Studio AI',
    };
  }
  if (formulaId.includes('video') || formulaId.includes('reel')) {
    return {
      icon: Video,
      tone: 'gold',
      shortTitle: 'Video Reels Promo',
      category: 'Studio AI',
    };
  }
  return {
    icon: Sparkles,
    tone: 'cyan',
    shortTitle: 'Jalankan Formula',
    category: 'Aksi AI',
  };
}

function shortenTitle(raw: string, fallback: string): string {
  const words = raw.trim().split(/\s+/);
  if (words.length <= 4) return raw.trim();
  return fallback || words.slice(0, 4).join(' ');
}

function resolveSignalVisual(signal: EphemeralSignalItem): {
  icon: LucideIcon;
  tone: CommercialTone;
  impactPct: number;
  ctaClass: string;
} {
  if (signal.tone === 'coral' || signal.tone === 'alert') {
    return {
      icon: AlertTriangle,
      tone: 'coral',
      impactPct: 88,
      ctaClass:
        'bg-[#FF7A8A]/15 text-[#FF7A8A] border-[#FF7A8A]/35 hover:bg-[#FF7A8A] hover:text-[#10182D]',
    };
  }
  if (signal.tone === 'gold' || signal.tone === 'growth') {
    return {
      icon: Zap,
      tone: 'gold',
      impactPct: 76,
      ctaClass:
        'bg-[#F2C16B]/15 text-[#F2C16B] border-[#F2C16B]/35 hover:bg-[#F2C16B] hover:text-[#10182D]',
    };
  }
  if (signal.tone === 'cyan' || signal.tone === 'ai') {
    return {
      icon: Activity,
      tone: 'cyan',
      impactPct: 72,
      ctaClass:
        'bg-[#8FEAFF]/15 text-[#8FEAFF] border-[#8FEAFF]/35 hover:bg-[#8FEAFF] hover:text-[#10182D]',
    };
  }
  return {
    icon: Sparkles,
    tone: 'mint',
    impactPct: 64,
    ctaClass:
      'bg-[#A8F0D6]/15 text-[#A8F0D6] border-[#A8F0D6]/35 hover:bg-[#A8F0D6] hover:text-[#10182D]',
  };
}

function StockMiniThumb({ sku }: { sku: PulseStockPrioritySku }) {
  const [failed, setFailed] = useState(false);

  if (!sku.thumbnailUrl || failed) {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#10182D] text-[#8FEAFF]">
        <Package className="h-4 w-4" />
      </div>
    );
  }

  return (
    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#10182D]">
      <img
        src={sku.thumbnailUrl}
        alt={sku.name}
        width={40}
        height={40}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    </div>
  );
}

export function PulseCanvasClient({
  snapshot,
  onNavigatePillar,
  onSnoozeSignal,
  onRestoreSnoozedSignals,
}: PulseCanvasClientProps) {
  const { openMission, activeRunsList } = useAsyncMission();
  const prefersReducedMotion = useReducedMotion();

  const [activeBentoTab, setActiveBentoTab] = useState<DonutBentoTab>('profit');
  const [activeDrawer, setActiveDrawer] =
    useState<ContextualDrawerPayload | null>(null);
  const [activeKpiId, setActiveKpiId] = useState<string | null>(null);
  const [activeDonutId, setActiveDonutId] = useState<string | null>(null);
  const [snoozedIds, setSnoozedIds] = useState<string[]>([]);

  const runningJobsCount = activeRunsList.filter(
    (r) =>
      r.phase === 'LOCKING_MATH' ||
      r.phase === 'COMPILING' ||
      r.phase === 'GENERATING' ||
      r.phase === 'RENDERING',
  ).length;

  // Extract inline metrics from snapshot paragraphs so existing drawer payloads remain wired
  const inlineMetricsById = useMemo(() => {
    const map = new Map<string, InlineMetricData>();
    for (const para of snapshot.paragraphs) {
      for (const seg of para.segments) {
        if (seg.type === 'metric') {
          map.set(seg.metric.id, seg.metric);
        }
      }
    }
    return map;
  }, [snapshot.paragraphs]);

  const cashMetric = inlineMetricsById.get('metric-cash');
  const marginMetric = inlineMetricsById.get('metric-margin');
  const slowSkusMetric = inlineMetricsById.get('metric-slow-skus');

  // Derive real numeric KPI telemetry from snapshot
  const telemetry = useMemo(() => {
    const trend = snapshot.cashflowTrend ?? [];
    const inflowSeries =
      trend.length >= 2
        ? trend.map((p) => p.inflow)
        : [14_000_000, 16_200_000, 15_800_000, 18_400_000, 19_600_000];
    const netSeries =
      trend.length >= 2
        ? trend.map((p) => p.net)
        : [4_200_000, 5_100_000, 4_800_000, 6_300_000, 7_200_000];

    const parsedCash =
      parseIdrString(cashMetric?.drawer.summary) ||
      parseIdrString(cashMetric?.label) ||
      trend.reduce((sum, p) => sum + Math.max(0, p.net), 0);

    let cashDeltaPct = 8.4;
    if (trend.length >= 2) {
      const prev = trend[trend.length - 2].inflow;
      const curr = trend[trend.length - 1].inflow;
      if (prev > 0) {
        cashDeltaPct = Number((((curr - prev) / prev) * 100).toFixed(1));
      }
    }

    const netMarginPct = parsePercentString(
      snapshot.netMarginPctLabel ?? marginMetric?.label,
      28.4,
    );

    const stockSegs = snapshot.stockComposition ?? [];
    const slowSeg = stockSegs.find((s) =>
      s.label.toLowerCase().includes('mengendap'),
    );
    const healthyStockPct =
      stockSegs.length > 0
        ? Math.max(0, Math.min(100, Math.round(100 - (slowSeg?.sharePct ?? 0))))
        : 84;
    const slowSkuCount = (snapshot.stockPrioritySkus ?? []).filter(
      (s) => s.status === 'Mengendap',
    ).length;

    const stockSpark =
      (snapshot.stockPrioritySkus ?? []).length >= 2
        ? (snapshot.stockPrioritySkus ?? []).map((s) => s.healthPct)
        : [78, 82, 80, 86, healthyStockPct];

    const team = snapshot.teamPulse;
    const attendancePct = team?.attendancePct ?? 92;
    const teamSpark = [
      Math.max(60, attendancePct - 6),
      Math.max(65, attendancePct - 3),
      Math.max(62, attendancePct - 4),
      Math.min(100, attendancePct + 1),
      attendancePct,
    ];

    const cashDrawer =
      cashMetric?.drawer ?? snapshot.revenueComposition?.[0]?.drawer ?? null;
    const profitDrawer =
      snapshot.revenueComposition?.find((s) =>
        s.label.toLowerCase().includes('laba'),
      )?.drawer ??
      marginMetric?.drawer ??
      cashDrawer;
    const stockDrawer =
      slowSkusMetric?.drawer ?? snapshot.stockComposition?.[0]?.drawer ?? null;
    const teamDrawer = snapshot.teamPulse?.drawer ?? null;

    return {
      parsedCash,
      cashDeltaPct,
      inflowSeries,
      netMarginPct,
      netSeries,
      healthyStockPct,
      slowSkuCount,
      stockSpark,
      attendancePct,
      teamSpark,
      cashDrawer,
      profitDrawer,
      stockDrawer,
      teamDrawer,
    };
  }, [snapshot, cashMetric, marginMetric, slowSkusMetric]);

  const visibleSignals = useMemo(
    () =>
      snapshot.signals.filter((s) => !snoozedIds.includes(s.id)).slice(0, 3),
    [snapshot.signals, snoozedIds],
  );

  // Build 4–6 commercial quick-launcher tiles
  const formulaLauncherTiles = useMemo(() => {
    const byFormula = new Map<string, GuidedMissionItem>();
    for (const m of snapshot.guidedMissions) {
      if (!byFormula.has(m.formulaId)) {
        byFormula.set(m.formulaId, m);
      }
    }

    const curatedBackfill: GuidedMissionItem[] = [
      {
        id: 'quick-hpp',
        title: 'Kalkulator HPP Aman',
        impactNote: 'Kunci margin produk',
        formulaId: 'fin.hpp_margin_pricing',
        estimatedSeconds: 15,
        tone: 'mint',
      },
      {
        id: 'quick-studio-photo',
        title: 'Foto Produk Studio',
        impactNote: 'Visual katalog 4:5',
        formulaId: 'studio.commercial_image_pack',
        estimatedSeconds: 30,
        tone: 'cyan',
      },
      {
        id: 'quick-clearance',
        title: 'Promo Cuci Gudang',
        impactNote: 'Cairkan stok mengendap',
        formulaId: 'growth.clearance_promo_campaign',
        estimatedSeconds: 25,
        tone: 'gold',
      },
      {
        id: 'quick-payroll',
        title: 'Payroll Otomatis',
        impactNote: 'Rekap gaji & lembur',
        formulaId: 'ops.payroll_auto_run',
        estimatedSeconds: 20,
        tone: 'cyan',
      },
      {
        id: 'quick-cash-leak',
        title: 'Audit Kebocoran Kas',
        impactNote: 'Cek pos biaya COA',
        formulaId: 'fin.cashflow_leak_radar',
        estimatedSeconds: 20,
        tone: 'coral',
      },
      {
        id: 'quick-shift-audit',
        title: 'Audit Beban Shift',
        impactNote: 'Optimasi jadwal tim',
        formulaId: 'ops.productivity_pulse_audit',
        estimatedSeconds: 25,
        tone: 'mint',
      },
    ];

    for (const item of curatedBackfill) {
      if (byFormula.size >= 6) break;
      if (!byFormula.has(item.formulaId)) {
        byFormula.set(item.formulaId, item);
      }
    }

    return Array.from(byFormula.values()).slice(0, 6);
  }, [snapshot.guidedMissions]);

  const revenueSegments: DonutSegmentInput[] = useMemo(
    () =>
      (snapshot.revenueComposition ?? []).map((seg) => ({
        id: seg.id,
        label: seg.label,
        value: seg.sharePct,
        displayValue: seg.nominalLabel,
        sublabel: seg.sublabel,
        color: seg.color,
        glowColor: seg.glowColor,
      })),
    [snapshot.revenueComposition],
  );

  const stockSegments: DonutSegmentInput[] = useMemo(
    () =>
      (snapshot.stockComposition ?? []).map((seg) => ({
        id: seg.id,
        label: seg.label,
        value: seg.sharePct > 0 ? seg.sharePct : 0,
        displayValue: seg.nominalLabel,
        sublabel: seg.sublabel,
        color: seg.color,
        glowColor: seg.glowColor,
      })),
    [snapshot.stockComposition],
  );

  const teamDonutSegments: DonutSegmentInput[] = useMemo(() => {
    const team = snapshot.teamPulse;
    if (!team) return [];
    return [
      {
        id: 'team-hadir',
        label: 'Hadir Tepat Waktu',
        value: team.presentCount,
        displayValue: `${team.presentCount} staf`,
        sublabel: `Kehadiran ${team.attendancePct}% hari ini`,
        color: '#A8F0D6',
        glowColor: 'rgba(168, 240, 214, 0.42)',
      },
      {
        id: 'team-perhatian',
        label: 'Terlambat / Izin',
        value: team.lateOrLeaveCount,
        displayValue: `${team.lateOrLeaveCount} staf`,
        sublabel: 'Verifikasi koreksi shift',
        color: '#F2C16B',
        glowColor: 'rgba(242, 193, 107, 0.42)',
      },
    ];
  }, [snapshot.teamPulse]);

  const openContextualDrawer = (
    drawer: ContextualDrawerPayload | null,
    kpiId: string | null = null,
    donutId: string | null = null,
  ) => {
    if (!drawer) return;
    setActiveKpiId(kpiId);
    setActiveDonutId(donutId);
    setActiveDrawer(drawer);
  };

  const handleCloseDrawer = () => {
    setActiveDrawer(null);
    setActiveKpiId(null);
    setActiveDonutId(null);
  };

  const handleSnoozeSignal = (signalId: string) => {
    setSnoozedIds((prev) =>
      prev.includes(signalId) ? prev : [...prev, signalId],
    );
    onSnoozeSignal?.(signalId);
  };

  const handleRestoreSnoozed = () => {
    setSnoozedIds([]);
    onRestoreSnoozedSignals?.();
  };

  const handleLaunchFormula = (formulaId: string) => {
    openMission(formulaId);
    if (typeof window !== 'undefined') {
      const targetPath = `/mission/${encodeURIComponent(formulaId)}`;
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleQuickNavigate = (pillar: WorkspacePillar) => {
    if (onNavigatePillar) {
      onNavigatePillar(pillar);
      return;
    }
    if (typeof window !== 'undefined') {
      const targetPath = `/${pillar}`;
      window.history.pushState(null, '', targetPath);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  return (
    <>
      <div className="relative overflow-x-clip">
        <AmbientAuroraBackdrop accent="cyan-mint" />

        <motion.main
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, ease: EASE_CALM }}
          className="relative z-10 mx-auto w-full max-w-[1240px] space-y-6 px-4 pb-24 pt-6 sm:px-6 md:px-8 md:pt-8"
        >
          {/* ============================================================== */}
          {/* 1. COMPACT COMMAND HEADER                                      */}
          {/* ============================================================== */}
          <section
            aria-label="Command Cockpit Header"
            className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#16203A]/75 px-5 py-4 backdrop-blur-md lg:flex-row lg:items-center lg:justify-between"
          >
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <LiveStatusBeacon
                  label={
                    runningJobsCount > 0
                      ? `${runningJobsCount} Mesin AI Aktif`
                      : 'Sinkronisasi Bisnis Aktif'
                  }
                  tone={runningJobsCount > 0 ? 'cyan' : 'mint'}
                  compact
                />
                <span className="text-[11px] font-medium tabular-nums text-[#8DA0C1]">
                  {snapshot.formattedDate} · {snapshot.workspaceName}
                </span>
              </div>
              <h1 className="truncate font-display text-2xl font-medium tracking-tight text-white sm:text-3xl">
                {snapshot.greeting}
              </h1>
            </div>

            {/* Quick Icon Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleQuickNavigate('vault')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#A8F0D6] px-3.5 py-2 text-xs font-semibold text-[#10182D] transition-all hover:bg-[#8FEAFF] active:scale-[0.98]"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                <span>Catat Kas</span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickNavigate('people')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-[#10182D]/70 px-3.5 py-2 text-xs font-medium text-[#E5ECF9] transition-all hover:border-[#8FEAFF]/45 hover:bg-[#1B2746] hover:text-white active:scale-[0.98]"
              >
                <UserCheck className="h-3.5 w-3.5 text-[#8FEAFF]" />
                <span>Absensi</span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickNavigate('studio')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-[#10182D]/70 px-3.5 py-2 text-xs font-medium text-[#E5ECF9] transition-all hover:border-[#F2C16B]/45 hover:bg-[#1B2746] hover:text-white active:scale-[0.98]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#F2C16B]" />
                <span>Buat Konten</span>
              </button>
            </div>
          </section>

          {/* ============================================================== */}
          {/* 2. 4-CARD TELEMETRY KPI GRID                                   */}
          {/* ============================================================== */}
          <section
            aria-label="Telemetri Utama Bisnis"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <TelemetryKpiCard
              label="Kas Tersedia"
              value={telemetry.parsedCash}
              format="idr"
              icon={Wallet}
              tone="mint"
              trendLabel={`${telemetry.cashDeltaPct >= 0 ? '+' : ''}${String(telemetry.cashDeltaPct).replace('.', ',')}%`}
              trendDirection={telemetry.cashDeltaPct >= 0 ? 'up' : 'down'}
              sublabel="Buku kas real-time"
              sparklineData={telemetry.inflowSeries}
              active={activeKpiId === 'kpi-cash'}
              onClick={() =>
                openContextualDrawer(telemetry.cashDrawer, 'kpi-cash')
              }
            />

            <TelemetryKpiCard
              label="Laba Bersih"
              value={telemetry.netMarginPct}
              format="percent"
              decimals={1}
              icon={TrendingUp}
              tone="cyan"
              trendLabel={
                telemetry.netMarginPct >= 25 ? 'Margin Sehat' : 'Perlu Audit'
              }
              trendDirection={telemetry.netMarginPct >= 25 ? 'up' : 'down'}
              sublabel={
                snapshot.monthlyRevenueLabel
                  ? `Omzet ${snapshot.monthlyRevenueLabel}`
                  : 'Bulan berjalan'
              }
              sparklineData={telemetry.netSeries}
              active={activeKpiId === 'kpi-profit'}
              onClick={() =>
                openContextualDrawer(telemetry.profitDrawer, 'kpi-profit')
              }
            />

            <TelemetryKpiCard
              label="Kesehatan Stok"
              value={telemetry.healthyStockPct}
              format="percent"
              decimals={0}
              icon={Package}
              tone={telemetry.slowSkuCount > 0 ? 'gold' : 'mint'}
              trendLabel={
                telemetry.slowSkuCount > 0
                  ? `${telemetry.slowSkuCount} Mengendap`
                  : 'Optimal'
              }
              trendDirection={telemetry.slowSkuCount > 0 ? 'down' : 'up'}
              sublabel={
                snapshot.totalStockCapitalLabel
                  ? `Modal ${snapshot.totalStockCapitalLabel}`
                  : 'Katalog aktif'
              }
              sparklineData={telemetry.stockSpark}
              active={activeKpiId === 'kpi-stock'}
              onClick={() =>
                openContextualDrawer(telemetry.stockDrawer, 'kpi-stock')
              }
            />

            <TelemetryKpiCard
              label="Kehadiran Tim"
              value={telemetry.attendancePct}
              format="percent"
              decimals={0}
              icon={Users}
              tone={telemetry.attendancePct >= 85 ? 'mint' : 'coral'}
              trendLabel={`H-${snapshot.teamPulse?.daysUntilPayday ?? 5} Payroll`}
              trendDirection={telemetry.attendancePct >= 85 ? 'up' : 'neutral'}
              sublabel={`${snapshot.teamPulse?.presentCount ?? 0}/${snapshot.teamPulse?.totalStaff ?? 0} hadir · Skor ${snapshot.teamPulse?.avgProductivityScore ?? 0}`}
              sparklineData={telemetry.teamSpark}
              active={activeKpiId === 'kpi-team'}
              onClick={() =>
                openContextualDrawer(telemetry.teamDrawer, 'kpi-team')
              }
            />
          </section>

          {/* ============================================================== */}
          {/* 3. INTERACTIVE VISUAL ANALYTICS BENTO (2-COL)                  */}
          {/* ============================================================== */}
          <section
            aria-label="Analitik Visual Interaktif"
            className="space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="tablist"
                aria-label="Filter visual donat"
                className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#16203A]/80 p-1 backdrop-blur-md"
              >
                {BENTO_TABS.map((tab) => {
                  const active = activeBentoTab === tab.id;
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setActiveBentoTab(tab.id);
                        setActiveDonutId(null);
                      }}
                      className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'text-[#10182D]'
                          : 'text-[#9DB0CE] hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="pulse-bento-tab"
                          transition={
                            prefersReducedMotion
                              ? { duration: 0 }
                              : { type: 'spring', stiffness: 420, damping: 32 }
                          }
                          className="absolute inset-0 rounded-lg bg-[#A8F0D6]"
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() =>
                  handleQuickNavigate(
                    activeBentoTab === 'team' ? 'people' : 'vault',
                  )
                }
                className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#16203A]/70 px-3 py-1.5 text-xs font-medium text-[#8FEAFF] transition-colors hover:border-[#8FEAFF]/40 hover:text-[#A8F0D6]"
              >
                <span>
                  {activeBentoTab === 'team' ? 'Detail People' : 'Detail Vault'}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
              {/* LEFT: Single-layer Interactive Donut Chart */}
              <div className="flex flex-col gap-3 lg:col-span-6">
                <AnimatePresence mode="wait">
                  {activeBentoTab === 'profit' && (
                    <motion.div
                      key="bento-profit"
                      initial={
                        prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18, ease: EASE_CALM }}
                      className="h-full"
                    >
                      <InteractiveDonutChart
                        title="Komposisi Omzet & Margin"
                        subtitle="Klik segmen untuk bedah pos keuangan."
                        segments={revenueSegments}
                        defaultCenterLabel="Laba Bersih"
                        defaultCenterValue={snapshot.netMarginPctLabel ?? '28,4%'}
                        defaultCenterSublabel={
                          snapshot.monthlyRevenueLabel ?? 'Bulan berjalan'
                        }
                        selectedSegmentId={activeDonutId}
                        onSelectSegment={(seg) => {
                          const matched = snapshot.revenueComposition?.find(
                            (r) => r.id === seg.id,
                          );
                          if (matched) {
                            openContextualDrawer(matched.drawer, null, seg.id);
                          }
                        }}
                      />
                    </motion.div>
                  )}

                  {activeBentoTab === 'stock' && (
                    <motion.div
                      key="bento-stock"
                      initial={
                        prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18, ease: EASE_CALM }}
                      className="flex h-full flex-col gap-3"
                    >
                      <InteractiveDonutChart
                        title="Sebaran Modal Kerja Stok"
                        subtitle="Klik kategori untuk inspeksi SKU terkait."
                        segments={stockSegments}
                        defaultCenterLabel="Modal Stok"
                        defaultCenterValue={
                          snapshot.totalStockCapitalLabel ?? 'Rp0'
                        }
                        defaultCenterSublabel="HPP tersimpan"
                        selectedSegmentId={activeDonutId}
                        onSelectSegment={(seg) => {
                          const matched = snapshot.stockComposition?.find(
                            (r) => r.id === seg.id,
                          );
                          if (matched) {
                            openContextualDrawer(matched.drawer, null, seg.id);
                          }
                        }}
                      />

                      {(snapshot.stockPrioritySkus ?? []).length > 0 && (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {(snapshot.stockPrioritySkus ?? [])
                            .slice(0, 2)
                            .map((sku) => (
                              <div
                                key={sku.id}
                                className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#16203A]/75 px-3 py-2.5 backdrop-blur-md"
                              >
                                <StockMiniThumb sku={sku} />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <p className="truncate text-xs font-medium text-white">
                                      {sku.name}
                                    </p>
                                    <span
                                      className={`shrink-0 text-[11px] font-semibold tabular-nums ${
                                        sku.status === 'Mengendap'
                                          ? 'text-[#FF7A8A]'
                                          : 'text-[#A8F0D6]'
                                      }`}
                                    >
                                      {sku.tiedCapitalLabel}
                                    </span>
                                  </div>
                                  <div className="mt-1.5">
                                    <VelocityStatusBar
                                      value={sku.healthPct}
                                      tone={
                                        sku.status === 'Mengendap'
                                          ? 'coral'
                                          : sku.status === 'Fast'
                                            ? 'mint'
                                            : 'cyan'
                                      }
                                      ariaLabel={`Stok ${sku.name}`}
                                    />
                                  </div>
                                </div>
                              </div>
                            ))}
                        </div>
                      )}
                    </motion.div>
                  )}

                  {activeBentoTab === 'team' && (
                    <motion.div
                      key="bento-team"
                      initial={
                        prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18, ease: EASE_CALM }}
                      className="flex h-full flex-col gap-3"
                    >
                      <InteractiveDonutChart
                        title="Kehadiran Tim Hari Ini"
                        subtitle="Klik segmen untuk detail shift & payroll."
                        segments={teamDonutSegments}
                        defaultCenterLabel="Kehadiran"
                        defaultCenterValue={`${snapshot.teamPulse?.attendancePct ?? 0}%`}
                        defaultCenterSublabel={`${snapshot.teamPulse?.presentCount ?? 0}/${snapshot.teamPulse?.totalStaff ?? 0} hadir`}
                        selectedSegmentId={activeDonutId}
                        onSelectSegment={(seg) => {
                          if (snapshot.teamPulse) {
                            openContextualDrawer(
                              snapshot.teamPulse.drawer,
                              null,
                              seg.id,
                            );
                          }
                        }}
                      />

                      {snapshot.teamPulse && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F2C16B]/25 bg-[#F2C16B]/[0.08] px-4 py-2.5 text-xs tabular-nums">
                          <div className="flex items-center gap-2">
                            <Clock className="h-3.5 w-3.5 text-[#F2C16B]" />
                            <span className="text-[#E5ECF9]">
                              Payroll {snapshot.teamPulse.payrollPeriodLabel} ·{' '}
                              <strong className="text-[#F2C16B]">
                                {snapshot.teamPulse.totalNetPayLabel}
                              </strong>
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleLaunchFormula('ops.payroll_auto_run')
                            }
                            className="font-semibold text-[#A8F0D6] hover:text-[#8FEAFF]"
                          >
                            Siapkan →
                          </button>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* RIGHT: Interactive Cashflow Trend Sparkline */}
              <div className="flex lg:col-span-6">
                <div className="w-full">
                  <CashflowTrendSparkline
                    title="Arus Kas Masuk vs Keluar"
                    subtitle="Arahkan titik tanggal untuk rincian nominal masuk, keluar, dan profit bersih."
                    data={snapshot.cashflowTrend ?? []}
                    emptyMessage="Catat transaksi pertama di Vault untuk menampilkan kurva arus kas."
                  />
                </div>
              </div>
            </div>
          </section>

          {/* ============================================================== */}
          {/* 4A. ACTIONABLE SIGNAL CARDS (MAX 3 PRIORITY VISUAL CARDS)      */}
          {/* ============================================================== */}
          <section
            aria-label="Sinyal Prioritas"
            className="space-y-3.5"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#F2C16B]" />
                <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#A9B7D0]">
                  Sinyal Prioritas ({visibleSignals.length})
                </h2>
              </div>

              {snoozedIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleRestoreSnoozed}
                  className="text-xs font-medium text-[#8FEAFF] transition-colors hover:text-[#A8F0D6]"
                >
                  Tampilkan {snoozedIds.length} sinyal tertunda
                </button>
              )}
            </div>

            {visibleSignals.length === 0 ? (
              <div className="flex items-center gap-3 rounded-2xl border border-[#A8F0D6]/20 bg-[#16203A]/70 px-5 py-4">
                <SemanticIconTile icon={CheckCircle2} tone="mint" size="sm" />
                <p className="text-sm font-medium text-[#A8F0D6]">
                  Seluruh indikator kas, stok, dan tim dalam batas aman.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <AnimatePresence initial={false}>
                  {visibleSignals.map((signal) => {
                    const visual = resolveSignalVisual(signal);
                    return (
                      <motion.div
                        key={signal.id}
                        layout
                        initial={
                          prefersReducedMotion
                            ? { opacity: 1 }
                            : { opacity: 0, y: 8 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={{ duration: 0.2 }}
                        className="group flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#16203A]/80 p-4 backdrop-blur-md transition-colors hover:border-white/20"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <SemanticIconTile
                                icon={visual.icon}
                                tone={visual.tone}
                                size="sm"
                              />
                              <span className="truncate text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9DB0CE]">
                                {signal.pillarTag}
                              </span>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {signal.detailDrawer && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openContextualDrawer(
                                      signal.detailDrawer ?? null,
                                    )
                                  }
                                  aria-label={`Inspeksi ${signal.headline}`}
                                  title="Lihat rincian data"
                                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-[#9DB0CE] transition-colors hover:border-[#8FEAFF]/40 hover:text-[#8FEAFF]"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleSnoozeSignal(signal.id)}
                                aria-label={`Tunda ${signal.headline}`}
                                title="Tunda sinyal"
                                className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-[#9DB0CE] transition-colors hover:border-white/25 hover:text-white"
                              >
                                <EyeOff className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-white">
                              {signal.headline}
                            </h3>
                            <p className="line-clamp-2 text-xs leading-relaxed text-[#94A5C2]">
                              {signal.causeEffect}
                            </p>
                          </div>

                          <VelocityStatusBar
                            value={visual.impactPct}
                            tone={
                              visual.tone === 'neutral' ? 'cyan' : visual.tone
                            }
                            label="Dampak Prioritas"
                            valueLabel={`${visual.impactPct}%`}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => handleLaunchFormula(signal.formulaId)}
                          className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${visual.ctaClass}`}
                        >
                          <span className="truncate">{signal.actionLabel}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                        </button>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </section>

          {/* ============================================================== */}
          {/* 4B. ICON FORMULA LAUNCHER (GRID 4–6 INTERACTIVE ACTION TILES)  */}
          {/* ============================================================== */}
          <section
            aria-label="Peluncur Formula Cepat"
            className="space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-[#A8F0D6]" />
                <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#A9B7D0]">
                  Peluncur Formula Cepat
                </h2>
              </div>
              <span className="text-[11px] tabular-nums text-[#8DA0C1]">
                Business DNA{' '}
                <strong className="text-[#A8F0D6]">
                  <AnimatedCounter
                    value={snapshot.dnaCompletenessPct}
                    suffix="%"
                  />
                </strong>
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {formulaLauncherTiles.map((mission) => {
                const meta = resolveFormulaMeta(mission.formulaId);
                return (
                  <InteractiveActionTile
                    key={mission.id}
                    title={shortenTitle(mission.title, meta.shortTitle)}
                    subtitle={mission.impactNote}
                    badgeLabel={meta.category}
                    durationLabel={`±${mission.estimatedSeconds} dtk`}
                    icon={meta.icon}
                    tone={meta.tone}
                    onClick={() => handleLaunchFormula(mission.formulaId)}
                  />
                );
              })}
            </div>
          </section>
        </motion.main>
      </div>

      {/* Contextual Slide Drawer */}
      <ContextualSlideDrawer
        drawer={activeDrawer}
        onClose={handleCloseDrawer}
        onEscalateFormula={handleLaunchFormula}
      />
    </>
  );
}
