export type StudioMode = 'image' | 'video' | 'compare' | 'upscale';

export type AspectRatioOption = '1:1' | '4:5' | '16:9' | '9:16';

export interface AIModelSpec {
  id: string;
  name: string;
  providerGroup: string;
  category: StudioMode;
  creditCost: number;
  creditEstimateText: string;
  unitLabel: string;
  maxResolution: string;
  avgLatencySec: number;
  isDeterministic: boolean;
}

export interface CreditPolicy {
  subscriptionExpiresMonthly: true;
  topUpNeverExpires: true;
  burnPriority: 'SUBSCRIPTION_FIRST';
  autoRefundOnModeration: true;
}

export interface QuickRecipe {
  id: string;
  label: string;
  mode: StudioMode;
  defaultRatio: AspectRatioOption;
  promptText: string;
}

export interface StudioModeMeta {
  id: StudioMode;
  tabLabel: string;
  shortLabel: string;
  placeholder: string;
  ctaLabel: string;
  showAspectRatio: boolean;
  helperHint: string;
}

export interface StudioEngineNavItem {
  id: StudioMode;
  title: string;
  description: string;
  href: string;
}

export interface SampleReferenceAsset {
  id: string;
  label: string;
  fileName: string;
  dimensions: string;
}

export const CREDIT_POLICY: CreditPolicy = {
  subscriptionExpiresMonthly: true,
  topUpNeverExpires: true,
  burnPriority: 'SUBSCRIPTION_FIRST',
  autoRefundOnModeration: true,
};

export const ASPECT_RATIO_OPTIONS: readonly AspectRatioOption[] = [
  '1:1',
  '4:5',
  '16:9',
  '9:16',
] as const;

export const STUDIO_MODES: readonly StudioModeMeta[] = [
  {
    id: 'image',
    tabLabel: 'Image Studio',
    shortLabel: 'Image',
    placeholder:
      'Deskripsikan adegan visual komersial Anda: pencahayaan studio, tekstur produk, komposisi lensa, dan nuansa warna merek...',
    ctaLabel: 'Hasilkan Visual di Studio',
    showAspectRatio: true,
    helperHint: 'Kontrol seed deterministik & konsistensi merek',
  },
  {
    id: 'video',
    tabLabel: 'Video Studio',
    shortLabel: 'Video',
    placeholder:
      'Deskripsikan pergerakan kamera sinematik, durasi transisi, dinamika cahaya, dan subjek utama klip Anda...',
    ctaLabel: 'Sintesis Video di Studio',
    showAspectRatio: true,
    helperHint: 'Gerak halus 24fps & konsistensi frame awal',
  },
  {
    id: 'compare',
    tabLabel: '4-Engine Compare',
    shortLabel: 'Compare',
    placeholder:
      'Masukkan satu prompt master untuk dibandingkan serentak pada 4 engine AI berbeda dalam satu kanvas paralel...',
    ctaLabel: 'Bandingkan 4 Engine',
    showAspectRatio: true,
    helperHint: '4 engine paralel · estimasi kredit tunggal',
  },
  {
    id: 'upscale',
    tabLabel: '4x Upscale',
    shortLabel: '4x Upscale',
    placeholder:
      'Catatan restorasi detail opsional (mis. pertahankan serat kain alami, tajamkan tipografi kemasan, tanpa efek plastik)...',
    ctaLabel: 'Tingkatkan Resolusi 4x',
    showAspectRatio: false,
    helperHint: 'Rasio asli dipertahankan · siap cetak 4K/8K',
  },
] as const;

export const STUDIO_ENGINE_NAV_ITEMS: readonly StudioEngineNavItem[] = [
  {
    id: 'image',
    title: 'Image Orchestrator',
    description: 'Produksi visual komersial multi-model dengan konsistensi merek.',
    href: '#action-console',
  },
  {
    id: 'video',
    title: 'Video Synthesis',
    description: 'Klip sinematik presisi tinggi dengan arahan gerak kamera terukur.',
    href: '#action-console',
  },
  {
    id: 'compare',
    title: '4-Engine Compare',
    description: 'Evaluasi 4 model terdepan berdampingan dari satu prompt master.',
    href: '#action-console',
  },
  {
    id: 'upscale',
    title: '4x Print Upscaler & Utilities',
    description: 'Peningkatan resolusi siap cetak 4x sambil menjaga detail organik.',
    href: '#action-console',
  },
] as const;

export const AI_MODEL_REGISTRY: readonly AIModelSpec[] = [
  // Image Studio models
  {
    id: 'auto-best-image',
    name: 'Auto Best Route',
    providerGroup: 'Rute Otomatis CIL',
    category: 'image',
    creditCost: 2,
    creditEstimateText: 'Mulai 2 kredit / gambar',
    unitLabel: 'per gambar',
    maxResolution: '2048 × 2048',
    avgLatencySec: 4.5,
    isDeterministic: true,
  },
  {
    id: 'gemini-image',
    name: 'Gemini Image Engine',
    providerGroup: 'Google Gateway',
    category: 'image',
    creditCost: 2,
    creditEstimateText: '2 kredit / gambar',
    unitLabel: 'per gambar',
    maxResolution: '2048 × 2048',
    avgLatencySec: 4.2,
    isDeterministic: true,
  },
  {
    id: 'flux-pro',
    name: 'Flux Pro Series',
    providerGroup: 'Fal.ai Gateway',
    category: 'image',
    creditCost: 2,
    creditEstimateText: '2 kredit / gambar',
    unitLabel: 'per gambar',
    maxResolution: '2048 × 2048',
    avgLatencySec: 4.8,
    isDeterministic: true,
  },
  {
    id: 'gpt-image',
    name: 'GPT Image Engine',
    providerGroup: 'OpenAI Gateway',
    category: 'image',
    creditCost: 4,
    creditEstimateText: '4 kredit / gambar',
    unitLabel: 'per gambar',
    maxResolution: '2048 × 2048',
    avgLatencySec: 6.0,
    isDeterministic: false,
  },

  // Video Studio models
  {
    id: 'auto-best-video',
    name: 'Auto Best Route',
    providerGroup: 'Rute Otomatis CIL',
    category: 'video',
    creditCost: 25,
    creditEstimateText: 'Mulai 25 kredit / 5 dtk',
    unitLabel: 'per 5 dtk',
    maxResolution: '1080p · 24fps',
    avgLatencySec: 21.0,
    isDeterministic: false,
  },
  {
    id: 'kling-omni',
    name: 'Kling Multi-Shot',
    providerGroup: 'Fal.ai Gateway',
    category: 'video',
    creditCost: 25,
    creditEstimateText: '25 kredit / 5 dtk',
    unitLabel: 'per 5 dtk',
    maxResolution: '1080p · 24fps',
    avgLatencySec: 22.5,
    isDeterministic: false,
  },
  {
    id: 'veo-video',
    name: 'Veo Video Engine',
    providerGroup: 'Google Gateway',
    category: 'video',
    creditCost: 50,
    creditEstimateText: '50 kredit / 5 dtk',
    unitLabel: 'per 5 dtk',
    maxResolution: '1080p · 24fps',
    avgLatencySec: 28.0,
    isDeterministic: false,
  },

  // 4-Engine Compare mode
  {
    id: 'compare-quad-parallel',
    name: '4-Engine Compare (Paralel)',
    providerGroup: 'Multi-Gateway Orchestrator',
    category: 'compare',
    creditCost: 10,
    creditEstimateText: '10 kredit / 4 hasil',
    unitLabel: 'per 4 hasil',
    maxResolution: '4 × 1536px',
    avgLatencySec: 6.8,
    isDeterministic: true,
  },

  // 4x Upscale mode
  {
    id: 'cil-upscale-4x',
    name: 'CIL Precision 4x Upscaler',
    providerGroup: 'CIL Imaging Worker',
    category: 'upscale',
    creditCost: 2,
    creditEstimateText: '2 kredit / aset',
    unitLabel: 'per aset',
    maxResolution: '4096 × 2304px (Siap Cetak)',
    avgLatencySec: 4.1,
    isDeterministic: true,
  },
] as const;

export const QUICK_RECIPES: readonly QuickRecipe[] = [
  {
    id: 'recipe-skincare-editorial',
    label: 'Botol Skincare Editorial',
    mode: 'image',
    defaultRatio: '4:5',
    promptText:
      'Foto produk komersial botol serum kaca amber di atas batu travertine hangat, cahaya matahari pagi lembut dari samping, bayangan arsitektural halus, lensa makro 85mm, estetika editorial minimalis.',
  },
  {
    id: 'recipe-coffee-motion',
    label: 'Klip Kopi Sinematik 5 dtk',
    mode: 'video',
    defaultRatio: '16:9',
    promptText:
      'Pergerakan kamera dolly-in perlahan menuju tuangan espresso ke gelas kristal bening, uap tipis diterangi cahaya keemasan pagi di kafe kontemporer, 24fps sinematik dengan kedalaman ruang sempit.',
  },
  {
    id: 'recipe-quad-packaging',
    label: 'Uji Kemasan 4 Engine',
    mode: 'compare',
    defaultRatio: '1:1',
    promptText:
      'Desain kemasan kopi artisan kertas linen matte dengan emboss emas tipis dan tipografi bersih, diletakkan di meja kayu gelap dengan pencahayaan studio komersial terarah.',
  },
  {
    id: 'recipe-lookbook-4x',
    label: 'Restorasi Cetak Lookbook 4x',
    mode: 'upscale',
    defaultRatio: '4:5',
    promptText:
      'Tingkatkan ketajaman serat tenun batik kontemporer dan detail lipatan kain untuk kebutuhan katalog cetak 300 DPI, pertahankan tekstur kulit alami tanpa penghalusan berlebih.',
  },
] as const;

export const SAMPLE_REFERENCE_ASSETS: readonly SampleReferenceAsset[] = [
  {
    id: 'ref-brand-lookbook',
    label: 'Panduan Palet & Cahaya Merek',
    fileName: 'brand-palette-travertine-v2.png',
    dimensions: '1600 × 2000',
  },
  {
    id: 'ref-product-silhouette',
    label: 'Siluet Kemasan Produk UMKM',
    fileName: 'kemasan-botol-amber-raw.webp',
    dimensions: '1440 × 1440',
  },
] as const;

export const TRUST_POLICY_ITEMS = [
  {
    id: 'auto-refund',
    label: 'Auto-refund kredit jika terblokir moderasi',
  },
  {
    id: 'permanent-topup',
    label: 'Kredit top-up tidak pernah hangus',
  },
  {
    id: 'multi-tenant',
    label: 'Siap Multi-Tenant Tim & UMKM (IDR / USD)',
  },
] as const;
