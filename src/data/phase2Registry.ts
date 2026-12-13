import { StudioMode } from './studioRegistry';

export type ModelRegistryCategory = 'image' | 'video' | 'utility';

export type ModelRegistryFilter = 'all' | ModelRegistryCategory;

export type CurrencyCode = 'IDR' | 'USD';

export type BillingCycle = 'monthly' | 'yearly';

export interface RegistryModelItem {
  id: string;
  name: string;
  providerGateway: string;
  category: ModelRegistryCategory;
  speedTier: string;
  description: string;
  creditCost: number;
  creditLabel: string;
  studioMode: StudioMode;
  targetConsoleModelId: string;
}

export interface ClosedLoopStep {
  number: string;
  title: string;
  description: string;
  targetMode: StudioMode;
}

export interface PricingTier {
  id: string;
  name: string;
  segment: string;
  tagline: string;
  creditsPerMonth: number;
  creditsLabel: string;
  seatsLabel: string;
  capacitySummary: string;
  highlighted: boolean;
  badgeLabel?: string;
  prices: {
    IDR: {
      monthly: string;
      yearly: string;
      monthlyCaption: string;
      yearlyNote: string;
    };
    USD: {
      monthly: string;
      yearly: string;
      monthlyCaption: string;
      yearlyNote: string;
    };
  };
  features: readonly string[];
  ctaLabel: string;
}

export interface TopUpPack {
  id: string;
  name: string;
  credits: number;
  creditsLabel: string;
  note: string;
  prices: {
    IDR: string;
    USD: string;
  };
}

export const REGISTRY_FILTER_TABS: readonly {
  id: ModelRegistryFilter;
  label: string;
}[] = [
  { id: 'all', label: 'Semua Engine' },
  { id: 'image', label: 'Image Generation' },
  { id: 'video', label: 'Video Synthesis' },
  { id: 'utility', label: 'Utilitas & 4x Upscale' },
] as const;

export const MODEL_REGISTRY: readonly RegistryModelItem[] = [
  {
    id: 'gemini-image',
    name: 'Gemini Image Engine',
    providerGateway: 'Google Gateway',
    category: 'image',
    speedTier: 'Cepat',
    description:
      'Visual komersial beresolusi tinggi dengan kepatuhan komposisi studio, pencahayaan natural, dan akurasi warna merek.',
    creditCost: 2,
    creditLabel: '2 kredit / gambar',
    studioMode: 'image',
    targetConsoleModelId: 'gemini-image',
  },
  {
    id: 'flux-pro',
    name: 'Flux Pro Series',
    providerGateway: 'Fal.ai Gateway',
    category: 'image',
    speedTier: 'Cepat',
    description:
      'Tekstur fotorealistis untuk fashion lookbook, arsitektur interior, dan iterasi produk berbasis kontrol seed deterministik.',
    creditCost: 2,
    creditLabel: '2 kredit / gambar',
    studioMode: 'image',
    targetConsoleModelId: 'flux-pro',
  },
  {
    id: 'gpt-image',
    name: 'GPT Image Engine',
    providerGateway: 'OpenAI Gateway',
    category: 'image',
    speedTier: 'Cepat',
    description:
      'Unggul pada tata letak poster kampanye, label kemasan dengan teks presisi, serta instruksi visual kompleks multi-objek.',
    creditCost: 4,
    creditLabel: '4 kredit / gambar',
    studioMode: 'image',
    targetConsoleModelId: 'gpt-image',
  },
  {
    id: 'cil-upscale-4x',
    name: 'CIL Precision 4x Upscaler',
    providerGateway: 'CIL Imaging Worker',
    category: 'utility',
    speedTier: 'Cepat',
    description:
      'Rekonstruksi resolusi 4x hingga 4096 × 2304px untuk kebutuhan cetak katalog dan poster sambil mempertahankan tekstur asli.',
    creditCost: 2,
    creditLabel: '2 kredit / aset',
    studioMode: 'upscale',
    targetConsoleModelId: 'cil-upscale-4x',
  },
  {
    id: 'kling-omni',
    name: 'Kling Multi-Shot',
    providerGateway: 'Fal.ai Gateway',
    category: 'video',
    speedTier: 'Sinematik',
    description:
      'Klip iklan 5 detik beresolusi 1080p dengan konsistensi subjek produk dan transisi multi-shot yang halus.',
    creditCost: 25,
    creditLabel: '25 kredit / 5 dtk',
    studioMode: 'video',
    targetConsoleModelId: 'kling-omni',
  },
  {
    id: 'veo-video',
    name: 'Veo Video Engine',
    providerGateway: 'Google Gateway',
    category: 'video',
    speedTier: 'Sinematik',
    description:
      'Sintesis video komersial flagship 1080p dengan fisika cahaya alami, pergerakan kamera presisi, dan kontinuitas frame stabil.',
    creditCost: 50,
    creditLabel: '50 kredit / 5 dtk',
    studioMode: 'video',
    targetConsoleModelId: 'veo-video',
  },
  {
    id: 'cil-deterministic-suite',
    name: 'Palette, QR & Video Compressor',
    providerGateway: 'CIL Local Worker',
    category: 'utility',
    speedTier: 'Instan',
    description:
      'Ekstraksi palet warna merek, generator QR kampanye vektor, dan kompresor video siap tayang tanpa memotong saldo kredit.',
    creditCost: 0,
    creditLabel: '0 kredit (Unlimited)',
    studioMode: 'upscale',
    targetConsoleModelId: 'cil-upscale-4x',
  },
] as const;

export const CLOSED_CREATIVE_LOOP_STEPS: readonly ClosedLoopStep[] = [
  {
    number: '01',
    title: '4-Engine Compare',
    description:
      'Uji satu prompt master serentak di 4 engine unggulan untuk mengunci komposisi dan karakter pencahayaan terbaik (10 kredit / 4 hasil).',
    targetMode: 'compare',
  },
  {
    number: '02',
    title: '4x Precision Upscale',
    description:
      'Rekonstruksi detail serat, kilau kaca, dan tipografi kemasan hingga 4096 × 2304px siap cetak komersial (2 kredit / aset).',
    targetMode: 'upscale',
  },
  {
    number: '03',
    title: 'Asset-ID Video Chain',
    description:
      'Teruskan gambar terkurasi langsung melalui Asset-ID ke sintesis video agar identitas produk tetap konsisten.',
    targetMode: 'video',
  },
] as const;

export const PRICING_TIERS: readonly PricingTier[] = [
  {
    id: 'starter-micro',
    name: 'Starter Micro',
    segment: 'Personal & Uji Produksi',
    tagline: 'Langkah efisien untuk kreator solo dan pengujian workflow produksi AI.',
    creditsPerMonth: 100,
    creditsLabel: '100 Subscription Credits/bln',
    seatsLabel: '1 Akun Personal',
    capacitySummary:
      'Hingga 50 gambar standard, 50x 4x upscale, atau 4 video 5 dtk',
    highlighted: false,
    prices: {
      IDR: {
        monthly: 'Rp48.000',
        yearly: 'Rp40.800',
        monthlyCaption: '/ bln · batal kapan saja',
        yearlyNote: '/ bln · ditagih Rp489.600/thn',
      },
      USD: {
        monthly: '$3',
        yearly: '$2.55',
        monthlyCaption: '/ mo · cancel anytime',
        yearlyNote: '/ mo · billed $30.60/yr',
      },
    },
    features: [
      'Hingga 50 gambar standard, 50x 4x upscale, atau 4 video 5 dtk',
      'Utilitas deterministik 0 kredit (Palette, QR & Video Compressor)',
      'Auto-refund kredit instan jika hasil terblokir moderasi',
      'Pembayaran QRIS / VA / e-Wallet (IDR) & Kartu Global (USD)',
      'Pembatalan 1-klik & isolasi data patuh UU PDP No. 27/2022',
    ],
    ctaLabel: 'Pilih Starter Micro',
  },
  {
    id: 'creator-studio',
    name: 'Creator Studio',
    segment: 'Paling Diminati · Kreator & Solo Brand',
    tagline: 'Keseimbangan ideal untuk brand independen, katalog produk, dan kampanye rutin.',
    creditsPerMonth: 300,
    creditsLabel: '300 Subscription Credits/bln',
    seatsLabel: '1 Akun + Brand Kit',
    capacitySummary:
      'Hingga 150 gambar standard, 30x 4-Engine Compare, atau 12 video 5 dtk',
    highlighted: true,
    badgeLabel: 'Paling Diminati',
    prices: {
      IDR: {
        monthly: 'Rp128.000',
        yearly: 'Rp108.800',
        monthlyCaption: '/ bln · batal kapan saja',
        yearlyNote: '/ bln · ditagih Rp1.305.600/thn',
      },
      USD: {
        monthly: '$8',
        yearly: '$6.80',
        monthlyCaption: '/ mo · cancel anytime',
        yearlyNote: '/ mo · billed $81.60/yr',
      },
    },
    features: [
      'Hingga 150 gambar standard, 30x 4-Engine Compare, atau 12 video 5 dtk',
      'Brand Kit & Locked Recipe untuk konsistensi visual lintas aset',
      'Utilitas deterministik 0 kredit & auto-refund moderasi instan',
      'Pembayaran QRIS / VA / e-Wallet (IDR) & Kartu Global (USD)',
      'Pembatalan 1-klik & isolasi data patuh UU PDP No. 27/2022',
    ],
    ctaLabel: 'Mulai Creator Studio',
  },
  {
    id: 'pro-umkm-tim',
    name: 'Pro UMKM & Tim',
    segment: 'Multi-Tenant · Tim & UMKM',
    tagline: 'Workspace kolaboratif untuk tim kreatif UMKM dengan kuota kredit terpusat.',
    creditsPerMonth: 600,
    creditsLabel: '600 Subscription Credits/bln',
    seatsLabel: 'Hingga 3 Anggota Tim',
    capacitySummary:
      'Hingga 300 gambar standard, 60x 4-Engine Compare, atau 24 video 5 dtk + kuota tim',
    highlighted: false,
    prices: {
      IDR: {
        monthly: 'Rp240.000',
        yearly: 'Rp204.000',
        monthlyCaption: '/ bln · batal kapan saja',
        yearlyNote: '/ bln · ditagih Rp2.448.000/thn',
      },
      USD: {
        monthly: '$15',
        yearly: '$12.75',
        monthlyCaption: '/ mo · cancel anytime',
        yearlyNote: '/ mo · billed $153/yr',
      },
    },
    features: [
      'Hingga 300 gambar standard, 60x 4-Engine Compare, atau 24 video 5 dtk + kuota tim',
      'Shared Workspace hingga 3 anggota tim dengan kontrol akses terstruktur',
      'Utilitas deterministik 0 kredit & auto-refund moderasi instan',
      'Pembayaran QRIS / VA / e-Wallet (IDR) & Kartu Global (USD)',
      'Pembatalan 1-klik & isolasi data ketat UU PDP No. 27/2022',
    ],
    ctaLabel: 'Pilih Pro UMKM & Tim',
  },
] as const;

export const TOPUP_PACKS: readonly TopUpPack[] = [
  {
    id: 'topup-ringan',
    name: 'Top-Up Ringan',
    credits: 180,
    creditsLabel: '+180 Kredit',
    note: 'Rollover permanen · Tidak pernah hangus',
    prices: {
      IDR: 'Rp80.000',
      USD: '$5',
    },
  },
  {
    id: 'topup-produksi',
    name: 'Top-Up Produksi',
    credits: 400,
    creditsLabel: '+400 Kredit',
    note: 'Rollover permanen · Cocok untuk batch video & compare',
    prices: {
      IDR: 'Rp160.000',
      USD: '$10',
    },
  },
  {
    id: 'topup-kampanye',
    name: 'Top-Up Kampanye',
    credits: 620,
    creditsLabel: '+620 Kredit',
    note: 'Rollover permanen · Cadangan kampanye musiman tim',
    prices: {
      IDR: 'Rp240.000',
      USD: '$15',
    },
  },
] as const;
