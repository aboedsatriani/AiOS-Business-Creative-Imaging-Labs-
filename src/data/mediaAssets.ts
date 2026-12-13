import { StudioMode } from './studioRegistry';

export type VisualMotionMode =
  | 'static-zoom'
  | 'ken-burns-video'
  | 'scan-reveal';

export interface StudioMediaAsset {
  id: string;
  url: string;
  alt: string;
  title: string;
  categoryLabel: string;
  aspectHint: string;
  fallbackGradient: string;
  paletteSwatches: readonly [string, string, string, string];
}

export interface HeroShowcaseTile {
  id: string;
  assetId: string;
  engineName: string;
  creditLabel: string;
  motionMode: VisualMotionMode;
  badgeText: string;
  targetMode: StudioMode;
}

export interface CompareRenderOption {
  id: string;
  engineLabel: string;
  gatewayLabel: string;
  styleNote: string;
  assetId: string;
}

export interface SeoGalleryTile {
  id: string;
  assetId: string;
  caption: string;
  specLabel: string;
  motionMode: VisualMotionMode;
}

export const STUDIO_MEDIA_ASSETS: Record<string, StudioMediaAsset> = {
  'skincare-amber-macro': {
    id: 'skincare-amber-macro',
    url: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=1200&q=85',
    alt: 'Botol serum skincare kaca amber dengan pencahayaan studio editorial hangat',
    title: 'Botanical Amber Serum',
    categoryLabel: 'Product Macro',
    aspectHint: '4:5',
    fallbackGradient: 'radial-gradient(circle at 30% 25%, rgba(242,193,107,0.32), rgba(16,24,45,0.96) 72%)',
    paletteSwatches: ['#10182D', '#F2C16B', '#C98A4B', '#A8F0D6'],
  },
  'skincare-minimal-stone': {
    id: 'skincare-minimal-stone',
    url: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=1200&q=85',
    alt: 'Rangkaian botol perawatan kulit minimalis di atas batu natural dengan cahaya lembut',
    title: 'Travertine Skincare Line',
    categoryLabel: 'Editorial Beauty',
    aspectHint: '4:3',
    fallbackGradient: 'radial-gradient(circle at 70% 25%, rgba(168,240,214,0.28), rgba(16,24,45,0.96) 72%)',
    paletteSwatches: ['#15203B', '#A8F0D6', '#E5DCCD', '#8FEAFF'],
  },
  'skincare-dropper-glow': {
    id: 'skincare-dropper-glow',
    url: 'https://images.unsplash.com/photo-1608248597279-f99d160bfcbc?auto=format&fit=crop&w=1200&q=85',
    alt: 'Detail makro kemasan kosmetik dan tetes serum dengan kilau studio lembut',
    title: 'Macro Glass Refraction',
    categoryLabel: 'Cosmetic Print 4K',
    aspectHint: '16:9',
    fallbackGradient: 'radial-gradient(circle at 50% 20%, rgba(143,234,255,0.26), rgba(16,24,45,0.96) 72%)',
    paletteSwatches: ['#10182D', '#8FEAFF', '#F2C16B', '#DDE5F2'],
  },
  'coffee-pour-cinema': {
    id: 'coffee-pour-cinema',
    url: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=85',
    alt: 'Tuangan kopi artisan di meja kayu kafe dengan pencahayaan keemasan sinematik',
    title: 'Golden Hour Espresso Pour',
    categoryLabel: 'Video Synthesis',
    aspectHint: '16:9',
    fallbackGradient: 'radial-gradient(circle at 35% 30%, rgba(242,193,107,0.30), rgba(16,24,45,0.96) 75%)',
    paletteSwatches: ['#1E1410', '#D49452', '#F2C16B', '#A8B5CF'],
  },
  'coffee-latte-overhead': {
    id: 'coffee-latte-overhead',
    url: 'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=1200&q=85',
    alt: 'Flat-lay cangkir kopi latte dan biji sangrai dengan komposisi editorial kontras',
    title: 'Artisan Roast Flat-Lay',
    categoryLabel: 'Culinary Flat-Lay',
    aspectHint: '4:3',
    fallbackGradient: 'radial-gradient(circle at 60% 35%, rgba(212,148,82,0.28), rgba(16,24,45,0.96) 72%)',
    paletteSwatches: ['#15203B', '#D9A066', '#F4F7FB', '#8FEAFF'],
  },
  'coffee-espresso-macro': {
    id: 'coffee-espresso-macro',
    url: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=1200&q=85',
    alt: 'Foto makro cangkir espresso dengan krema keemasan di pencahayaan studio hangat',
    title: 'Crema Espresso Frame',
    categoryLabel: 'Motion Keyframe',
    aspectHint: '16:9',
    fallbackGradient: 'radial-gradient(circle at 40% 25%, rgba(242,193,107,0.28), rgba(16,24,45,0.96) 75%)',
    paletteSwatches: ['#181210', '#F2C16B', '#9D6438', '#A8F0D6'],
  },
  'fashion-editorial-coat': {
    id: 'fashion-editorial-coat',
    url: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&q=85',
    alt: 'Potret fashion editorial studio dengan tekstur kain tajam dan pencahayaan dramatis',
    title: 'Lookbook Studio Silhouette',
    categoryLabel: 'Studio Fashion',
    aspectHint: '4:5',
    fallbackGradient: 'radial-gradient(circle at 50% 20%, rgba(168,240,214,0.24), rgba(16,24,45,0.96) 75%)',
    paletteSwatches: ['#10182D', '#F2C16B', '#A8F0D6', '#8FEAFF'],
  },
  'fashion-runway-tailoring': {
    id: 'fashion-runway-tailoring',
    url: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1200&q=85',
    alt: 'Editorial busana kontemporer berlatar arsitektur bersih untuk katalog mode',
    title: 'Monochrome Tailoring',
    categoryLabel: 'Fashion Lookbook',
    aspectHint: '4:5',
    fallbackGradient: 'radial-gradient(circle at 60% 25%, rgba(143,234,255,0.22), rgba(16,24,45,0.96) 72%)',
    paletteSwatches: ['#10182D', '#CBD5E1', '#8FEAFF', '#F2C16B'],
  },
  'architecture-concrete-light': {
    id: 'architecture-concrete-light',
    url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=85',
    alt: 'Arsitektur interior modern dengan pencahayaan alami dan garis geometris tajam',
    title: 'Architectural Daylight',
    categoryLabel: 'Interior Cinema',
    aspectHint: '16:9',
    fallbackGradient: 'radial-gradient(circle at 70% 20%, rgba(143,234,255,0.26), rgba(16,24,45,0.96) 75%)',
    paletteSwatches: ['#15203B', '#8FEAFF', '#E2D8C8', '#A8F0D6'],
  },
  'architecture-pavilion-dusk': {
    id: 'architecture-pavilion-dusk',
    url: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85',
    alt: 'Ruang paviliun minimalis saat senja dengan refleksi kaca dan cahaya hangat',
    title: 'Twilight Glass Pavilion',
    categoryLabel: 'Cinematography',
    aspectHint: '16:9',
    fallbackGradient: 'radial-gradient(circle at 30% 25%, rgba(242,193,107,0.25), rgba(16,24,45,0.96) 75%)',
    paletteSwatches: ['#10182D', '#F2C16B', '#8FEAFF', '#A8B5CF'],
  },
  'culinary-gourmet-plating': {
    id: 'culinary-gourmet-plating',
    url: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1200&q=85',
    alt: 'Foto kuliner editorial sajian panggang di atas piring gelap dengan tekstur kaya',
    title: 'Artisan Culinary Master',
    categoryLabel: 'Culinary Macro',
    aspectHint: '16:9',
    fallbackGradient: 'radial-gradient(circle at 50% 25%, rgba(242,193,107,0.28), rgba(16,24,45,0.96) 72%)',
    paletteSwatches: ['#1A1618', '#F2C16B', '#C97B4B', '#A8F0D6'],
  },
  'culinary-artisan-bread': {
    id: 'culinary-artisan-bread',
    url: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1200&q=85',
    alt: 'Foto makro roti sourdough artisan dengan detail kerak dan taburan tepung tajam',
    title: 'Sourdough Crust Texture',
    categoryLabel: '4x Print Specimen',
    aspectHint: '16:9',
    fallbackGradient: 'radial-gradient(circle at 45% 25%, rgba(242,193,107,0.28), rgba(16,24,45,0.96) 75%)',
    paletteSwatches: ['#1E1916', '#F2C16B', '#C9985E', '#E8DFD1'],
  },
  'product-watch-macro': {
    id: 'product-watch-macro',
    url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1200&q=85',
    alt: 'Fotografi produk jam tangan minimalis dengan pencahayaan studio presisi tinggi',
    title: 'Precision Timepiece Studio',
    categoryLabel: 'Commercial Packshot',
    aspectHint: '1:1',
    fallbackGradient: 'radial-gradient(circle at 60% 25%, rgba(168,240,214,0.26), rgba(16,24,45,0.96) 75%)',
    paletteSwatches: ['#10182D', '#A8F0D6', '#F4F7FB', '#8FEAFF'],
  },
  'product-fragrance-glass': {
    id: 'product-fragrance-glass',
    url: 'https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=1200&q=85',
    alt: 'Botol parfum kaca mewah dengan pembiasan cahaya studio bersih dan tajam',
    title: 'Sculpted Fragrance Bottle',
    categoryLabel: 'Luxury Macro',
    aspectHint: '4:5',
    fallbackGradient: 'radial-gradient(circle at 50% 25%, rgba(242,193,107,0.26), rgba(16,24,45,0.96) 75%)',
    paletteSwatches: ['#15203B', '#F2C16B', '#8FEAFF', '#E5D3B3'],
  },
  'packaging-editorial-ceramic': {
    id: 'packaging-editorial-ceramic',
    url: 'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=1200&q=85',
    alt: 'Kemasan produk kosmetik modern dengan tata letak tipografi bersih dan warna netral',
    title: 'Clean Label Packaging',
    categoryLabel: 'Packaging & Typography',
    aspectHint: '4:5',
    fallbackGradient: 'radial-gradient(circle at 35% 25%, rgba(143,234,255,0.25), rgba(16,24,45,0.96) 75%)',
    paletteSwatches: ['#10182D', '#8FEAFF', '#F2C16B', '#DDE7F0'],
  },
  'botanical-drink-motion': {
    id: 'botanical-drink-motion',
    url: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=1200&q=85',
    alt: 'Minuman botani kristal dengan irisan jeruk dan refleksi cahaya studio segar',
    title: 'Citrus Refraction Motion',
    categoryLabel: 'Fluid Cinematography',
    aspectHint: '16:9',
    fallbackGradient: 'radial-gradient(circle at 55% 25%, rgba(168,240,214,0.28), rgba(16,24,45,0.96) 75%)',
    paletteSwatches: ['#10182D', '#A8F0D6', '#F2C16B', '#8FEAFF'],
  },
  'editorial-palette-cosmetic': {
    id: 'editorial-palette-cosmetic',
    url: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=1200&q=85',
    alt: 'Komposisi palet warna produk kecantikan untuk ekstraksi Brand Kit studio',
    title: 'Brand Kit Palette Source',
    categoryLabel: 'Color Extraction',
    aspectHint: '16:9',
    fallbackGradient: 'radial-gradient(circle at 40% 25%, rgba(255,122,138,0.22), rgba(16,24,45,0.96) 75%)',
    paletteSwatches: ['#10182D', '#A8F0D6', '#F2C16B', '#FF7A8A'],
  },
  'editorial-retail-bag': {
    id: 'editorial-retail-bag',
    url: 'https://images.unsplash.com/photo-1534452203293-494d7ddbf7e0?auto=format&fit=crop&w=1200&q=85',
    alt: 'Kemasan belanja merek butik dengan pencahayaan studio lembut dan tekstur kertas',
    title: 'Boutique Brand Identity',
    categoryLabel: 'UMKM Brand Asset',
    aspectHint: '4:3',
    fallbackGradient: 'radial-gradient(circle at 50% 25%, rgba(168,240,214,0.24), rgba(16,24,45,0.96) 75%)',
    paletteSwatches: ['#15203B', '#A8F0D6', '#F2C16B', '#E2E8F0'],
  },
};

export const HERO_SHOWCASE_TILES: readonly HeroShowcaseTile[] = [
  {
    id: 'showcase-gemini-skincare',
    assetId: 'skincare-amber-macro',
    engineName: 'Gemini Image Engine',
    creditLabel: '2 kredit',
    motionMode: 'static-zoom',
    badgeText: 'Editorial Packshot',
    targetMode: 'image',
  },
  {
    id: 'showcase-kling-coffee',
    assetId: 'coffee-pour-cinema',
    engineName: 'Kling Multi-Shot',
    creditLabel: '25 kredit / 5 dtk',
    motionMode: 'ken-burns-video',
    badgeText: '5s · LIVE MOTION',
    targetMode: 'video',
  },
  {
    id: 'showcase-flux-fashion',
    assetId: 'fashion-editorial-coat',
    engineName: 'Flux Pro Series',
    creditLabel: '2 kredit',
    motionMode: 'static-zoom',
    badgeText: 'Lookbook Seed',
    targetMode: 'image',
  },
  {
    id: 'showcase-veo-pavilion',
    assetId: 'architecture-pavilion-dusk',
    engineName: 'Veo Video Engine',
    creditLabel: '50 kredit / 5 dtk',
    motionMode: 'ken-burns-video',
    badgeText: '5s · LIVE MOTION',
    targetMode: 'video',
  },
  {
    id: 'showcase-gpt-packaging',
    assetId: 'packaging-editorial-ceramic',
    engineName: 'GPT Image Engine',
    creditLabel: '4 kredit',
    motionMode: 'static-zoom',
    badgeText: 'Kemasan Presisi',
    targetMode: 'compare',
  },
  {
    id: 'showcase-upscale-print',
    assetId: 'product-fragrance-glass',
    engineName: 'CIL 4x Upscaler',
    creditLabel: '2 kredit / aset',
    motionMode: 'scan-reveal',
    badgeText: '4096 × 2304px',
    targetMode: 'upscale',
  },
] as const;

export const HERO_COMPARE_RENDERS: readonly CompareRenderOption[] = [
  {
    id: 'cmp-gemini',
    engineLabel: 'Gemini Image Engine',
    gatewayLabel: 'Google Gateway',
    styleNote: 'Keseimbangan cahaya natural & warna kemasan akurat',
    assetId: 'skincare-amber-macro',
  },
  {
    id: 'cmp-flux',
    engineLabel: 'Flux Pro Series',
    gatewayLabel: 'Fal.ai Gateway',
    styleNote: 'Tekstur batu travertine & serat kertas sangat organik',
    assetId: 'skincare-minimal-stone',
  },
  {
    id: 'cmp-gpt',
    engineLabel: 'GPT Image Engine',
    gatewayLabel: 'OpenAI Gateway',
    styleNote: 'Komposisi tipografi label tajam & jarak spasial presisi',
    assetId: 'packaging-editorial-ceramic',
  },
  {
    id: 'cmp-seed',
    engineLabel: 'Studio Seed Lock',
    gatewayLabel: 'CIL Orchestrator',
    styleNote: 'Kontras editorial dramatis siap rantai ke 4x Upscale',
    assetId: 'product-fragrance-glass',
  },
] as const;

export const REGISTRY_MEDIA_MAP: Record<
  string,
  {
    assetId: string;
    motionMode: VisualMotionMode;
    overlayTag: string;
  }
> = {
  'gemini-image': {
    assetId: 'skincare-amber-macro',
    motionMode: 'static-zoom',
    overlayTag: '2048px · Studio Komersial',
  },
  'flux-pro': {
    assetId: 'fashion-editorial-coat',
    motionMode: 'static-zoom',
    overlayTag: 'Seed Deterministik',
  },
  'gpt-image': {
    assetId: 'packaging-editorial-ceramic',
    motionMode: 'static-zoom',
    overlayTag: 'Tipografi & Layout Presisi',
  },
  'cil-upscale-4x': {
    assetId: 'product-fragrance-glass',
    motionMode: 'scan-reveal',
    overlayTag: '1x Draft vs 4x Print',
  },
  'kling-omni': {
    assetId: 'coffee-pour-cinema',
    motionMode: 'ken-burns-video',
    overlayTag: '5s · LIVE MOTION',
  },
  'veo-video': {
    assetId: 'architecture-pavilion-dusk',
    motionMode: 'ken-burns-video',
    overlayTag: '5s · LIVE MOTION',
  },
  'cil-deterministic-suite': {
    assetId: 'editorial-palette-cosmetic',
    motionMode: 'static-zoom',
    overlayTag: '0 Kredit · Lokal Instan',
  },
};

export const SEO_GALLERY_MAP: Record<string, readonly [SeoGalleryTile, SeoGalleryTile, SeoGalleryTile]> = {
  'gemini-image': [
    {
      id: 'gem-1',
      assetId: 'skincare-amber-macro',
      caption: 'Katalog Botol Serum Kaca Amber',
      specLabel: '2 kredit · 4:5 · Google Gateway',
      motionMode: 'static-zoom',
    },
    {
      id: 'gem-2',
      assetId: 'coffee-latte-overhead',
      caption: 'Flat-Lay Kuliner Artisan',
      specLabel: '2 kredit · 1:1 · Pencahayaan Jendela',
      motionMode: 'static-zoom',
    },
    {
      id: 'gem-3',
      assetId: 'product-watch-macro',
      caption: 'Packshot Aksesori Presisi',
      specLabel: '2 kredit · 4:5 · Warna Merek Konsisten',
      motionMode: 'static-zoom',
    },
  ],
  'flux-pro': [
    {
      id: 'flux-1',
      assetId: 'fashion-editorial-coat',
      caption: 'Lookbook Studio Tekstur Kain',
      specLabel: '2 kredit · Seed Terkunci · 50mm',
      motionMode: 'static-zoom',
    },
    {
      id: 'flux-2',
      assetId: 'architecture-concrete-light',
      caption: 'Arsitektur Interior Cahaya Sore',
      specLabel: '2 kredit · 16:9 · Fal.ai Gateway',
      motionMode: 'static-zoom',
    },
    {
      id: 'flux-3',
      assetId: 'fashion-runway-tailoring',
      caption: 'Katalog Mode Kontemporer',
      specLabel: '2 kredit · 4:5 · Fotorealisme Alami',
      motionMode: 'static-zoom',
    },
  ],
  'gpt-image': [
    {
      id: 'gpt-1',
      assetId: 'packaging-editorial-ceramic',
      caption: 'Kemasan Minimalis Tipografi Tajam',
      specLabel: '4 kredit · Label Akurat · OpenAI',
      motionMode: 'static-zoom',
    },
    {
      id: 'gpt-2',
      assetId: 'editorial-retail-bag',
      caption: 'Identitas Kemasan Retail UMKM',
      specLabel: '4 kredit · Multi-Objek Spasial',
      motionMode: 'static-zoom',
    },
    {
      id: 'gpt-3',
      assetId: 'skincare-minimal-stone',
      caption: 'Komposisi Produk Multi-Elemen',
      specLabel: '4 kredit · Instruksi Kompleks',
      motionMode: 'static-zoom',
    },
  ],
  'cil-upscale-4x': [
    {
      id: 'up-1',
      assetId: 'product-fragrance-glass',
      caption: 'Rekonstruksi Kaca Parfum 4096px',
      specLabel: '2 kredit · 4x Print Master',
      motionMode: 'scan-reveal',
    },
    {
      id: 'up-2',
      assetId: 'culinary-artisan-bread',
      caption: 'Pemulihan Tekstur Kuliner Makro',
      specLabel: '2 kredit · 300 DPI Tanpa Plastik',
      motionMode: 'scan-reveal',
    },
    {
      id: 'up-3',
      assetId: 'skincare-dropper-glow',
      caption: 'Ketajaman Teks Label Kemasan',
      specLabel: '2 kredit · Rasio Asli Terjaga',
      motionMode: 'scan-reveal',
    },
  ],
  'kling-omni': [
    {
      id: 'kl-1',
      assetId: 'coffee-pour-cinema',
      caption: 'Orbit Tuangan Kopi 24fps',
      specLabel: '25 kredit / 5 dtk · Fal.ai Gateway',
      motionMode: 'ken-burns-video',
    },
    {
      id: 'kl-2',
      assetId: 'botanical-drink-motion',
      caption: 'Klip Minuman Botani Refleksi Kaca',
      specLabel: '25 kredit / 5 dtk · 1080p Motion',
      motionMode: 'ken-burns-video',
    },
    {
      id: 'kl-3',
      assetId: 'product-watch-macro',
      caption: 'Reveal Produk Iklan 5 Detik',
      specLabel: '25 kredit / 5 dtk · Multi-Shot',
      motionMode: 'ken-burns-video',
    },
  ],
  'veo-video': [
    {
      id: 'veo-1',
      assetId: 'architecture-pavilion-dusk',
      caption: 'Sinematografi Paviliun Senja',
      specLabel: '50 kredit / 5 dtk · Google Gateway',
      motionMode: 'ken-burns-video',
    },
    {
      id: 'veo-2',
      assetId: 'coffee-espresso-macro',
      caption: 'Dolly-In Espresso Golden Hour',
      specLabel: '50 kredit / 5 dtk · Fisika Cairan',
      motionMode: 'ken-burns-video',
    },
    {
      id: 'veo-3',
      assetId: 'culinary-gourmet-plating',
      caption: 'Komersial Kuliner Pencahayaan Studio',
      specLabel: '50 kredit / 5 dtk · 1080p Flagship',
      motionMode: 'ken-burns-video',
    },
  ],
  'cil-deterministic-suite': [
    {
      id: 'det-1',
      assetId: 'editorial-palette-cosmetic',
      caption: 'Ekstraktor Palet Hex Otomatis',
      specLabel: '0 kredit (Unlimited) · Brand Kit',
      motionMode: 'static-zoom',
    },
    {
      id: 'det-2',
      assetId: 'editorial-retail-bag',
      caption: 'Generator QR Kemasan Vektor',
      specLabel: '0 kredit (Unlimited) · SVG Presisi',
      motionMode: 'scan-reveal',
    },
    {
      id: 'det-3',
      assetId: 'coffee-pour-cinema',
      caption: 'Kompresor Video Siap Unggah',
      specLabel: '0 kredit (Unlimited) · Lokal Instan',
      motionMode: 'ken-burns-video',
    },
  ],
};
