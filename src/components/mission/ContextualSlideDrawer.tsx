import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import {
  formatIdr,
  formatIdrCompact,
  getCatalogItemMarginPct,
  getCatalogItemTiedCapital,
  getCatalogItemTotalHpp,
  getSlowMovingItems,
} from '../../data/masterFormulaRegistry';
import { useAsyncMission } from '../../providers/AsyncMissionProvider';
import { useWorkspaceData } from '../../providers/WorkspaceDataProvider';

export const ContextualSlideDrawer: React.FC = () => {
  const { state, drawerPayload, closeDrawer } = useWorkspaceData();
  const { openMission } = useAsyncMission();

  useEffect(() => {
    if (!drawerPayload) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerPayload, closeDrawer]);

  const launchFormula = (formulaId: string, boundEntityId?: string) => {
    closeDrawer();
    openMission(formulaId, boundEntityId);
  };

  return (
    <AnimatePresence>
      {drawerPayload && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
        >
          {/* Light scrim so left narrative remains legible */}
          <motion.button
            type="button"
            aria-label="Tutup panel detail"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeDrawer}
            className="fixed inset-0 bg-[#080D1A]/35 backdrop-blur-[1px]"
          />

          <motion.aside
            initial={{ x: 460, opacity: 0.6 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 460, opacity: 0.6 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 flex h-full w-full max-w-[440px] flex-col border-l border-[#A8F0D6]/14 bg-[#16203A] text-[#F4F7FC] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#A8F0D6]/10 px-6 py-5">
              <span className="text-xs font-medium uppercase tracking-[0.14em] text-[#8FEAFF]">
                Lapisan Detail Kontekstual
              </span>
              <button
                type="button"
                onClick={closeDrawer}
                className="rounded-md p-1.5 text-[#A5B4CF] transition-colors hover:bg-[#10182D] hover:text-[#F4F7FC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-6">
              {drawerPayload.type === 'slow_skus' && (
                <SlowSkusDrawerContent
                  onLaunch={launchFormula}
                />
              )}

              {drawerPayload.type === 'catalog_item' && (
                <CatalogItemDrawerContent
                  itemId={drawerPayload.itemId}
                  onLaunch={launchFormula}
                />
              )}

              {drawerPayload.type === 'cashflow_health' && (
                <CashflowHealthDrawerContent
                  onLaunch={launchFormula}
                />
              )}

              {drawerPayload.type === 'payroll_readiness' && (
                <PayrollReadinessDrawerContent
                  onLaunch={launchFormula}
                />
              )}
            </div>

            <div className="border-t border-[#A8F0D6]/10 px-6 py-4 text-xs text-[#6F82A6]">
              {state.brandDna.businessName} · {state.brandDna.activeBranch}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};

const SlowSkusDrawerContent: React.FC<{
  onLaunch: (formulaId: string, entityId?: string) => void;
}> = ({ onLaunch }) => {
  const { state } = useWorkspaceData();
  const slowItems = getSlowMovingItems(state.catalogItems);
  const totalTied = slowItems.reduce(
    (s, item) => s + getCatalogItemTiedCapital(item),
    0,
  );

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-display text-2xl font-medium text-[#F4F7FC]">
          {slowItems.length} SKU Mengendap &gt; 21 Hari
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[#A5B4CF]">
          Total modal kerja tertahan sebesar{' '}
          <span className="font-medium tabular-nums text-[#FF7A8A]">
            {formatIdr(totalTied)}
          </span>
          . Mencairkan stok lewat paket cuci gudang aman margin mempercepat
          perputaran kas tanpa mengorbankan reputasi merek.
        </p>
      </div>

      <div className="divide-y divide-[#A8F0D6]/10 border-y border-[#A8F0D6]/10">
        {slowItems.map((item) => {
          const margin = getCatalogItemMarginPct(item);
          const tied = getCatalogItemTiedCapital(item);
          return (
            <div key={item.id} className="py-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[#F4F7FC]">
                    {item.name}
                  </p>
                  <p className="mt-0.5 text-xs text-[#A5B4CF] tabular-nums">
                    {item.sku} · {item.stockUnits} unit · {item.daysIdle} hari
                    mengendap
                  </p>
                </div>
                <span className="text-sm font-medium tabular-nums text-[#FF7A8A]">
                  {formatIdrCompact(tied)}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-[#6F82A6] tabular-nums">
                <span>
                  Jual {formatIdr(item.sellingPrice)} · Margin {margin}%
                </span>
                <button
                  type="button"
                  onClick={() => onLaunch('fin.hpp_margin_pricing', item.id)}
                  className="text-[#8FEAFF] transition-colors hover:text-[#A8F0D6]"
                >
                  Cek harga →
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-2.5 pt-1">
        <button
          type="button"
          onClick={() => onLaunch('growth.clearance_promo_campaign')}
          className="flex w-full items-center justify-between rounded-lg bg-[#A8F0D6] px-4 py-3 text-sm font-semibold text-[#10182D] transition-colors hover:bg-[#8FEAFF]"
        >
          <span>Jalankan Promo Cuci Gudang</span>
          <ArrowRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onLaunch('growth.bundle_upsell_architect')}
          className="flex w-full items-center justify-between rounded-lg border border-[#A8F0D6]/20 px-4 py-2.5 text-sm text-[#D6E1F5] transition-colors hover:border-[#A8F0D6]/40 hover:text-[#F4F7FC]"
        >
          <span>Pasangkan ke Paket Bundling</span>
          <Sparkles className="h-4 w-4 text-[#F2C16B]" />
        </button>
      </div>
    </div>
  );
};

const CatalogItemDrawerContent: React.FC<{
  itemId: string;
  onLaunch: (formulaId: string, entityId?: string) => void;
}> = ({ itemId, onLaunch }) => {
  const { state } = useWorkspaceData();
  const item = state.catalogItems.find((c) => c.id === itemId);
  if (!item) return null;

  const hpp = getCatalogItemTotalHpp(item);
  const margin = getCatalogItemMarginPct(item);
  const contribution = item.sellingPrice - hpp;

  return (
    <div className="space-y-6">
      {item.thumbnailUrl && (
        <div className="overflow-hidden rounded-lg border border-[#A8F0D6]/10 bg-[#10182D]">
          <img
            src={item.thumbnailUrl}
            alt={item.name}
            className="h-48 w-full object-cover"
          />
        </div>
      )}

      <div>
        <p className="text-xs text-[#6F82A6] tabular-nums">
          {item.sku} · {item.category} · {item.stockUnits} unit ({item.stockStatus})
        </p>
        <h3 className="mt-1 font-display text-2xl font-medium text-[#F4F7FC]">
          {item.name}
        </h3>
      </div>

      <div className="grid grid-cols-3 gap-4 border-y border-[#A8F0D6]/10 py-4 tabular-nums">
        <div>
          <p className="text-xs text-[#6F82A6]">Harga Jual</p>
          <p className="mt-1 text-base font-semibold text-[#F4F7FC]">
            {formatIdr(item.sellingPrice)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#6F82A6]">Total HPP</p>
          <p className="mt-1 text-base font-semibold text-[#D6E1F5]">
            {formatIdr(hpp)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#6F82A6]">Margin Bersih</p>
          <p
            className={`mt-1 text-base font-semibold ${
              margin >= 30
                ? 'text-[#A8F0D6]'
                : margin >= 24
                  ? 'text-[#F2C16B]'
                  : 'text-[#FF7A8A]'
            }`}
          >
            {margin}%
          </p>
        </div>
      </div>

      <div className="space-y-2.5 text-sm">
        <p className="text-xs font-medium uppercase tracking-wider text-[#6F82A6]">
          Rincian HPP &amp; Kontribusi
        </p>
        <div className="space-y-1.5 tabular-nums text-[#A5B4CF]">
          <div className="flex justify-between">
            <span>Bahan Baku / Formulasi</span>
            <span className="text-[#F4F7FC]">{formatIdr(item.hppBreakdown.materials)}</span>
          </div>
          <div className="flex justify-between">
            <span>Kemasan &amp; Label</span>
            <span className="text-[#F4F7FC]">{formatIdr(item.hppBreakdown.packaging)}</span>
          </div>
          <div className="flex justify-between">
            <span>Overhead Produksi</span>
            <span className="text-[#F4F7FC]">{formatIdr(item.hppBreakdown.overhead)}</span>
          </div>
          <div className="flex justify-between">
            <span>Biaya Kanal &amp; Pembayaran</span>
            <span className="text-[#F4F7FC]">{formatIdr(item.hppBreakdown.channelFee)}</span>
          </div>
          <div className="flex justify-between border-t border-[#A8F0D6]/10 pt-2 font-medium text-[#A8F0D6]">
            <span>Kontribusi Laba per Unit</span>
            <span>{formatIdr(contribution)}</span>
          </div>
        </div>
      </div>

      <div className="space-y-2 text-sm">
        <p className="text-xs font-medium uppercase tracking-wider text-[#6F82A6]">
          Resep / BOM &amp; Varian
        </p>
        <p className="leading-relaxed text-[#A5B4CF]">{item.bomNote}</p>
        <p className="text-xs text-[#6F82A6]">
          Varian aktif: {item.variants.join(' · ')}
        </p>
      </div>

      <div className="space-y-2.5 pt-2">
        <button
          type="button"
          onClick={() => onLaunch('fin.hpp_margin_pricing', item.id)}
          className="flex w-full items-center justify-between rounded-lg bg-[#A8F0D6] px-4 py-3 text-sm font-semibold text-[#10182D] transition-colors hover:bg-[#8FEAFF]"
        >
          <span>Optimasi Harga &amp; HPP</span>
          <ArrowRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onLaunch('studio.commercial_image_pack', item.id)}
          className="flex w-full items-center justify-between rounded-lg border border-[#A8F0D6]/20 px-4 py-2.5 text-sm text-[#D6E1F5] transition-colors hover:border-[#8FEAFF]/50 hover:text-[#F4F7FC]"
        >
          <span>Cetak Foto Produk Studio</span>
          <Sparkles className="h-4 w-4 text-[#8FEAFF]" />
        </button>
      </div>
    </div>
  );
};

const CashflowHealthDrawerContent: React.FC<{
  onLaunch: (formulaId: string) => void;
}> = ({ onLaunch }) => {
  const { state } = useWorkspaceData();
  const totalIn = state.transactions
    .filter((t) => t.type === 'IN')
    .reduce((s, t) => s + t.amount, 0);
  const totalOut = state.transactions
    .filter((t) => t.type === 'OUT')
    .reduce((s, t) => s + t.amount, 0);
  const flagged = state.transactions.filter(
    (t) => t.type === 'OUT' && t.benchmarkLimit && t.amount > t.benchmarkLimit,
  );

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-display text-2xl font-medium text-[#F4F7FC]">
          Ringkasan Kesehatan Kas &amp; Margin
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[#A5B4CF]">
          Saldo kas operasional saat ini{' '}
          <span className="font-medium tabular-nums text-[#A8F0D6]">
            {formatIdr(state.cashBalance)}
          </span>{' '}
          dengan margin bersih rata-rata{' '}
          <span className="font-medium tabular-nums text-[#F2C16B]">
            {state.monthlyNetMarginPct}%
          </span>{' '}
          (benchmark sehat {state.benchmarkMarginPct}%).
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 border-y border-[#A8F0D6]/10 py-4 tabular-nums">
        <div>
          <p className="text-xs text-[#6F82A6]">Kas Masuk Terbukukan</p>
          <p className="mt-1 text-base font-semibold text-[#A8F0D6]">
            +{formatIdr(totalIn)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#6F82A6]">Kas Keluar Terbukukan</p>
          <p className="mt-1 text-base font-semibold text-[#D6E1F5]">
            -{formatIdr(totalOut)}
          </p>
        </div>
      </div>

      {flagged.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs font-medium uppercase tracking-wider text-[#FF7A8A]">
            Pos Melebihi Ambang COA ({flagged.length})
          </p>
          <div className="divide-y divide-[#A8F0D6]/10 border-y border-[#A8F0D6]/10">
            {flagged.map((tx) => (
              <div key={tx.id} className="py-3 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="text-[#F4F7FC]">{tx.title}</span>
                  <span className="shrink-0 tabular-nums text-[#FF7A8A]">
                    {formatIdr(tx.amount)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#A5B4CF] tabular-nums">
                  {tx.coa} · Batas wajar {formatIdr(tx.benchmarkLimit ?? 0)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => onLaunch('fin.cashflow_leak_radar')}
        className="flex w-full items-center justify-between rounded-lg bg-[#A8F0D6] px-4 py-3 text-sm font-semibold text-[#10182D] transition-colors hover:bg-[#8FEAFF]"
      >
        <span>Jalankan Audit Kebocoran Kas</span>
        <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
};

const PayrollReadinessDrawerContent: React.FC<{
  onLaunch: (formulaId: string) => void;
}> = ({ onLaunch }) => {
  const { state } = useWorkspaceData();
  const { payrollRun } = state;

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-display text-2xl font-medium text-[#F4F7FC]">
          Kesiapan Payroll {payrollRun.periodLabel}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[#A5B4CF]">
          Status siklus saat ini{' '}
          <span className="font-medium text-[#F2C16B]">{payrollRun.status}</span>{' '}
          untuk {payrollRun.staffCount} staf aktif dengan kelengkapan absensi{' '}
          <span className="tabular-nums text-[#A8F0D6]">
            {payrollRun.attendanceCompletenessPct}%
          </span>
          .
        </p>
      </div>

      <div className="space-y-2 border-y border-[#A8F0D6]/10 py-4 text-sm tabular-nums">
        <div className="flex justify-between">
          <span className="text-[#A5B4CF]">Estimasi Total Net Pay</span>
          <span className="font-semibold text-[#F4F7FC]">
            {formatIdr(payrollRun.totalNetPay)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#A5B4CF]">Total Beban Lembur</span>
          <span className="text-[#FF7A8A]">
            {formatIdr(payrollRun.totalOvertimePay)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#A5B4CF]">Sisa Hari ke Payday</span>
          <span className="text-[#F2C16B]">H-{payrollRun.daysUntilPayday}</span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onLaunch('ops.payroll_auto_run')}
        className="flex w-full items-center justify-between rounded-lg bg-[#A8F0D6] px-4 py-3 text-sm font-semibold text-[#10182D] transition-colors hover:bg-[#8FEAFF]"
      >
        <span>Buka Formula Payroll Otomatis</span>
        <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
};
