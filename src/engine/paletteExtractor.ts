export interface ExtractedSwatch {
  hex: string;
  rgb: [number, number, number];
  luminance: number;
  contrastOnDark: number;
  contrastOnLight: number;
  wcagOnDark: 'AAA' | 'AA' | 'FAIL';
  wcagOnLight: 'AAA' | 'AA' | 'FAIL';
  sharePct: number;
}

function toHexByte(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
}

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [16, 24, 45];
  }
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * WCAG 2.1 relative luminance calculation.
 */
export function relativeLuminance(r: number, g: number, b: number): number {
  const transform = (channel: number) => {
    const s = Math.max(0, Math.min(255, channel)) / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * transform(r) + 0.7152 * transform(g) + 0.0722 * transform(b);
}

/**
 * WCAG 2.1 contrast ratio between two RGB colors (1.0 .. 21.0).
 */
export function contrastRatio(
  rgbA: [number, number, number],
  rgbB: [number, number, number],
): number {
  const l1 = relativeLuminance(rgbA[0], rgbA[1], rgbA[2]);
  const l2 = relativeLuminance(rgbB[0], rgbB[1], rgbB[2]);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

function wcagGrade(ratio: number): 'AAA' | 'AA' | 'FAIL' {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  return 'FAIL';
}

const DARK_INK_RGB: [number, number, number] = [16, 24, 45]; // #10182D
const LIGHT_INK_RGB: [number, number, number] = [244, 247, 251]; // #F4F7FB

function colorDistanceSq(
  a: [number, number, number],
  b: [number, number, number],
): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return dr * dr + dg * dg + db * db;
}

/**
 * Deterministic quantized dominant color extractor over raw RGBA pixel buffers.
 * Runs 100% locally in browser or Node unit tests with 0 credit cost.
 */
export function extractPaletteFromRgba(
  rgba: Uint8ClampedArray | Uint8Array,
  maxColors = 5,
): ExtractedSwatch[] {
  const buckets = new Map<
    number,
    { rSum: number; gSum: number; bSum: number; count: number }
  >();
  let totalSampled = 0;

  // Sample stride keeps extraction sub-10ms even on 4K buffers
  const pixelCount = Math.floor(rgba.length / 4);
  const stride = Math.max(1, Math.floor(pixelCount / 12000));

  for (let p = 0; p < pixelCount; p += stride) {
    const idx = p * 4;
    const a = rgba[idx + 3];
    if (a < 128) continue;

    const r = rgba[idx];
    const g = rgba[idx + 1];
    const b = rgba[idx + 2];

    // 5-bit per channel quantization (32 levels/channel)
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const prev = buckets.get(key);
    if (prev) {
      prev.rSum += r;
      prev.gSum += g;
      prev.bSum += b;
      prev.count += 1;
    } else {
      buckets.set(key, { rSum: r, gSum: g, bSum: b, count: 1 });
    }
    totalSampled += 1;
  }

  if (totalSampled === 0) {
    return [];
  }

  const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
  const selected: { rgb: [number, number, number]; count: number }[] = [];

  // Perceptual separation threshold so extracted swatches are distinct & usable for branding
  const minDistSq = 38 * 38;
  for (const bucket of sorted) {
    const rgb: [number, number, number] = [
      Math.round(bucket.rSum / bucket.count),
      Math.round(bucket.gSum / bucket.count),
      Math.round(bucket.bSum / bucket.count),
    ];
    const isTooClose = selected.some((s) => colorDistanceSq(s.rgb, rgb) < minDistSq);
    if (!isTooClose) {
      selected.push({ rgb, count: bucket.count });
      if (selected.length >= maxColors) break;
    }
  }

  return selected.map((item) => {
    const [r, g, b] = item.rgb;
    const onDark = contrastRatio(item.rgb, DARK_INK_RGB);
    const onLight = contrastRatio(item.rgb, LIGHT_INK_RGB);
    return {
      hex: rgbToHex(r, g, b),
      rgb: item.rgb,
      luminance: Number(relativeLuminance(r, g, b).toFixed(3)),
      contrastOnDark: onDark,
      contrastOnLight: onLight,
      wcagOnDark: wcagGrade(onDark),
      wcagOnLight: wcagGrade(onLight),
      sharePct: Math.max(1, Math.round((item.count / totalSampled) * 100)),
    };
  });
}

export function buildPaletteCssVariables(
  brandSlug: string,
  swatches: ExtractedSwatch[],
): string {
  const safeSlug = brandSlug
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'brand';
  const lines = swatches.map(
    (s, i) => `  --${safeSlug}-color-${i + 1}: ${s.hex}; /* WCAG Dark ${s.contrastOnDark}:1 */`,
  );
  return `:root {\n${lines.join('\n')}\n}`;
}
