'use client';

import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Calculator,
  Camera,
  Megaphone,
  Package,
  Plus,
  Receipt,
  ShoppingBag,
  Sparkles,
  Store,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  STUDIO_GENERATED_IMAGES,
  formatIdr,
  formatIdrCompact,
  getCatalogItemMarginPct,
  getCatalogItemTiedCapital,
  getCatalogItemTotalHpp,
  getSlowMovingItems,
} from '../../data/masterFormulaRegistry';
import { useAsyncMission } from '../../providers/AsyncMissionProvider';
import { useWorkspaceData } from '../../providers/WorkspaceDataProvider';
import type {
  CatalogItem,
  StockVelocityStatus,
} from '../../types/formula-ui.types';
import type { ContextualDrawerPayload } from '../../types/pulse.types';
import {
  buildCashflowTrendSeries,
  type DonutSegmentInput,
} from '../../utils/visualsMath';
import { ContextualSlideDrawer } from '../pulse/ContextualSlideDrawer';
import {
  LiveStatusBeacon,
  SemanticIconTile,
  TelemetryKpiCard,
  type CommercialTone,
} from '../ui/commercial';
import { AmbientAuroraBackdrop } from '../visuals/AmbientAuroraBackdrop';
import { CashflowTrendSparkline } from '../visuals/CashflowTrendSparkline';
import { InteractiveDonutChart } from '../visuals/InteractiveDonutChart';
import {
  VelocityStatusBar,
  type VelocityBarTone,
} from '../visuals/VelocityStatusBar';

type VaultTab = 'cashflow' | 'catalog';

const COA_OPTIONS = [
  'Pendapatan Produk',
  'Pendapatan B2B',
  'Bahan Baku & Kemasan',
  'Pemasaran & Iklan',
  'Logistik & Fulfilment',
  'Operasional & Utilitas',
];

const COA_PALETTE: ReadonlyArray<{ color: string; glow: string }> = [
  { color: '#F2C16B', glow: 'rgba(242, 193, 107, 0.35)' },
  { color: '#FF7A8A', glow: 'rgba(255, 122, 138, 0.35)' },
  { color: '#8FEAFF', glow: 'rgba(143, 234, 255, 0.35)' },
  { color: '#A8F0D6', glow: 'rgba(168, 240, 214, 0.35)' },
  { color: '#C4B5FD', glow: 'rgba(196, 181, 253, 0.35)' },
];

const FALLBACK_SKU_IMAGES: readonly string[] = [
  STUDIO_GENERATED_IMAGES.amberSerum,
  STUDIO_GENERATED_IMAGES.botanicalMist,
  STUDIO_GENERATED_IMAGES.artisanCoffret,
  STUDIO_GENERATED_IMAGES.kaolinMask,
  STUDIO_GENERATED_IMAGES.chamomileBalm,
  STUDIO_GENERATED_IMAGES.cedarwoodOil,
];

function getSkuVelocityMeta(status: StockVelocityStatus): {
  pct: number;
  tone: VelocityBarTone;
  textClass: string;
  label: string;
} {
  if (status === 'Fast') {
    return {
      pct: 92,
      tone: 'mint',
      textClass: 'text-[#A8F0D6]',
      label: 'Fast',
    };
  }
  if (status === 'Stabil') {
    return {
      pct: 64,
      tone: 'cyan',
      textClass: 'text-[#8FEAFF]',
      label: 'Stabil',
    };
  }
  return {
    pct: 28,
    tone: 'coral',
    textClass: 'text-[#FF7A8A]',
    label: 'Mengendap',
  };
}

function resolveTransactionCategoryMeta(
  coa: string,
  title: string,
  type: 'IN' | 'OUT',
  source?: string,
): { icon: LucideIcon; tone: CommercialTone } {
  const haystack = `${coa} ${title}`.toLowerCase();
  if (source === 'PAYROLL' || haystack.includes('gaji') || haystack.includes('payroll') || haystack.includes('tim')) {
    return { icon: Users, tone: 'cyan' };
  }
  if (haystack.includes('delivery') || haystack.includes('logistik') || haystack.includes('fulfilment') || haystack.includes('kurir')) {
    return { icon: Truck, tone: 'gold' };
  }
  if (haystack.includes('bahan') || haystack.includes('kemasan') || haystack.includes('stok') || haystack.includes('botol')) {
    return { icon: Boxes, tone: 'gold' };
  }
  if (haystack.includes('iklan') || haystack.includes('pemasaran') || haystack.includes('ads') || haystack.includes('promo')) {
    return { icon: Megaphone, tone: 'coral' };
  }
  if (haystack.includes('utilitas') || haystack.includes('listrik') || haystack.includes('operasional') || haystack.includes('sewa')) {
    return { icon: Zap, tone: 'coral' };
  }
  if (type === 'IN') {
    if (haystack.includes('b2b') || haystack.includes('grosir') || haystack.includes('reseller')) {
      return { icon: Store, tone: 'cyan' };
    }
    return { icon: ShoppingBag, tone: 'mint' };
  }
  return { icon: Receipt, tone: 'neutral' };
}

function CatalogThumbnail({
  src,
  alt,
}: {
  src: string;
  alt: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        aria-label={alt}
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br from-[#1B294A] to-[#10182D] text-[#A8F0D6]"
      >
        <Package className="h-5 w-5" />
      </div>
    );
  }

  return (
    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-white/12 bg-[#10182D] shadow-sm">
      <img
        src={src}
        alt={alt}
        width={56}
        height={56}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
      />
    </div>
  );
}

export const VaultSpace: React.FC = () => {
  const {
    state,
    financialAccounts,
    openDrawer,
    addCashTransaction,
    addCatalogItem,
  } = useWorkspaceData();
  const { openMission } = useAsyncMission();
  const prefersReducedMotion = useReducedMotion();

  const coaOptions = useMemo(() => {
    if (financialAccounts.length > 0) {
      return financialAccounts.map((a) => a.name);
    }
    return COA_OPTIONS;
  }, [financialAccounts]);

  const [activeTab, setActiveTab] = useState<VaultTab>('cashflow');
  const [selectedCoa, setSelectedCoa] = useState<string>('ALL');
  const [selectedStockStatus, setSelectedStockStatus] = useState<
    'ALL' | StockVelocityStatus
  >('ALL');
  const [activeSkuDrawer, setActiveSkuDrawer] =
    useState<ContextualDrawerPayload | null>(null);
  const [showQuickForm, setShowQuickForm] = useState(false);
  const [showCatalogForm, setShowCatalogForm] = useState(false);

  const [txType, setTxType] = useState<'IN' | 'OUT'>('OUT');
  const [txTitle, setTxTitle] = useState('');
  const [txCoa, setTxCoa] = useState(COA_OPTIONS[2]);
  const [txAmount, setTxAmount] = useState('');

  const [itemName, setItemName] = useState('');
  const [itemSku, setItemSku] = useState('');
  const [itemCategory, setItemCategory] = useState('Produk Utama');
  const [itemPrice, setItemPrice] = useState('');
  const [itemCost, setItemCost] = useState('');
  const [itemStock, setItemStock] = useState('25');

  const slowItems = useMemo(
    () => getSlowMovingItems(state.catalogItems),
    [state.catalogItems],
  );
  const tiedCapital = useMemo(
    () =>
      slowItems.reduce((sum, item) => sum + getCatalogItemTiedCapital(item), 0),
    [slowItems],
  );

  const runningFlow = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    for (const tx of state.transactions) {
      if (tx.type === 'IN') totalIn += tx.amount;
      else totalOut += tx.amount;
    }
    return {
      totalIn,
      totalOut,
      netProfit: totalIn - totalOut,
    };
  }, [state.transactions]);

  const cashflowTrend = useMemo(
    () => buildCashflowTrendSeries(state.transactions, 7),
    [state.transactions],
  );

  const coaExpenseSegments = useMemo<DonutSegmentInput[]>(() => {
    const totals = new Map<string, { amount: number; count: number }>();
    for (const tx of state.transactions) {
      if (tx.type !== 'OUT') continue;
      const prev = totals.get(tx.coa) ?? { amount: 0, count: 0 };
      prev.amount += tx.amount;
      prev.count += 1;
      totals.set(tx.coa, prev);
    }

    const sorted = Array.from(totals.entries())
      .sort((a, b) => b[1].amount - a[1].amount)
      .slice(0, 5);

    if (sorted.length === 0) {
      return [
        {
          id: 'empty-coa',
          label: 'Belum ada pengeluaran',
          value: 1,
          displayValue: 'Rp0',
          sublabel: 'Catat transaksi keluar untuk melihat sebaran COA',
          color: '#6F82A6',
        },
      ];
    }

    return sorted.map(([coa, data], idx) => {
      const palette = COA_PALETTE[idx % COA_PALETTE.length];
      return {
        id: coa,
        label: coa,
        value: data.amount,
        displayValue: formatIdrCompact(data.amount),
        sublabel: `${data.count} transaksi keluar`,
        color: palette.color,
        glowColor: palette.glow,
      };
    });
  }, [state.transactions]);

  const stockVelocitySegments = useMemo<DonutSegmentInput[]>(() => {
    const buckets: Record<
      StockVelocityStatus,
      { count: number; capital: number; units: number }
    > = {
      Fast: { count: 0, capital: 0, units: 0 },
      Stabil: { count: 0, capital: 0, units: 0 },
      Mengendap: { count: 0, capital: 0, units: 0 },
    };

    for (const item of state.catalogItems) {
      const cap = getCatalogItemTiedCapital(item);
      buckets[item.stockStatus].count += 1;
      buckets[item.stockStatus].capital += cap;
      buckets[item.stockStatus].units += item.stockUnits;
    }

    if (state.catalogItems.length === 0) {
      return [
        {
          id: 'empty-stock',
          label: 'Belum ada SKU',
          value: 1,
          displayValue: '0 SKU',
          sublabel: 'Tambahkan item katalog untuk memantau kecepatan stok',
          color: '#6F82A6',
        },
      ];
    }

    return [
      {
        id: 'Fast',
        label: 'Fast-Moving',
        value: Math.max(buckets.Fast.capital, buckets.Fast.count > 0 ? 1 : 0),
        displayValue: formatIdrCompact(buckets.Fast.capital),
        sublabel: `${buckets.Fast.count} SKU · ${buckets.Fast.units} unit`,
        color: '#A8F0D6',
        glowColor: 'rgba(168, 240, 214, 0.35)',
      },
      {
        id: 'Stabil',
        label: 'Stabil',
        value: Math.max(
          buckets.Stabil.capital,
          buckets.Stabil.count > 0 ? 1 : 0,
        ),
        displayValue: formatIdrCompact(buckets.Stabil.capital),
        sublabel: `${buckets.Stabil.count} SKU · ${buckets.Stabil.units} unit`,
        color: '#8FEAFF',
        glowColor: 'rgba(143, 234, 255, 0.35)',
      },
      {
        id: 'Mengendap',
        label: 'Mengendap (>21 hr)',
        value: Math.max(
          buckets.Mengendap.capital,
          buckets.Mengendap.count > 0 ? 1 : 0,
        ),
        displayValue: formatIdrCompact(buckets.Mengendap.capital),
        sublabel: `${buckets.Mengendap.count} SKU · ${buckets.Mengendap.units} unit`,
        color: '#FF7A8A',
        glowColor: 'rgba(255, 122, 138, 0.38)',
      },
    ];
  }, [state.catalogItems]);

  const totalCatalogCapital = useMemo(
    () =>
      state.catalogItems.reduce(
        (sum, item) => sum + getCatalogItemTiedCapital(item),
        0,
      ),
    [state.catalogItems],
  );

  const coaList = useMemo(() => {
    const unique = Array.from(new Set(state.transactions.map((t) => t.coa)));
    return ['ALL', ...unique];
  }, [state.transactions]);

  const groupedTransactions = useMemo(() => {
    const filtered = state.transactions.filter(
      (tx) => selectedCoa === 'ALL' || tx.coa === selectedCoa,
    );
    const groups: Record<string, typeof filtered> = {};
    for (const tx of filtered) {
      if (!groups[tx.date]) groups[tx.date] = [];
      groups[tx.date].push(tx);
    }
    return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a));
  }, [state.transactions, selectedCoa]);

  const filteredCatalogItems = useMemo(() => {
    if (selectedStockStatus === 'ALL') return state.catalogItems;
    return state.catalogItems.filter(
      (item) => item.stockStatus === selectedStockStatus,
    );
  }, [state.catalogItems, selectedStockStatus]);

  const handleOpenCatalogSkuDrawer = (item: CatalogItem, idx: number) => {
    const hpp = getCatalogItemTotalHpp(item);
    const margin = getCatalogItemMarginPct(item);
    const tied = getCatalogItemTiedCapital(item);
    const thumb =
      item.thumbnailUrl ||
      FALLBACK_SKU_IMAGES[idx % FALLBACK_SKU_IMAGES.length];

    setActiveSkuDrawer({
      id: `sku-${item.id}`,
      eyebrow: `${item.sku} · ${item.category}`,
      title: item.name,
      summary: `${item.bomNote || 'Rincian struktur HPP per unit siap dievaluasi sebelum menyusun promo atau materi foto katalog.'} Tersisa ${item.stockUnits} unit (${item.stockStatus}, mengendap ${item.daysIdle} hari).`,
      highlightMetric: {
        label: `Margin Bersih per Unit (Harga Jual ${formatIdr(item.sellingPrice)})`,
        value: `${margin}%`,
        tone: margin >= 30 ? 'mint' : margin >= 24 ? 'gold' : 'coral',
      },
      rows: [
        {
          id: 'hpp-materials',
          primary: 'Bahan Baku Utama',
          secondary: 'Komponen resep / material inti per unit',
          metric: formatIdr(item.hppBreakdown.materials),
          tone: 'neutral',
          thumbnailUrl: thumb,
          thumbnailAlt: item.name,
        },
        {
          id: 'hpp-packaging',
          primary: 'Kemasan & Label',
          secondary: 'Botol, box, seal, dan cetak stiker',
          metric: formatIdr(item.hppBreakdown.packaging),
          tone: 'neutral',
        },
        {
          id: 'hpp-overhead',
          primary: 'Alokasi Overhead Produksi',
          secondary: 'Listrik, utilitas, dan tenaga kerja langsung',
          metric: formatIdr(item.hppBreakdown.overhead),
          tone: 'neutral',
        },
        {
          id: 'hpp-channel',
          primary: 'Fee Kanal & Marketplace',
          secondary: 'Potongan platform, MDR, dan biaya admin',
          metric: formatIdr(item.hppBreakdown.channelFee),
          tone: 'gold',
        },
        {
          id: 'hpp-total',
          primary: 'Total HPP per Unit',
          secondary: `Modal stok saat ini ${formatIdr(tied)} (${item.stockUnits} unit)`,
          metric: formatIdr(hpp),
          tone: item.stockStatus === 'Mengendap' ? 'coral' : 'mint',
        },
      ],
      escalateFormula: {
        formulaId: 'fin.hpp_margin_pricing',
        buttonLabel: 'Optimasi Harga & HPP',
        helperText:
          'Jalankan simulasi harga jual & batas diskon aman berbasis HPP nyata SKU ini.',
      },
      secondaryFormula: {
        formulaId: 'studio.commercial_image_pack',
        buttonLabel: 'Buat Foto Produk Komersial',
      },
    });
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(txAmount.replace(/[^\d]/g, ''));
    if (!txTitle.trim() || !Number.isFinite(numeric) || numeric <= 0) return;

    addCashTransaction({
      title: txTitle.trim(),
      coa: txCoa,
      type: txType,
      amount: numeric,
    });
    setTxTitle('');
    setTxAmount('');
    setShowQuickForm(false);
  };

  const handleQuickAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(itemPrice.replace(/[^\d]/g, ''));
    const cost = Number(itemCost.replace(/[^\d]/g, ''));
    const stock = Number(itemStock.replace(/[^\d]/g, '')) || 0;
    if (!itemName.trim() || !Number.isFinite(price) || price <= 0) return;

    addCatalogItem({
      name: itemName.trim(),
      sku: itemSku.trim(),
      category: itemCategory.trim(),
      sellingPrice: price,
      materialsCost:
        Number.isFinite(cost) && cost >= 0 ? cost : Math.round(price * 0.45),
      stockUnits: stock,
    });
    setItemName('');
    setItemSku('');
    setItemPrice('');
    setItemCost('');
    setItemStock('25');
    setShowCatalogForm(false);
  };

  return (
    <div className="relative overflow-x-clip">
      <AmbientAuroraBackdrop accent="gold-cyan" />
      <main className="relative z-10 mx-auto w-full max-w-[1240px] space-y-6 px-4 pb-24 pt-6 sm:px-6 md:px-8 md:pt-8">
        {/* ================================================================ */}
        {/* 1. COMPACT COMMERCIAL HEADER + 3 TELEMETRY KPI CARDS            */}
        {/* ================================================================ */}
        <section className="space-y-5">
          <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#16203A]/75 px-5 py-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <LiveStatusBeacon
                  label="Sinkronisasi Buku Kas & HPP"
                  tone="mint"
                  compact
                />
                <span className="text-[11px] font-medium text-[#8DA0C1]">
                  {state.brandDna.activeBranch} · {state.transactions.length} Transaksi · {state.catalogItems.length} SKU
                </span>
              </div>
              <h1 className="font-display text-2xl font-medium text-[#F4F7FC] sm:text-3xl">
                Arus Kas, Margin &amp; Katalog
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openMission('fin.hpp_margin_pricing')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-[#10182D]/70 px-3.5 py-2 text-xs font-medium text-[#8FEAFF] transition-colors hover:border-[#8FEAFF]/45 hover:text-white"
              >
                <Calculator className="h-3.5 w-3.5" />
                <span>Hitung HPP</span>
              </button>
              <button
                type="button"
                onClick={() => openMission('fin.cashflow_leak_radar')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#A8F0D6] px-3.5 py-2 text-xs font-semibold text-[#10182D] transition-colors hover:bg-[#8FEAFF]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Audit Kas</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TelemetryKpiCard
              label="Kas Tersedia"
              value={state.cashBalance}
              format="idr"
              icon={Wallet}
              tone="mint"
              trendLabel={`+${formatIdrCompact(runningFlow.totalIn)}`}
              trendDirection="up"
              sublabel="Sinkron payroll & jurnal harian"
              sparklineData={cashflowTrend.map((p) => p.inflow)}
            />

            <TelemetryKpiCard
              label="Laba Bersih Berjalan"
              value={runningFlow.netProfit}
              format="idr"
              icon={TrendingUp}
              tone={runningFlow.netProfit >= 0 ? 'cyan' : 'coral'}
              trendLabel={`Margin ${state.monthlyNetMarginPct.toFixed(1).replace('.', ',')}%`}
              trendDirection={
                state.monthlyNetMarginPct >= state.benchmarkMarginPct
                  ? 'up'
                  : 'down'
              }
              sublabel={`Benchmark ${state.benchmarkMarginPct}%`}
              sparklineData={cashflowTrend.map((p) => p.net)}
            />

            <TelemetryKpiCard
              label="Modal Tertahan Stok"
              value={tiedCapital}
              format="idr"
              icon={Package}
              tone={slowItems.length > 0 ? 'coral' : 'mint'}
              trendLabel={`${slowItems.length} SKU > 21 hr`}
              trendDirection={slowItems.length > 0 ? 'down' : 'up'}
              sublabel="Klik untuk inspeksi SKU mengendap"
              sparklineData={[
                Math.round(tiedCapital * 0.85),
                Math.round(tiedCapital * 0.92),
                Math.round(tiedCapital * 0.96),
                tiedCapital,
              ]}
              onClick={() => openDrawer({ type: 'slow_skus' })}
            />
          </div>
        </section>

        {/* ================================================================ */}
        {/* 2. 2-COLUMN VISUAL ANALYTICS STRIP (SPARKLINE + INTERACTIVE DONUT) */}
        {/* ================================================================ */}
        <section
          aria-label="Visualisasi arus kas dan komposisi vault"
          className="mt-8 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12"
        >
          <div className="lg:col-span-6">
            <CashflowTrendSparkline
              title="Tren Arus Kas 7 Periode Terakhir"
              subtitle="Arahkan kursor atau ketuk titik tanggal untuk melihat rincian masuk, keluar, dan profit bersih."
              data={cashflowTrend}
            />
          </div>

          <div className="lg:col-span-6">
            {activeTab === 'cashflow' ? (
              <InteractiveDonutChart
                key="vault-donut-coa"
                title="Distribusi Pengeluaran COA"
                subtitle="Klik segmen pos biaya untuk memfilter buku kas harian di bawah."
                segments={coaExpenseSegments}
                defaultCenterLabel="Total Keluar"
                defaultCenterValue={formatIdrCompact(runningFlow.totalOut)}
                defaultCenterSublabel={`${state.transactions.filter((t) => t.type === 'OUT').length} transaksi keluar`}
                selectedSegmentId={
                  selectedCoa === 'ALL' ? null : selectedCoa
                }
                onSelectSegment={(seg) => {
                  if (seg.id === 'empty-coa') return;
                  setSelectedCoa((prev) => (prev === seg.id ? 'ALL' : seg.id));
                }}
                footerHint={
                  selectedCoa === 'ALL'
                    ? 'Klik salah satu pos COA di lingkaran atau legenda untuk menyaring transaksi.'
                    : `Filter aktif: ${selectedCoa} · Klik lagi untuk menampilkan semua pos.`
                }
              />
            ) : (
              <InteractiveDonutChart
                key="vault-donut-stock"
                title="Distribusi Kecepatan Stok"
                subtitle="Proporsi modal stok berdasarkan kecepatan perputaran SKU."
                segments={stockVelocitySegments}
                defaultCenterLabel="Total Modal Stok"
                defaultCenterValue={formatIdrCompact(totalCatalogCapital)}
                defaultCenterSublabel={`${state.catalogItems.length} SKU aktif`}
                selectedSegmentId={
                  selectedStockStatus === 'ALL' ? null : selectedStockStatus
                }
                onSelectSegment={(seg) => {
                  if (
                    seg.id !== 'Fast' &&
                    seg.id !== 'Stabil' &&
                    seg.id !== 'Mengendap'
                  ) {
                    return;
                  }
                  const nextStatus: StockVelocityStatus = seg.id;
                  setSelectedStockStatus((prev) =>
                    prev === nextStatus ? 'ALL' : nextStatus,
                  );
                }}
                footerHint={
                  selectedStockStatus === 'ALL'
                    ? 'Klik segmen Fast-Moving, Stabil, atau Mengendap untuk menyaring katalog di bawah.'
                    : `Filter kecepatan aktif: ${selectedStockStatus} · Klik lagi untuk menampilkan semua SKU.`
                }
              />
            )}
          </div>
        </section>

        {/* ================================================================ */}
        {/* 3. ICON-FIRST DUAL-MODE SWITCHER                                */}
        {/* ================================================================ */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-3">
          <div className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#16203A]/80 p-1">
            {(
              [
                { id: 'cashflow', label: 'Arus Kas & Profit', icon: Wallet },
                { id: 'catalog', label: 'Katalog & Stok', icon: Package },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? 'text-[#10182D]'
                      : 'text-[#9DB0CE] hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="vault-subtab-pill"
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

          {activeTab === 'cashflow' ? (
            <button
              type="button"
              onClick={() => setShowQuickForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#A8F0D6]/25 bg-[#16203A]/75 px-3.5 py-2 text-xs font-semibold text-[#A8F0D6] transition-colors hover:border-[#A8F0D6]/55 hover:bg-[#1B2848]"
            >
              {showQuickForm ? (
                <>
                  <X className="h-3.5 w-3.5" />
                  <span>Tutup Form</span>
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  <span>Catat Kas Cepat</span>
                </>
              )}
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowCatalogForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#A8F0D6]/25 bg-[#16203A]/75 px-3.5 py-2 text-xs font-semibold text-[#A8F0D6] transition-colors hover:border-[#A8F0D6]/55 hover:bg-[#1B2848]"
              >
                {showCatalogForm ? (
                  <>
                    <X className="h-3.5 w-3.5" />
                    <span>Tutup Form</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    <span>Tambah Item</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => openMission('fin.hpp_margin_pricing')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#8FEAFF]/25 bg-[#16203A]/75 px-3.5 py-2 text-xs font-medium text-[#8FEAFF] transition-colors hover:border-[#A8F0D6]/50 hover:text-[#A8F0D6]"
              >
                <Calculator className="h-3.5 w-3.5" />
                <span>Optimasi HPP</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* ================================================================ */}
        {/* MODE A: ARUS KAS & PROFIT                                       */}
        {/* ================================================================ */}
        {activeTab === 'cashflow' && (
          <section className="mt-6 space-y-6">
            {/* Quick cash entry form */}
            {showQuickForm && (
              <form
                onSubmit={handleQuickAdd}
                className="grid gap-4 rounded-xl border border-[#A8F0D6]/16 bg-[#16203A] p-5 sm:grid-cols-12"
              >
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-[#A5B4CF]">
                    Arus
                  </label>
                  <div className="mt-1.5 flex gap-1">
                    {(['IN', 'OUT'] as const).map((dir) => (
                      <button
                        key={dir}
                        type="button"
                        onClick={() => setTxType(dir)}
                        className={`flex-1 rounded-md border py-2 text-xs font-medium ${
                          txType === dir
                            ? dir === 'IN'
                              ? 'border-[#A8F0D6]/50 bg-[#A8F0D6]/15 text-[#A8F0D6]'
                              : 'border-[#FF7A8A]/50 bg-[#FF7A8A]/15 text-[#FF7A8A]'
                            : 'border-[#A8F0D6]/12 bg-[#10182D] text-[#6F82A6]'
                        }`}
                      >
                        {dir === 'IN' ? 'Masuk' : 'Keluar'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="sm:col-span-4">
                  <label
                    htmlFor="tx-title"
                    className="block text-[11px] text-[#A5B4CF]"
                  >
                    Keterangan Transaksi
                  </label>
                  <input
                    id="tx-title"
                    type="text"
                    required
                    value={txTitle}
                    onChange={(e) => setTxTitle(e.target.value)}
                    placeholder="Contoh: Pembelian botol kaca 500 pcs"
                    className="mt-1.5 w-full rounded-lg border border-[#A8F0D6]/14 bg-[#10182D] px-3 py-2 text-xs text-[#F4F7FC] placeholder-[#6F82A6] focus:border-[#8FEAFF] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label
                    htmlFor="tx-coa"
                    className="block text-[11px] text-[#A5B4CF]"
                  >
                    Pos COA
                  </label>
                  <select
                    id="tx-coa"
                    value={txCoa}
                    onChange={(e) => setTxCoa(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#A8F0D6]/14 bg-[#10182D] px-3 py-2 text-xs text-[#F4F7FC] focus:border-[#8FEAFF] focus:outline-none"
                  >
                    {coaOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label
                    htmlFor="tx-amount"
                    className="block text-[11px] text-[#A5B4CF]"
                  >
                    Nominal (Rp)
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      id="tx-amount"
                      type="number"
                      min={1000}
                      required
                      value={txAmount}
                      onChange={(e) => setTxAmount(e.target.value)}
                      placeholder="2500000"
                      className="w-full rounded-lg border border-[#A8F0D6]/14 bg-[#10182D] px-3 py-2 text-xs tabular-nums text-[#F4F7FC] placeholder-[#6F82A6] focus:border-[#8FEAFF] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="shrink-0 rounded-lg bg-[#A8F0D6] px-4 py-2 text-xs font-semibold text-[#10182D] hover:bg-[#8FEAFF]"
                    >
                      Simpan
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Unboxed COA text filter */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                {coaList.map((coa) => {
                  const active = selectedCoa === coa;
                  return (
                    <button
                      key={coa}
                      type="button"
                      onClick={() => setSelectedCoa(coa)}
                      className={`transition-colors ${
                        active
                          ? 'font-medium text-[#A8F0D6] underline underline-offset-4'
                          : 'text-[#6F82A6] hover:text-[#D6E1F5]'
                      }`}
                    >
                      {coa === 'ALL' ? 'Semua Pos COA' : coa}
                    </button>
                  );
                })}
              </div>
              {selectedCoa !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setSelectedCoa('ALL')}
                  className="text-xs text-[#8FEAFF] transition-colors hover:text-[#A8F0D6]"
                >
                  Reset filter COA ×
                </button>
              )}
            </div>

            {/* Daily grouped borderless ledger */}
            <div className="space-y-8">
              {groupedTransactions.length === 0 && (
                <div className="rounded-xl border border-[#A8F0D6]/12 bg-[#16203A]/40 py-10 text-center">
                  <p className="text-sm text-[#D6E1F5]">
                    {selectedCoa !== 'ALL'
                      ? `Belum ada transaksi pada pos ${selectedCoa}.`
                      : 'Belum ada catatan arus kas pada workspace ini.'}
                  </p>
                  <p className="mt-1 text-xs text-[#6F82A6]">
                    Catat transaksi pemasukan atau pengeluaran pertama Anda —
                    seluruh saldo &amp; margin dihitung otomatis dari database.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowQuickForm(true)}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#A8F0D6] px-4 py-2 text-xs font-semibold text-[#10182D] hover:bg-[#8FEAFF]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Catat Transaksi Pertama</span>
                  </button>
                </div>
              )}
              {groupedTransactions.map(([date, txs]) => (
                <div key={date} className="space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] tabular-nums text-[#8DA0C1]">
                    {date}
                  </p>
                  <div className="space-y-2.5">
                    {txs.map((tx) => {
                      const overBenchmark =
                        tx.type === 'OUT' &&
                        typeof tx.benchmarkLimit === 'number' &&
                        tx.amount > tx.benchmarkLimit;
                      const catMeta = resolveTransactionCategoryMeta(
                        tx.coa,
                        tx.title,
                        tx.type,
                        tx.source,
                      );

                      return (
                        <div
                          key={tx.id}
                          className="group flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#16203A]/75 px-4 py-3.5 backdrop-blur-md transition-colors hover:border-white/20 hover:bg-[#1A2645]/85 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 items-center gap-3.5">
                            <SemanticIconTile
                              icon={catMeta.icon}
                              tone={overBenchmark ? 'coral' : catMeta.tone}
                              size="md"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[#F4F7FC]">
                                {tx.title}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#8DA0C1]">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                    tx.type === 'IN'
                                      ? 'border-[#A8F0D6]/30 bg-[#A8F0D6]/10 text-[#A8F0D6]'
                                      : 'border-[#FF7A8A]/30 bg-[#FF7A8A]/10 text-[#FF7A8A]'
                                  }`}
                                >
                                  {tx.type === 'IN' ? (
                                    <ArrowDownLeft className="h-3 w-3" />
                                  ) : (
                                    <ArrowUpRight className="h-3 w-3" />
                                  )}
                                  {tx.type === 'IN' ? 'MASUK' : 'KELUAR'}
                                </span>
                                <span className="truncate text-[#A9B7D0]">
                                  {tx.coa}
                                </span>
                                {overBenchmark && (
                                  <span className="rounded-md border border-[#FF7A8A]/35 bg-[#FF7A8A]/10 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-[#FF7A8A]">
                                    Di atas batas {formatIdr(tx.benchmarkLimit ?? 0)}
                                  </span>
                                )}
                                {tx.source === 'PAYROLL' && (
                                  <span className="rounded-md border border-[#8FEAFF]/30 bg-[#8FEAFF]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#8FEAFF]">
                                    Payroll Auto
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div
                            className={`shrink-0 pl-[54px] text-base font-semibold tabular-nums sm:pl-0 sm:text-right ${
                              tx.type === 'IN'
                                ? 'text-[#A8F0D6]'
                                : overBenchmark
                                  ? 'text-[#FF7A8A]'
                                  : 'text-[#F4F7FC]'
                            }`}
                          >
                            {tx.type === 'IN' ? '+' : '-'}
                            {formatIdr(tx.amount)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ================================================================ */}
        {/* MODE B: KATALOG & STOK                                          */}
        {/* ================================================================ */}
        {activeTab === 'catalog' && (
          <section className="mt-6 space-y-6">
            {showCatalogForm && (
              <form
                onSubmit={handleQuickAddItem}
                className="grid gap-4 rounded-xl border border-[#A8F0D6]/16 bg-[#16203A] p-5 sm:grid-cols-12"
              >
                <div className="sm:col-span-4">
                  <label
                    htmlFor="catalog-item-name"
                    className="block text-[11px] text-[#A5B4CF]"
                  >
                    Nama Produk / Menu
                  </label>
                  <input
                    id="catalog-item-name"
                    type="text"
                    required
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder="Contoh: Cold Brew Arabica 500ml"
                    className="mt-1.5 w-full rounded-lg border border-[#A8F0D6]/14 bg-[#10182D] px-3 py-2 text-xs text-[#F4F7FC] placeholder-[#6F82A6] focus:border-[#8FEAFF] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="catalog-item-sku"
                    className="block text-[11px] text-[#A5B4CF]"
                  >
                    Kode SKU
                  </label>
                  <input
                    id="catalog-item-sku"
                    type="text"
                    value={itemSku}
                    onChange={(e) => setItemSku(e.target.value)}
                    placeholder="CB-500"
                    className="mt-1.5 w-full rounded-lg border border-[#A8F0D6]/14 bg-[#10182D] px-3 py-2 text-xs text-[#F4F7FC] placeholder-[#6F82A6] focus:border-[#8FEAFF] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="catalog-item-price"
                    className="block text-[11px] text-[#A5B4CF]"
                  >
                    Harga Jual (Rp)
                  </label>
                  <input
                    id="catalog-item-price"
                    type="number"
                    min={1000}
                    required
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                    placeholder="65000"
                    className="mt-1.5 w-full rounded-lg border border-[#A8F0D6]/14 bg-[#10182D] px-3 py-2 text-xs tabular-nums text-[#F4F7FC] focus:border-[#8FEAFF] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="catalog-item-cost"
                    className="block text-[11px] text-[#A5B4CF]"
                  >
                    Modal Bahan (Rp)
                  </label>
                  <input
                    id="catalog-item-cost"
                    type="number"
                    min={0}
                    required
                    value={itemCost}
                    onChange={(e) => setItemCost(e.target.value)}
                    placeholder="28000"
                    className="mt-1.5 w-full rounded-lg border border-[#A8F0D6]/14 bg-[#10182D] px-3 py-2 text-xs tabular-nums text-[#F4F7FC] focus:border-[#8FEAFF] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="catalog-item-stock"
                    className="block text-[11px] text-[#A5B4CF]"
                  >
                    Stok Awal
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      id="catalog-item-stock"
                      type="number"
                      min={0}
                      value={itemStock}
                      onChange={(e) => setItemStock(e.target.value)}
                      className="w-full rounded-lg border border-[#A8F0D6]/14 bg-[#10182D] px-3 py-2 text-xs tabular-nums text-[#F4F7FC] focus:border-[#8FEAFF] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="shrink-0 rounded-lg bg-[#A8F0D6] px-3.5 py-2 text-xs font-semibold text-[#10182D] hover:bg-[#8FEAFF]"
                    >
                      Simpan
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Velocity filter row synced with donut */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                {(
                  [
                    { id: 'ALL', label: `Semua SKU (${state.catalogItems.length})` },
                    { id: 'Fast', label: 'Fast-Moving' },
                    { id: 'Stabil', label: 'Stabil' },
                    { id: 'Mengendap', label: 'Mengendap' },
                  ] as const
                ).map((opt) => {
                  const active = selectedStockStatus === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedStockStatus(opt.id)}
                      className={`transition-colors ${
                        active
                          ? 'font-medium text-[#A8F0D6] underline underline-offset-4'
                          : 'text-[#6F82A6] hover:text-[#D6E1F5]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <span className="text-xs tabular-nums text-[#6F82A6]">
                Klik SKU untuk bedah HPP &amp; foto produk
              </span>
            </div>

            <div className="space-y-3">
              {filteredCatalogItems.length === 0 && (
                <div className="rounded-2xl border border-white/10 bg-[#16203A]/55 py-10 text-center">
                  <p className="text-sm font-medium text-[#D6E1F5]">
                    {selectedStockStatus !== 'ALL'
                      ? `Tidak ada SKU dengan status ${selectedStockStatus}.`
                      : 'Belum ada SKU tersimpan di katalog workspace ini.'}
                  </p>
                  <p className="mt-1 text-xs text-[#8DA0C1]">
                    Tambahkan SKU pertama untuk memantau HPP, margin, dan stok.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowCatalogForm(true)}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#A8F0D6] px-4 py-2 text-xs font-semibold text-[#10182D] hover:bg-[#8FEAFF]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Tambah SKU Pertama</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredCatalogItems.map((item, idx) => {
                  const hpp = getCatalogItemTotalHpp(item);
                  const margin = getCatalogItemMarginPct(item);
                  const velocity = getSkuVelocityMeta(item.stockStatus);
                  const thumb =
                    item.thumbnailUrl ||
                    FALLBACK_SKU_IMAGES[idx % FALLBACK_SKU_IMAGES.length];

                  const marginBadgeClass =
                    margin >= 30
                      ? 'border-[#A8F0D6]/35 bg-[#A8F0D6]/12 text-[#A8F0D6]'
                      : margin >= 24
                        ? 'border-[#F2C16B]/35 bg-[#F2C16B]/12 text-[#F2C16B]'
                        : 'border-[#FF7A8A]/35 bg-[#FF7A8A]/12 text-[#FF7A8A]';

                  return (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleOpenCatalogSkuDrawer(item, idx)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleOpenCatalogSkuDrawer(item, idx);
                        }
                      }}
                      className="group flex cursor-pointer flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#16203A]/80 p-4 text-left backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#A8F0D6]/40 hover:bg-[#1A2645]/90"
                    >
                      <div className="flex items-start gap-3.5">
                        <CatalogThumbnail src={thumb} alt={item.name} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[#F4F7FC] transition-colors group-hover:text-[#A8F0D6]">
                                {item.name}
                              </p>
                              <p className="mt-0.5 truncate text-xs tabular-nums text-[#8DA0C1]">
                                {item.sku} · {item.stockUnits} unit
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${marginBadgeClass}`}
                            >
                              Margin {margin}%
                            </span>
                          </div>

                          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
                            <span className="font-semibold text-white">
                              Jual {formatIdr(item.sellingPrice)}
                            </span>
                            <span className="text-[#9DB0CE]">
                              HPP {formatIdr(hpp)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-3 border-t border-white/[0.07] pt-3">
                        <VelocityStatusBar
                          value={velocity.pct}
                          tone={velocity.tone}
                          label={`Kecepatan ${velocity.label}`}
                          valueLabel={`${item.daysIdle} hr`}
                          ariaLabel={`Kecepatan stok ${item.name}: ${velocity.label}`}
                        />

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-[#8DA0C1]">
                            Klik kartu untuk bedah SKU
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openMission('fin.hpp_margin_pricing');
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#10182D]/75 px-2.5 py-1.5 text-[11px] font-medium text-[#8FEAFF] transition-colors hover:border-[#8FEAFF]/50 hover:text-white"
                            >
                              <Calculator className="h-3 w-3" />
                              <span>Hitung HPP</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openMission('studio.commercial_image_pack');
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#A8F0D6]/28 bg-[#A8F0D6]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#A8F0D6] transition-colors hover:bg-[#A8F0D6] hover:text-[#10182D]"
                            >
                              <Camera className="h-3 w-3" />
                              <span>Foto Studio</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}
      </main>

      <ContextualSlideDrawer
        drawer={activeSkuDrawer}
        workspaceMeta={`${state.brandDna.businessName} · ${state.brandDna.activeBranch}`}
        onClose={() => setActiveSkuDrawer(null)}
        onEscalateFormula={(formulaId) => openMission(formulaId)}
      />
    </div>
  );
};
