import type { DeterministicSnapshot } from '../../types/formula-ui.types.ts';

export interface WorkspaceFormulaContext {
  workspaceId: string;
  minProfitMarginPct: number;
  slowMovingItems: Array<{
    id: string;
    name: string;
    priceIdr: number;
    unitHpp: number;
    stockQty: number;
    daysIdle: number;
  }>;
  selectedItem?: {
    id: string;
    name: string;
    priceIdr: number;
    unitHpp: number;
    packagingCostIdr: number;
  };
  employees?: Array<{
    id: string;
    name: string;
    role: string;
    department: string;
    baseSalary: number;
    overtimeHours: number;
    commission: number;
    deductions: number;
    attendanceToday: 'Hadir' | 'Terlambat' | 'Izin';
    productivityScore: number;
  }>;
  attendanceLogs?: Array<{
    id: string;
    employee_id: string;
    work_date: string;
    status: string;
    worked_hours: number;
    overtime_hours: number;
  }>;
  cashflowLedger?: Array<{
    id: string;
    date: string;
    title: string;
    coa: string;
    type: 'IN' | 'OUT';
    amount: number;
    benchmarkLimit?: number;
  }>;
}

export interface DeterministicRunResult {
  snapshot: DeterministicSnapshot | null;
  lockedPayload: Record<string, unknown>;
  isPureDeterministic: boolean;
}

export class GuardrailViolationError extends Error {
  public readonly statusCode = 422;
  constructor(message: string) {
    super(message);
    this.name = 'GuardrailViolationError';
  }
}

function formatIdr(value: number): string {
  return `Rp${Math.round(value).toLocaleString('id-ID')}`;
}

function ceilToThousand(value: number): number {
  return Math.ceil(value / 1000) * 1000;
}

/**
 * Menjalankan Jalur Sinkron Deterministik sesuai formulaId.
 * Seluruh angka finansial dikunci di sini sebelum diteruskan sebagai read-only context ke AI Worker.
 */
export function runDeterministicStage(
  formulaId: string,
  inputs: Record<string, unknown>,
  ctx: WorkspaceFormulaContext,
): DeterministicRunResult {
  if (formulaId === 'growth.clearance_promo_campaign') {
    const targets = ctx.slowMovingItems.slice(0, 3);
    if (targets.length === 0) {
      throw new GuardrailViolationError(
        'Tidak ditemukan produk mengendap yang memenuhi syarat promo cuci gudang.',
      );
    }

    const totalTrappedCapital = targets.reduce(
      (sum, item) => sum + item.unitHpp * item.stockQty,
      0,
    );

    const offers = targets.map((item) => {
      const marginPct =
        ((item.priceIdr - item.unitHpp) / Math.max(item.priceIdr, 1)) * 100;
      const safeDiscountPct = Math.max(
        5,
        Math.floor((marginPct - ctx.minProfitMarginPct) * 0.75),
      );
      const promoPrice = ceilToThousand(
        item.priceIdr * (1 - safeDiscountPct / 100),
      );

      // Hard Guardrail (Non-Overridable): Tolak jika harga promo menembus HPP
      if (promoPrice <= item.unitHpp) {
        throw new GuardrailViolationError(
          `Margin "${item.name}" terlalu tipis untuk diskon aman di atas HPP (${formatIdr(item.unitHpp)}).`,
        );
      }

      return {
        itemId: item.id,
        name: item.name,
        normalPrice: item.priceIdr,
        promoPrice,
        safeDiscountPct,
        netProfitPerUnit: promoPrice - item.unitHpp,
      };
    });

    const maxDiscount = Math.max(...offers.map((o) => o.safeDiscountPct));
    const leadOffer = offers[0];

    return {
      isPureDeterministic: false,
      lockedPayload: {
        offers,
        promoDurationDays: Number(
          inputs.promo_duration_days ?? inputs.durationDays ?? 7,
        ),
        visualMood: String(
          inputs.visual_mood ?? inputs.channel ?? 'clean_minimalist',
        ),
      },
      snapshot: {
        headline: `Diskon aman dikunci hingga ${maxDiscount}% untuk ${offers.length} produk mengendap.`,
        metrics: [
          {
            label: 'Modal Tertahan',
            value: formatIdr(totalTrappedCapital),
            tone: 'gold',
          },
          {
            label: 'Batas Diskon Aman',
            value: `Maks. ${maxDiscount}%`,
            tone: 'mint',
          },
          {
            label: `Harga Promo ${leadOffer.name}`,
            value: formatIdr(leadOffer.promoPrice),
            tone: 'cyan',
          },
        ],
        formulaExpressionAudit: [
          `margin_pct = ((price_idr - unit_hpp) / price_idr) * 100`,
          `safe_discount_pct = max(5, floor((margin_pct - ${ctx.minProfitMarginPct}%) * 0.75))`,
          `promo_price = ceil_1000(price_idr * (1 - safe_discount_pct / 100))`,
          `guardrail: promo_price (${formatIdr(leadOffer.promoPrice)}) > unit_hpp (${formatIdr(targets[0].unitHpp)}) [PASS]`,
        ].join('\n'),
      },
    };
  }

  if (formulaId === 'fin.hpp_margin_pricing') {
    const item = ctx.selectedItem;
    if (!item) {
      throw new GuardrailViolationError(
        'Pilih produk terlebih dahulu untuk menghitung HPP.',
      );
    }

    const rawTargetMargin = Number(
      inputs.target_net_margin_pct ?? inputs.targetMarginPct ?? 35,
    );
    const targetMarginPct = Number.isFinite(rawTargetMargin)
      ? rawTargetMargin
      : 35;
    const channel = String(inputs.channel ?? 'direct_store');
    const channelFeePct =
      channel === 'food_delivery'
        ? 20
        : channel === 'marketplace'
          ? 12
          : 1.5;

    if (targetMarginPct + channelFeePct >= 85) {
      throw new GuardrailViolationError(
        `Kombinasi target margin (${targetMarginPct}%) dan potongan kanal (${channelFeePct}%) melebihi batas realistis 85%.`,
      );
    }

    const overhead = item.unitHpp * 0.1;
    const totalHpp = item.unitHpp + item.packagingCostIdr + overhead;
    const recommendedPrice = ceilToThousand(
      totalHpp / (1 - targetMarginPct / 100 - channelFeePct / 100),
    );
    const maxSafeDiscountPct = Math.floor(targetMarginPct * 0.5);

    return {
      isPureDeterministic: false,
      lockedPayload: {
        itemId: item.id,
        totalHpp,
        recommendedPrice,
        channelFeePct,
        maxSafeDiscountPct,
      },
      snapshot: {
        headline: `Harga jual aman untuk ${item.name} di kanal ${channel}: ${formatIdr(recommendedPrice)}.`,
        metrics: [
          {
            label: 'Total HPP + Overhead',
            value: formatIdr(totalHpp),
            tone: 'neutral',
          },
          {
            label: 'Harga Rekomendasi',
            value: formatIdr(recommendedPrice),
            tone: 'mint',
          },
          {
            label: 'Batas Diskon Aman',
            value: `Maks. ${maxSafeDiscountPct}%`,
            tone: 'gold',
          },
        ],
        formulaExpressionAudit: [
          `total_hpp = ${formatIdr(item.unitHpp)} + kemasan ${formatIdr(item.packagingCostIdr)} + overhead 10% = ${formatIdr(totalHpp)}`,
          `recommended_price = ceil_1000(${Math.round(totalHpp)} / (1 - ${targetMarginPct}% - ${channelFeePct}%)) = ${formatIdr(recommendedPrice)}`,
        ].join('\n'),
      },
    };
  }

  // Formula kreatif murni (tanpa kalkulasi finansial) langsung diteruskan ke antrean AI
  return {
    isPureDeterministic: false,
    lockedPayload: { inputs },
    snapshot: null,
  };
}
