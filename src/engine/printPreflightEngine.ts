import { calculateCreditCost } from '../credits/cost-formula';

export interface PrintPresetSpec {
  id: string;
  label: string;
  category: string;
  widthCm: number;
  heightCm: number;
  recommendedDpi: number;
  bleedMm: number;
}

export type PrintReadinessStatus =
  | 'READY_300DPI'
  | 'ACCEPTABLE_LARGE_FORMAT'
  | 'NEEDS_4X_UPSCALE';

export interface PrintPreflightReport {
  widthCm: number;
  heightCm: number;
  sourceWidthPx: number;
  sourceHeightPx: number;
  effectiveDpi: number;
  recommendedDpi: number;
  status: PrintReadinessStatus;
  verdictLabel: string;
  upscaledWidthPx: number;
  upscaledHeightPx: number;
  postUpscaleDpi: number;
  bleedMm: number;
  bleedPxAtRecommendedDpi: number;
  estimatedUpscaleCredits: number;
}

export const PRINT_PRESETS: readonly PrintPresetSpec[] = [
  {
    id: 'sticker-pack',
    label: 'Stiker Kemasan (10 × 10 cm)',
    category: 'Kemasan UMKM',
    widthCm: 10,
    heightCm: 10,
    recommendedDpi: 300,
    bleedMm: 3,
  },
  {
    id: 'a4-flyer',
    label: 'Brosur / Menu A4 (21 × 29.7 cm)',
    category: 'Cetak Komersial',
    widthCm: 21,
    heightCm: 29.7,
    recommendedDpi: 300,
    bleedMm: 3,
  },
  {
    id: 'dtf-apparel',
    label: 'Sablon Kaos DTF A3+ (30 × 40 cm)',
    category: 'Apparel & Merch',
    widthCm: 30,
    heightCm: 40,
    recommendedDpi: 300,
    bleedMm: 0,
  },
  {
    id: 'x-banner',
    label: 'X-Banner Booth (60 × 160 cm)',
    category: 'Display & Event',
    widthCm: 60,
    heightCm: 160,
    recommendedDpi: 150,
    bleedMm: 5,
  },
  {
    id: 'poster-a2',
    label: 'Poster Display A2 (42 × 59.4 cm)',
    category: 'Display & Event',
    widthCm: 42,
    heightCm: 59.4,
    recommendedDpi: 240,
    bleedMm: 5,
  },
] as const;

const CM_PER_INCH = 2.54;

/**
 * Computes deterministic print DPI pre-flight report and 4x Clarity Upscaler
 * readiness & credit projection using the canonical Paket 1 cost formula.
 */
export function evaluatePrintPreflight(params: {
  sourceWidthPx: number;
  sourceHeightPx: number;
  widthCm: number;
  heightCm: number;
  recommendedDpi?: number;
  bleedMm?: number;
  upscalerBaseWeight?: number;
}): PrintPreflightReport {
  const safeSrcW = Math.max(64, Math.round(params.sourceWidthPx));
  const safeSrcH = Math.max(64, Math.round(params.sourceHeightPx));
  const safeWidthCm = Math.max(1, Number(params.widthCm) || 10);
  const safeHeightCm = Math.max(1, Number(params.heightCm) || 10);
  const recommendedDpi = Math.max(72, Math.round(params.recommendedDpi ?? 300));
  const bleedMm = Math.max(0, Number(params.bleedMm ?? 3));

  const widthInches = safeWidthCm / CM_PER_INCH;
  const heightInches = safeHeightCm / CM_PER_INCH;

  // Use the limiting (lower) axis DPI so print sharpness is never overstated
  const dpiX = safeSrcW / widthInches;
  const dpiY = safeSrcH / heightInches;
  const effectiveDpi = Math.round(Math.min(dpiX, dpiY));

  const upscaledWidthPx = safeSrcW * 4;
  const upscaledHeightPx = safeSrcH * 4;
  const postUpscaleDpi = Math.round(
    Math.min(upscaledWidthPx / widthInches, upscaledHeightPx / heightInches),
  );

  const bleedPxAtRecommendedDpi = Math.round(
    ((bleedMm / 10) / CM_PER_INCH) * recommendedDpi,
  );

  let status: PrintReadinessStatus;
  let verdictLabel: string;
  if (effectiveDpi >= recommendedDpi) {
    status = 'READY_300DPI';
    verdictLabel = `Siap naik cetak (${effectiveDpi} DPI memenuhi standar ${recommendedDpi} DPI)`;
  } else if (effectiveDpi >= Math.round(recommendedDpi * 0.65)) {
    status = 'ACCEPTABLE_LARGE_FORMAT';
    verdictLabel = `Cukup untuk jarak pandang sedang (${effectiveDpi} DPI) — 4x Upscale disarankan untuk detail teks tajam`;
  } else {
    status = 'NEEDS_4X_UPSCALE';
    verdictLabel = `Terlalu rendah (${effectiveDpi} DPI) — wajib 4x Clarity Upscaler agar tidak pecah saat dicetak`;
  }

  // Exact credit projection via canonical Paket 1 formula (upscaler-4x-clarity baseWeight=3, 4K, UPSCALE_4X)
  const cost = calculateCreditCost({
    baseModelWeight: params.upscalerBaseWeight ?? 3,
    resolution: '4K',
    mode: 'UPSCALE_4X',
    batchSize: 1,
  });

  return {
    widthCm: safeWidthCm,
    heightCm: safeHeightCm,
    sourceWidthPx: safeSrcW,
    sourceHeightPx: safeSrcH,
    effectiveDpi,
    recommendedDpi,
    status,
    verdictLabel,
    upscaledWidthPx,
    upscaledHeightPx,
    postUpscaleDpi,
    bleedMm,
    bleedPxAtRecommendedDpi,
    estimatedUpscaleCredits: cost.totalCredits,
  };
}
