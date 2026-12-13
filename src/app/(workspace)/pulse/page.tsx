import React from 'react';
import {
  createInitialWorkspaceState,
  derivePulseSignals,
  formatIdr,
  formatIdrCompact,
  getCatalogItemMarginPct,
  getCatalogItemTiedCapital,
  getCatalogItemTotalHpp,
  getSlowMovingItems,
  MASTER_FORMULAS,
  STUDIO_GENERATED_IMAGES,
} from '../../../data/masterFormulaRegistry';
import type {
  MaturityStage,
  PulseSignal,
  SemanticTone,
  WorkspaceOperationalState,
} from '../../../types/formula-ui.types';
import type {
  ContextualDrawerPayload,
  EphemeralSignalItem,
  GuidedMissionItem,
  NarrativeParagraph,
  PulseMarqueeFormulaItem,
  PulseSnapshot,
  PulseStockPrioritySku,
  PulseTeamSnapshot,
  RevenueCompositionSegment,
  StudioShowcaseCard,
} from '../../../types/pulse.types';
import { buildCashflowTrendSeries } from '../../../utils/visualsMath';
import { PulseCanvasClient } from '../../../components/pulse/PulseCanvasClient';

function mapMaturityStage(
  stage: MaturityStage,
): PulseSnapshot['maturityStage'] {
  if (stage === 'SETUP') return 'SETUP';
  if (stage === 'OPTIMIZING') return 'OPTIMIZE';
  return 'OPERATE';
}

function getEventKeyForFormula(formulaId: string): string {
  if (formulaId === 'growth.clearance_promo_campaign') {
    return 'inventory.slow_moving_detected';
  }
  if (formulaId === 'fin.cashflow_leak_radar') {
    return 'vault.expense_threshold_exceeded';
  }
  if (formulaId === 'ops.payroll_auto_run') {
    return 'people.payroll_window_approaching';
  }
  return `workspace.${formulaId}`;
}

function getPillarTagForFormula(formulaId: string): string {
  if (formulaId.startsWith('growth.')) return 'Stok & Pertumbuhan';
  if (formulaId.startsWith('fin.')) return 'Arus Kas & Profit';
  if (formulaId.startsWith('ops.')) return 'Tim & Operasional';
  return 'Studio Kampanye';
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 19) return 'Selamat sore';
  return 'Selamat malam';
}

function estimateSecondsForFormula(formulaId: string): number {
  if (formulaId === 'growth.clearance_promo_campaign') return 25;
  if (formulaId === 'fin.hpp_margin_pricing') return 15;
  if (formulaId === 'ops.payroll_auto_run') return 20;
  if (formulaId === 'studio.commercial_image_pack') return 35;
  return 30;
}

/**
 * Builds the canonical PulseSnapshot from live operational workspace state.
 */
export function buildPulseSnapshotFromWorkspace(
  state: WorkspaceOperationalState,
  activeSignals?: PulseSignal[],
): PulseSnapshot {
  const slowItems = getSlowMovingItems(state.catalogItems);
  const tiedCapital = slowItems.reduce(
    (sum, item) => sum + getCatalogItemTiedCapital(item),
    0,
  );
  const showPeopleTab = state.preset !== 'SOLOPRENEUR';

  const totalIn = state.transactions
    .filter((t) => t.type === 'IN')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalOut = state.transactions
    .filter((t) => t.type === 'OUT')
    .reduce((sum, t) => sum + t.amount, 0);
  const flaggedTx = state.transactions.filter(
    (t) => t.type === 'OUT' && t.benchmarkLimit && t.amount > t.benchmarkLimit,
  );

  // Layer 1 Drawers
  const cashflowDrawer: ContextualDrawerPayload = {
    id: 'drawer-cashflow',
    eyebrow: 'Arus Kas & Profit',
    title: 'Kesehatan Kas & Margin',
    summary: `Saldo kas operasional terjaga di ${formatIdr(state.cashBalance)} dengan kas masuk +${formatIdrCompact(totalIn)} dan kas keluar -${formatIdrCompact(totalOut)}.`,
    highlightMetric: {
      label: 'Margin Bersih Bulanan',
      value: `${state.monthlyNetMarginPct.toFixed(1).replace('.', ',')}%`,
      tone:
        state.monthlyNetMarginPct >= state.benchmarkMarginPct
          ? 'mint'
          : 'gold',
    },
    rows: flaggedTx.map((tx) => ({
      id: tx.id,
      primary: tx.title,
      secondary: `${tx.coa} · Batas wajar ${formatIdr(tx.benchmarkLimit ?? 0)}`,
      metric: formatIdr(tx.amount),
      tone: 'coral',
    })),
    escalateFormula: {
      formulaId: 'fin.cashflow_leak_radar',
      buttonLabel: 'Jalankan Audit Kebocoran Kas',
      helperText:
        'Membedah pos biaya di atas ambang COA dan menyusun 3 langkah penghematan cepat 14 hari.',
    },
  };

  const slowSkusDrawer: ContextualDrawerPayload = {
    id: 'drawer-slow-skus',
    eyebrow: 'Stok & Modal Kerja',
    title: `${slowItems.length} Produk Mengendap > 21 Hari`,
    summary:
      'Stok mengendap menahan perputaran modal kerja. Formula cuci gudang mengunci diskon aman di atas HPP sebelum menyusun materi promosi.',
    highlightMetric: {
      label: 'Total Modal Kerja Tertahan',
      value: formatIdr(tiedCapital),
      tone: 'gold',
    },
    rows: slowItems.map((item) => ({
      id: item.id,
      primary: item.name,
      secondary: `${item.sku} · ${item.stockUnits} unit · ${item.daysIdle} hari · Margin ${getCatalogItemMarginPct(item)}%`,
      metric: formatIdrCompact(getCatalogItemTiedCapital(item)),
      tone: 'coral',
      thumbnailUrl: item.thumbnailUrl,
      thumbnailAlt: item.name,
    })),
    escalateFormula: {
      formulaId: 'growth.clearance_promo_campaign',
      buttonLabel: 'Jalankan Promo Cuci Gudang',
      helperText:
        'Menghitung batas diskon deterministik di atas HPP lalu menyusun poster, caption, dan broadcast WhatsApp.',
    },
  };

  const hppDrawer: ContextualDrawerPayload = {
    id: 'drawer-hpp-margin',
    eyebrow: 'Struktur HPP & Harga Jual',
    title: 'Komposisi HPP Produk Utama',
    summary:
      'Struktur HPP berada di 33,8% dari total omzet bulanan. Audit HPP menjaga harga jual tetap sehat saat bahan baku atau biaya kanal naik.',
    highlightMetric: {
      label: 'Porsi HPP Terhadap Omzet',
      value: '33,8%',
      tone: 'gold',
    },
    rows: state.catalogItems.slice(0, 4).map((item) => ({
      id: `hpp-${item.id}`,
      primary: item.name,
      secondary: `${item.sku} · Harga ${formatIdr(item.sellingPrice)} · Margin ${getCatalogItemMarginPct(item)}%`,
      metric: formatIdr(getCatalogItemTotalHpp(item)),
      tone: getCatalogItemMarginPct(item) < 32 ? 'coral' : 'gold',
      thumbnailUrl: item.thumbnailUrl,
      thumbnailAlt: item.name,
    })),
    escalateFormula: {
      formulaId: 'fin.hpp_margin_pricing',
      buttonLabel: 'Buka Kalkulator HPP Anti-Boncos',
      helperText:
        'Membedah bahan baku, kemasan, overhead, dan biaya kanal marketplace untuk menetapkan harga jual aman.',
    },
  };

  const payrollDrawer: ContextualDrawerPayload = {
    id: 'drawer-payroll',
    eyebrow: 'Tim & Operasional',
    title: `Kesiapan Payroll ${state.payrollRun.periodLabel}`,
    summary: `Siklus berstatus ${state.payrollRun.status} untuk ${state.payrollRun.staffCount} anggota tim dengan kelengkapan absensi ${state.payrollRun.attendanceCompletenessPct}%.`,
    highlightMetric: {
      label: 'Estimasi Total Net Pay',
      value: formatIdr(state.payrollRun.totalNetPay),
      tone: 'mint',
    },
    rows: state.staff.slice(0, 4).map((member) => ({
      id: member.id,
      primary: member.name,
      secondary: `${member.role} · Lembur ${member.overtimeHours} jam`,
      metric: formatIdrCompact(
        member.baseSalary + member.commission - member.deductions,
      ),
      tone: member.overtimeHours >= 8 ? 'coral' : 'neutral',
    })),
    escalateFormula: {
      formulaId: 'ops.payroll_auto_run',
      buttonLabel: 'Buka Formula Payroll Otomatis',
      helperText:
        'Mengunci rekap gaji, lembur, dan potongan serta menyiapkan slip gaji dan entri kas Vault.',
    },
  };

  // Layer 0 Executive Paragraphs
  const paragraphs: NarrativeParagraph[] = [
    {
      id: 'para-finance',
      pillarLabel: 'Arus Kas & Profit',
      segments: [
        { type: 'text', content: 'Pagi ini kas operasional terjaga di ' },
        {
          type: 'metric',
          metric: {
            id: 'metric-cash',
            label: formatIdrCompact(state.cashBalance),
            hoverPreview: `Masuk +${formatIdrCompact(totalIn)} · Keluar -${formatIdrCompact(totalOut)}`,
            tone: 'mint',
            drawer: cashflowDrawer,
          },
        },
        { type: 'text', content: ' dengan margin bersih ' },
        {
          type: 'metric',
          metric: {
            id: 'metric-margin',
            label: `${state.monthlyNetMarginPct.toFixed(1).replace('.', ',')}%`,
            hoverPreview: `Benchmark sehat ${state.benchmarkMarginPct}% · ${flaggedTx.length} pos di atas ambang`,
            tone:
              state.monthlyNetMarginPct >= state.benchmarkMarginPct
                ? 'mint'
                : 'gold',
            drawer: cashflowDrawer,
          },
        },
        { type: 'text', content: '.' },
      ],
    },
  ];

  if (slowItems.length > 0 || (showPeopleTab && state.payrollRun.status !== 'POSTED')) {
    const opsSegments: NarrativeParagraph['segments'] = [];
    if (slowItems.length > 0) {
      opsSegments.push(
        { type: 'text', content: 'Ada ' },
        {
          type: 'metric',
          metric: {
            id: 'metric-slow-skus',
            label: `${slowItems.length} produk mengendap lebih dari 21 hari`,
            hoverPreview: `Menahan modal kerja ${formatIdrCompact(tiedCapital)} — klik untuk rincian SKU`,
            tone: 'coral',
            drawer: slowSkusDrawer,
          },
        },
        { type: 'text', content: ' yang siap dicairkan pekan ini' },
      );
    }

    if (showPeopleTab && state.payrollRun.status !== 'POSTED') {
      opsSegments.push(
        {
          type: 'text',
          content:
            opsSegments.length > 0
              ? ', sementara tutup buku payroll masuk jendela '
              : 'Tutup buku payroll bulan ini masuk jendela ',
        },
        {
          type: 'metric',
          metric: {
            id: 'metric-payroll',
            label: `H-${state.payrollRun.daysUntilPayday}`,
            hoverPreview: `${state.payrollRun.staffCount} staf · Kelengkapan absensi ${state.payrollRun.attendanceCompletenessPct}%`,
            tone: 'gold',
            drawer: payrollDrawer,
          },
        },
        { type: 'text', content: '.' },
      );
    } else if (opsSegments.length > 0) {
      opsSegments.push({ type: 'text', content: '.' });
    }

    if (opsSegments.length > 0) {
      paragraphs.push({
        id: 'para-ops',
        pillarLabel: 'Stok & Tim Operasional',
        segments: opsSegments,
      });
    }
  }

  const drawerByFormula: Record<string, ContextualDrawerPayload> = {
    'growth.clearance_promo_campaign': slowSkusDrawer,
    'fin.cashflow_leak_radar': cashflowDrawer,
    'ops.payroll_auto_run': payrollDrawer,
  };

  const signals: EphemeralSignalItem[] = (
    activeSignals ?? derivePulseSignals(state)
  )
    .slice(0, 3)
    .map((sig) => ({
      id: sig.id,
      eventKey: getEventKeyForFormula(sig.formulaId),
      pillarTag: getPillarTagForFormula(sig.formulaId),
      tone: sig.tone,
      headline: sig.title,
      causeEffect: sig.causeEffect,
      formulaId: sig.formulaId,
      actionLabel: sig.actionLabel,
      detailDrawer: drawerByFormula[sig.formulaId],
    }));

  const guidedMissions: GuidedMissionItem[] = MASTER_FORMULAS.filter(
    (f) =>
      f.presets.includes(state.preset) &&
      (f.id === 'growth.clearance_promo_campaign' ||
        f.id === 'fin.hpp_margin_pricing' ||
        f.id === 'studio.commercial_image_pack' ||
        f.id === 'ops.payroll_auto_run'),
  )
    .slice(0, 3)
    .map((f) => {
      const tone: SemanticTone =
        f.pillar === 'vault'
          ? 'gold'
          : f.pillar === 'studio'
            ? 'cyan'
            : 'mint';
      return {
        id: `mission-${f.id}`,
        title: f.title,
        impactNote: f.outcomeSummary,
        formulaId: f.id,
        estimatedSeconds: estimateSecondsForFormula(f.id),
        tone,
      };
    });

  const formattedDate = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const monthlyRevenueEstimate = Math.max(185_000_000, totalIn * 3);
  const revenueComposition: RevenueCompositionSegment[] = [
    {
      id: 'hpp',
      label: 'HPP',
      sharePct: 33.8,
      nominalLabel: formatIdrCompact(monthlyRevenueEstimate * 0.338),
      sublabel: 'Bahan baku, kemasan & fee kanal',
      color: '#F2C16B',
      glowColor: 'rgba(242, 193, 107, 0.42)',
      drawer: hppDrawer,
    },
    {
      id: 'gaji',
      label: 'Gaji',
      sharePct: 19.2,
      nominalLabel: formatIdrCompact(monthlyRevenueEstimate * 0.192),
      sublabel: `${state.payrollRun.staffCount} staf · Lembur & komisi`,
      color: '#8FEAFF',
      glowColor: 'rgba(143, 234, 255, 0.42)',
      drawer: payrollDrawer,
    },
    {
      id: 'operasional',
      label: 'Operasional',
      sharePct: 18.6,
      nominalLabel: formatIdrCompact(monthlyRevenueEstimate * 0.186),
      sublabel: `${flaggedTx.length} pos iklan & logistik di atas batas`,
      color: '#FF7A8A',
      glowColor: 'rgba(255, 122, 138, 0.42)',
      drawer: cashflowDrawer,
    },
    {
      id: 'laba-bersih',
      label: 'Laba Bersih',
      sharePct: 28.4,
      nominalLabel: formatIdrCompact(monthlyRevenueEstimate * 0.284),
      sublabel: `Target sehat ${state.benchmarkMarginPct.toFixed(0)}%`,
      color: '#A8F0D6',
      glowColor: 'rgba(168, 240, 214, 0.44)',
      drawer: cashflowDrawer,
    },
  ];

  const studioShowcase: StudioShowcaseCard[] = [
    {
      id: 'showcase-amber-serum',
      title: 'Amber Serum',
      subtitle: 'Feed Kampanye',
      ratioLabel: '4:5',
      imageUrl: STUDIO_GENERATED_IMAGES.amberSerum,
      formulaId: 'studio.commercial_image_pack',
    },
    {
      id: 'showcase-botanical-mist',
      title: 'Botanical Mist',
      subtitle: 'Story & Reels',
      ratioLabel: '9:16',
      imageUrl: STUDIO_GENERATED_IMAGES.botanicalMist,
      formulaId: 'studio.commercial_image_pack',
    },
    {
      id: 'showcase-artisan-coffret',
      title: 'Artisan Coffret',
      subtitle: 'Katalog Gift Set',
      ratioLabel: '4:5',
      imageUrl: STUDIO_GENERATED_IMAGES.artisanCoffret,
      formulaId: 'studio.commercial_image_pack',
    },
  ];

  const marqueeItems: PulseMarqueeFormulaItem[] = [
    {
      id: 'mq-clearance',
      category: 'Stok',
      label: 'Promo Cuci Gudang · Diskon Aman 18%',
      tone: 'coral',
      formulaId: 'growth.clearance_promo_campaign',
    },
    {
      id: 'mq-hpp',
      category: 'Margin',
      label: 'Hitung HPP Anti-Boncos',
      tone: 'gold',
      formulaId: 'fin.hpp_margin_pricing',
    },
    {
      id: 'mq-studio',
      category: 'Studio',
      label: 'Cetak 3 Sudut Foto Menu',
      tone: 'cyan',
      formulaId: 'studio.commercial_image_pack',
    },
    {
      id: 'mq-cashleak',
      category: 'Kas',
      label: 'Audit Kebocoran Kas',
      tone: 'mint',
      formulaId: 'fin.cashflow_leak_radar',
    },
    ...(showPeopleTab
      ? [
          {
            id: 'mq-payroll',
            category: 'Tim',
            label: `Siapkan Payroll Otomatis · H-${state.payrollRun.daysUntilPayday}`,
            tone: 'gold' as const,
            formulaId: 'ops.payroll_auto_run',
          },
        ]
      : [
          {
            id: 'mq-bundle',
            category: 'Katalog',
            label: 'Rancang Paket Bundling Margin Tinggi',
            tone: 'mint' as const,
            formulaId: 'growth.smart_bundle_designer',
          },
        ]),
  ];

  // Cashflow daily trend series for CashflowTrendSparkline
  const cashflowTrend = buildCashflowTrendSeries(state.transactions, 7);

  // Stock capital composition (Fast-Moving #A8F0D6, Stabil #8FEAFF, Mengendap >21 Hari #FF7A8A)
  const fastSkus = state.catalogItems.filter((i) => i.stockStatus === 'Fast');
  const stableSkus = state.catalogItems.filter(
    (i) => i.stockStatus === 'Stabil' && i.daysIdle <= 21,
  );
  const slowSkusList = state.catalogItems.filter(
    (i) => i.stockStatus === 'Mengendap' || i.daysIdle > 21,
  );

  const fastCapital = fastSkus.reduce(
    (sum, item) => sum + getCatalogItemTiedCapital(item),
    0,
  );
  const stableCapital = stableSkus.reduce(
    (sum, item) => sum + getCatalogItemTiedCapital(item),
    0,
  );
  const slowCapital = slowSkusList.reduce(
    (sum, item) => sum + getCatalogItemTiedCapital(item),
    0,
  );
  const totalStockCapital = fastCapital + stableCapital + slowCapital;

  const stockComposition: RevenueCompositionSegment[] = [
    {
      id: 'stock-fast',
      label: 'Fast-Moving',
      sharePct:
        totalStockCapital > 0
          ? Number(((fastCapital / totalStockCapital) * 100).toFixed(1))
          : 0,
      nominalLabel: formatIdrCompact(fastCapital),
      sublabel: `${fastSkus.length} SKU perputaran cepat`,
      color: '#A8F0D6',
      glowColor: 'rgba(168, 240, 214, 0.42)',
      drawer: hppDrawer,
    },
    {
      id: 'stock-stabil',
      label: 'Stabil',
      sharePct:
        totalStockCapital > 0
          ? Number(((stableCapital / totalStockCapital) * 100).toFixed(1))
          : 0,
      nominalLabel: formatIdrCompact(stableCapital),
      sublabel: `${stableSkus.length} SKU ritme normal`,
      color: '#8FEAFF',
      glowColor: 'rgba(143, 234, 255, 0.42)',
      drawer: hppDrawer,
    },
    {
      id: 'stock-mengendap',
      label: 'Mengendap >21 Hari',
      sharePct:
        totalStockCapital > 0
          ? Number(((slowCapital / totalStockCapital) * 100).toFixed(1))
          : 0,
      nominalLabel: formatIdrCompact(slowCapital),
      sublabel: `${slowSkusList.length} SKU perlu cuci gudang`,
      color: '#FF7A8A',
      glowColor: 'rgba(255, 122, 138, 0.42)',
      drawer: slowSkusDrawer,
    },
  ];

  const fallbackThumbnails = [
    STUDIO_GENERATED_IMAGES.kaolinMask,
    STUDIO_GENERATED_IMAGES.chamomileBalm,
    STUDIO_GENERATED_IMAGES.cedarwoodOil,
  ];

  const stockPrioritySkus: PulseStockPrioritySku[] = [...state.catalogItems]
    .sort((a, b) => {
      const weight = (s: string) =>
        s === 'Mengendap' ? 0 : s === 'Stabil' ? 1 : 2;
      return weight(a.stockStatus) - weight(b.stockStatus) || b.daysIdle - a.daysIdle;
    })
    .slice(0, 3)
    .map((item, idx) => ({
      id: item.id,
      sku: item.sku,
      name: item.name,
      stockUnits: item.stockUnits,
      daysIdle: item.daysIdle,
      status: item.stockStatus,
      marginPct: getCatalogItemMarginPct(item),
      tiedCapitalLabel: formatIdrCompact(getCatalogItemTiedCapital(item)),
      healthPct:
        item.stockStatus === 'Mengendap'
          ? Math.max(16, 42 - Math.min(26, item.daysIdle - 20))
          : item.stockStatus === 'Fast'
            ? Math.min(96, 65 + Math.min(31, item.stockUnits))
            : Math.min(82, 48 + Math.min(34, Math.round(item.stockUnits * 0.7))),
      thumbnailUrl:
        item.thumbnailUrl ?? fallbackThumbnails[idx % fallbackThumbnails.length],
    }));

  // Team Operational Pulse Snapshot
  const totalStaff = state.staff.length;
  const presentCount = state.staff.filter(
    (m) => m.attendanceToday === 'Hadir',
  ).length;
  const lateOrLeaveCount = Math.max(0, totalStaff - presentCount);
  const attendancePct =
    totalStaff > 0 ? Math.round((presentCount / totalStaff) * 100) : 0;
  const avgProductivityScore =
    totalStaff > 0
      ? Math.round(
          state.staff.reduce((sum, m) => sum + m.productivityScore, 0) /
            totalStaff,
        )
      : 0;
  const totalOvertimeHours = state.staff.reduce(
    (sum, m) => sum + m.overtimeHours,
    0,
  );

  const teamPulse: PulseTeamSnapshot = {
    totalStaff,
    presentCount,
    lateOrLeaveCount,
    attendancePct,
    avgProductivityScore,
    totalOvertimeHours,
    payrollPeriodLabel: state.payrollRun.periodLabel,
    payrollStatus: state.payrollRun.status,
    daysUntilPayday: state.payrollRun.daysUntilPayday,
    totalNetPayLabel: formatIdr(state.payrollRun.totalNetPay),
    drawer: payrollDrawer,
  };

  return {
    workspaceName: state.brandDna.businessName,
    sectorLabel: `${state.brandDna.vertical} · ${state.brandDna.activeBranch}`,
    formattedDate,
    greeting: getTimeGreeting(),
    maturityStage: mapMaturityStage(state.maturityStage),
    dnaCompletenessPct: state.brandDna.paletteHex.length >= 3 ? 92 : 76,
    monthlyRevenueLabel: formatIdrCompact(monthlyRevenueEstimate),
    netMarginPctLabel: `${state.monthlyNetMarginPct.toFixed(1).replace('.', ',')}%`,
    paragraphs,
    revenueComposition,
    cashflowTrend,
    stockComposition,
    stockPrioritySkus,
    totalStockCapitalLabel: formatIdrCompact(totalStockCapital),
    teamPulse,
    studioShowcase,
    signals,
    marqueeItems,
    guidedMissions,
  };
}

/**
 * Entry page for /pulse (App Router compatible).
 * Loads the initial real-time Pulse snapshot and hands off interaction to PulseCanvasClient.
 */
export default function PulsePage() {
  const initialSnapshot = buildPulseSnapshotFromWorkspace(
    createInitialWorkspaceState(),
  );

  return <PulseCanvasClient snapshot={initialSnapshot} />;
}
