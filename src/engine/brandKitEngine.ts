import type { AspectRatio } from '../types/engine.types';

export interface BrandKitProfile {
  id: string;
  brandName: string;
  industry: string;
  primaryHex: string;
  accentHex: string;
  surfaceHex: string;
  lightingSignature: string;
  cameraSignature: string;
  forbiddenArtifacts: string;
  updatedAt: string;
}

export interface CommercialChannelSpec {
  id: string;
  label: string;
  channel: string;
  aspectRatio: AspectRatio;
  targetWidthPx: number;
  targetHeightPx: number;
  /** Safe-zone insets as percentage of canvas dimensions */
  safeZone: {
    topPct: number;
    rightPct: number;
    bottomPct: number;
    leftPct: number;
    note: string;
  };
}

export const COMMERCIAL_CHANNELS: readonly CommercialChannelSpec[] = [
  {
    id: 'marketplace-square',
    label: 'Shopee / Tokopedia',
    channel: 'Marketplace Katalog',
    aspectRatio: '1:1',
    targetWidthPx: 1200,
    targetHeightPx: 1200,
    safeZone: {
      topPct: 8,
      rightPct: 8,
      bottomPct: 12,
      leftPct: 8,
      note: 'Area aman badge promo & label gratis ongkir',
    },
  },
  {
    id: 'instagram-feed',
    label: 'Instagram Feed / Ads',
    channel: 'Meta Ads & Katalog',
    aspectRatio: '4:5',
    targetWidthPx: 1080,
    targetHeightPx: 1350,
    safeZone: {
      topPct: 8,
      rightPct: 7,
      bottomPct: 14,
      leftPct: 7,
      note: 'Bebas crop grid profil 1:1 & tombol CTA bawah',
    },
  },
  {
    id: 'tiktok-reels',
    label: 'TikTok / IG Reels',
    channel: 'Short Video & Story',
    aspectRatio: '9:16',
    targetWidthPx: 1080,
    targetHeightPx: 1920,
    safeZone: {
      topPct: 14,
      rightPct: 18,
      bottomPct: 24,
      leftPct: 6,
      note: 'Menghindari ikon interaksi kanan & caption bawah',
    },
  },
  {
    id: 'web-youtube',
    label: 'YouTube / Web Hero',
    channel: 'Banner & Thumbnail',
    aspectRatio: '16:9',
    targetWidthPx: 1920,
    targetHeightPx: 1080,
    safeZone: {
      topPct: 10,
      rightPct: 10,
      bottomPct: 12,
      leftPct: 10,
      note: 'Area aman durasi sudut kanan & judul overlay',
    },
  },
  {
    id: 'editorial-print',
    label: 'Editorial & Cetak 3:2',
    channel: 'Brosur & Lookbook',
    aspectRatio: '3:2',
    targetWidthPx: 1800,
    targetHeightPx: 1200,
    safeZone: {
      topPct: 7,
      rightPct: 7,
      bottomPct: 7,
      leftPct: 7,
      note: 'Margin aman lipatan & potong cetak 3mm',
    },
  },
] as const;

export const DEFAULT_BRAND_KIT: BrandKitProfile = {
  id: 'brand-default',
  brandName: 'Nusantara Botanica',
  industry: 'Skincare & Kemasan Premium',
  primaryHex: '#10182D',
  accentHex: '#A8F0D6',
  surfaceHex: '#EAE3D8',
  lightingSignature: 'soft directional north-window daylight, subtle rim specular',
  cameraSignature: '85mm macro prime, crisp label typography, natural shallow depth',
  forbiddenArtifacts: 'blurry text, warped logo, plastic reflections, cluttered background',
  updatedAt: '2026-12-09T00:00:00.000Z',
};

const STORAGE_KEY = 'cil_studio_brand_kit_v1';

export function normalizeHexColor(value: string, fallback: string): string {
  const cleaned = value.trim().toUpperCase();
  if (/^#[0-9A-F]{6}$/.test(cleaned)) {
    return cleaned;
  }
  return fallback;
}

export function loadBrandKit(): BrandKitProfile {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_BRAND_KIT };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_BRAND_KIT };
    const parsed = JSON.parse(raw) as Partial<BrandKitProfile>;
    return {
      ...DEFAULT_BRAND_KIT,
      ...parsed,
      brandName:
        typeof parsed.brandName === 'string' && parsed.brandName.trim()
          ? parsed.brandName.trim().slice(0, 80)
          : DEFAULT_BRAND_KIT.brandName,
      industry:
        typeof parsed.industry === 'string' && parsed.industry.trim()
          ? parsed.industry.trim().slice(0, 80)
          : DEFAULT_BRAND_KIT.industry,
      primaryHex: normalizeHexColor(
        String(parsed.primaryHex ?? ''),
        DEFAULT_BRAND_KIT.primaryHex,
      ),
      accentHex: normalizeHexColor(
        String(parsed.accentHex ?? ''),
        DEFAULT_BRAND_KIT.accentHex,
      ),
      surfaceHex: normalizeHexColor(
        String(parsed.surfaceHex ?? ''),
        DEFAULT_BRAND_KIT.surfaceHex,
      ),
    };
  } catch {
    return { ...DEFAULT_BRAND_KIT };
  }
}

export function saveBrandKit(profile: BrandKitProfile): BrandKitProfile {
  const sanitized: BrandKitProfile = {
    ...profile,
    brandName: profile.brandName.trim().slice(0, 80) || DEFAULT_BRAND_KIT.brandName,
    industry: profile.industry.trim().slice(0, 80) || DEFAULT_BRAND_KIT.industry,
    primaryHex: normalizeHexColor(profile.primaryHex, DEFAULT_BRAND_KIT.primaryHex),
    accentHex: normalizeHexColor(profile.accentHex, DEFAULT_BRAND_KIT.accentHex),
    surfaceHex: normalizeHexColor(profile.surfaceHex, DEFAULT_BRAND_KIT.surfaceHex),
    lightingSignature: profile.lightingSignature.trim().slice(0, 240),
    cameraSignature: profile.cameraSignature.trim().slice(0, 240),
    forbiddenArtifacts: profile.forbiddenArtifacts.trim().slice(0, 240),
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // Ignore storage quota errors safely
    }
  }
  return sanitized;
}

export interface BrandInjectedPrompt {
  positiveDirective: string;
  negativeDirective: string;
  channelAspectRatio: AspectRatio;
  paletteTokens: string[];
}

/**
 * Deterministic Brand Kit injector ready to feed into Paket 2 Smart Prompt Compiler.
 */
export function injectBrandKitIntoPrompt(
  rawPrompt: string,
  brandKit: BrandKitProfile,
  channel: CommercialChannelSpec,
): BrandInjectedPrompt {
  const cleanPrompt = rawPrompt.trim();
  const segments = [
    cleanPrompt || `Commercial studio visual for ${brandKit.brandName}`,
    `Brand palette harmony (${brandKit.primaryHex}, ${brandKit.accentHex}, ${brandKit.surfaceHex})`,
    brandKit.lightingSignature,
    brandKit.cameraSignature,
    `framed for ${channel.label} (${channel.aspectRatio}, ${channel.targetWidthPx}x${channel.targetHeightPx})`,
  ].filter(Boolean);

  return {
    positiveDirective: segments.join('. ') + '.',
    negativeDirective:
      brandKit.forbiddenArtifacts || DEFAULT_BRAND_KIT.forbiddenArtifacts,
    channelAspectRatio: channel.aspectRatio,
    paletteTokens: [brandKit.primaryHex, brandKit.accentHex, brandKit.surfaceHex],
  };
}

/**
 * Computes exact center-crop rectangle (cover fit) to map any source image cleanly
 * onto a target commercial aspect ratio without stretching.
 */
export function computeCoverCropRect(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
): { sx: number; sy: number; sw: number; sh: number } {
  const safeSrcW = Math.max(1, sourceWidth);
  const safeSrcH = Math.max(1, sourceHeight);
  const targetRatio = Math.max(0.01, targetWidth / Math.max(1, targetHeight));
  const sourceRatio = safeSrcW / safeSrcH;

  if (sourceRatio > targetRatio) {
    // Source is wider than target -> crop horizontally
    const sw = safeSrcH * targetRatio;
    const sx = (safeSrcW - sw) / 2;
    return { sx, sy: 0, sw, sh: safeSrcH };
  }
  // Source is taller than target -> crop vertically
  const sh = safeSrcW / targetRatio;
  const sy = (safeSrcH - sh) / 2;
  return { sx: 0, sy, sw: safeSrcW, sh };
}
