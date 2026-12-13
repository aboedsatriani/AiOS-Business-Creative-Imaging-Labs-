export type BillingCurrency = 'IDR' | 'USD';
export type BillingCycle = 'monthly' | 'annual';
export type PricingTierKey = 'SOLO' | 'TEAM' | 'SCALE';
export type CheckoutGateway = 'xendit' | 'midtrans' | 'stripe';
export type CheckoutPaymentMethod = 'QRIS' | 'VA' | 'EWALLET' | 'CARD';

export interface WorkspacePricingPlan {
  tierKey: PricingTierKey;
  name: string;
  tagline: string;
  scaleBadge: string;
  recommended?: boolean;
  priceMonthlyIdr: number;
  priceAnnualIdr: number;
  priceMonthlyUsd: number;
  priceAnnualUsd: number;
  planCodes: {
    IDR: { monthly: string; annual: string };
    USD: { monthly: string; annual: string };
  };
  capabilities: string[];
}

export const WORKSPACE_PRICING_PLANS: WorkspacePricingPlan[] = [
  {
    tierKey: 'SOLO',
    name: 'Solo',
    tagline: 'Untuk solopreneur, kreator, dan usaha mandiri yang bergerak gesit.',
    scaleBadge: '1 Pemilik · 1 Workspace',
    priceMonthlyIdr: 199_000,
    priceAnnualIdr: 1_908_000,
    priceMonthlyUsd: 15,
    priceAnnualUsd: 144,
    planCodes: {
      IDR: { monthly: 'SOLO_MONTHLY_IDR', annual: 'SOLO_ANNUAL_IDR' },
      USD: { monthly: 'SOLO_MONTHLY_USD', annual: 'SOLO_ANNUAL_USD' },
    },
    capabilities: [
      'Pulse, Vault (Buku Kas & HPP) & Studio penuh tanpa modul HR berlebih',
      'Kunci margin bersih deterministik untuk promo & penentuan harga jual',
      'Produksi foto produk komersial, naskah iklan & kalender konten 30 hari',
      'Penyimpanan aset kampanye terstruktur & unduh resolusi penuh',
    ],
  },
  {
    tierKey: 'TEAM',
    name: 'Team',
    tagline: 'Untuk UMKM bertumbuh dengan tim operasional, shift & payroll rutin.',
    scaleBadge: 'Hingga 15 Staf · Antrean Prioritas',
    recommended: true,
    priceMonthlyIdr: 499_000,
    priceAnnualIdr: 4_788_000,
    priceMonthlyUsd: 35,
    priceAnnualUsd: 336,
    planCodes: {
      IDR: { monthly: 'TEAM_MONTHLY_IDR', annual: 'PRO_ANNUAL_IDR' },
      USD: { monthly: 'PRO_MONTHLY_USD', annual: 'PRO_ANNUAL_USD' },
    },
    capabilities: [
      'Seluruh kemampuan Solo + ruang People (Absensi, Shift, KPI & Payroll Otomatis)',
      'Peran kolaborasi tim terpisah (Owner, Finance, Creative, Staff)',
      'Video promo pendek 9:16, audio merek & paket foto studio tanpa antre',
      'Radar kebocoran kas COA & peringatan stok mengendap otomatis',
    ],
  },
  {
    tierKey: 'SCALE',
    name: 'Scale',
    tagline: 'Untuk bisnis multi-cabang, grup kuliner, dan operasional skala ekspansi.',
    scaleBadge: 'Multi-Cabang · Hingga 60 Staf',
    priceMonthlyIdr: 1_190_000,
    priceAnnualIdr: 11_424_000,
    priceMonthlyUsd: 89,
    priceAnnualUsd: 854,
    planCodes: {
      IDR: { monthly: 'SCALE_MONTHLY_IDR', annual: 'SCALE_ANNUAL_IDR' },
      USD: { monthly: 'SCALE_MONTHLY_USD', annual: 'SCALE_ANNUAL_USD' },
    },
    capabilities: [
      'Switcher lintas cabang & konsolidasi arus kas seluruh outlet',
      'Jalur eksekusi prioritas tertinggi untuk seluruh 12 Master Formula',
      'Kontrol audit kepatuhan payroll & benchmark margin per cabang',
      'Dukungan onboarding Business DNA khusus & SLA respons prioritas',
    ],
  },
];

export interface ResolvedPlanQuote {
  plan: WorkspacePricingPlan;
  planCode: string;
  currency: BillingCurrency;
  cycle: BillingCycle;
  amount: number;
  proDays: number;
  defaultGateway: CheckoutGateway;
  formattedAmount: string;
}

export function resolvePlanQuoteByCode(
  planCode: string,
): ResolvedPlanQuote | null {
  const normalized = planCode.trim().toUpperCase();
  for (const plan of WORKSPACE_PRICING_PLANS) {
    for (const currency of ['IDR', 'USD'] as const) {
      for (const cycle of ['monthly', 'annual'] as const) {
        if (plan.planCodes[currency][cycle] === normalized) {
          const amount =
            currency === 'IDR'
              ? cycle === 'monthly'
                ? plan.priceMonthlyIdr
                : plan.priceAnnualIdr
              : cycle === 'monthly'
                ? plan.priceMonthlyUsd
                : plan.priceAnnualUsd;
          return {
            plan,
            planCode: normalized,
            currency,
            cycle,
            amount,
            proDays: cycle === 'annual' ? 365 : 30,
            defaultGateway: currency === 'IDR' ? 'xendit' : 'stripe',
            formattedAmount:
              currency === 'IDR'
                ? `Rp${amount.toLocaleString('id-ID')}`
                : `$${amount.toFixed(2)} USD`,
          };
        }
      }
    }
  }
  return null;
}

export function formatPlanPrice(
  currency: BillingCurrency,
  amount: number,
): string {
  if (currency === 'IDR') {
    return `Rp${Math.round(amount).toLocaleString('id-ID')}`;
  }
  return `$${amount.toLocaleString('en-US')}`;
}
