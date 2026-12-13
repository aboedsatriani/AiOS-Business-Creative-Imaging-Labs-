import type {
  CatalogItem,
  DeterministicMathResult,
  MasterFormulaContract,
  PulseSignal,
  StaffMember,
  WorkspaceOperationalState,
} from '../types/formula-ui.types';

export const STUDIO_GENERATED_IMAGES = {
  amberSerum: '/src/assets/images/studio_amber_serum_campaign_1796914817887.jpg',
  botanicalMist: '/src/assets/images/studio_botanical_mist_flatlay_1796914925492.jpg',
  artisanCoffret: '/src/assets/images/studio_artisan_coffret_banner_1796914819756.jpg',
  kaolinMask: '/src/assets/images/sku_kaolin_detox_mask_1796987555457.jpg',
  chamomileBalm: '/src/assets/images/sku_chamomile_night_balm_1796987521122.jpg',
  cedarwoodOil: '/src/assets/images/sku_cedarwood_body_oil_1796987517387.jpg',
} as const;

export function formatIdr(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat('id-ID').format(abs);
  return amount < 0 ? `-Rp${formatted}` : `Rp${formatted}`;
}

export function formatIdrCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp${(abs / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp${(abs / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  }
  return formatIdr(amount);
}

export function getCatalogItemTotalHpp(item: CatalogItem): number {
  const { materials, packaging, overhead, channelFee } = item.hppBreakdown;
  return materials + packaging + overhead + channelFee;
}

export function getCatalogItemMarginPct(item: CatalogItem): number {
  if (item.sellingPrice <= 0) return 0;
  const hpp = getCatalogItemTotalHpp(item);
  return Number((((item.sellingPrice - hpp) / item.sellingPrice) * 100).toFixed(1));
}

export function getCatalogItemTiedCapital(item: CatalogItem): number {
  return getCatalogItemTotalHpp(item) * item.stockUnits;
}

export function getSlowMovingItems(items: CatalogItem[]): CatalogItem[] {
  return items.filter(
    (item) => item.stockStatus === 'Mengendap' || item.daysIdle > 21,
  );
}

export function calculateStaffOvertimePay(staff: StaffMember): number {
  const hourlyRate = Math.round(staff.baseSalary / 173);
  return Math.round(staff.overtimeHours * hourlyRate * 1.5);
}

export function calculateStaffNetPay(staff: StaffMember): number {
  return (
    staff.baseSalary +
    calculateStaffOvertimePay(staff) +
    staff.commission -
    staff.deductions
  );
}

export const MASTER_FORMULAS: readonly MasterFormulaContract[] = [
  {
    id: 'growth.clearance_promo_campaign',
    pillar: 'pulse',
    title: 'Promo Cuci Gudang Aman Margin',
    actionLabel: 'Jalankan Promo Cuci Gudang',
    outcomeSummary:
      'Batas diskon aman berbasis HPP + 3 sudut naskah promo cairkan modal stok mengendap dalam 7 hari.',
    estimatedDuration: '12–18 dtk',
    dataSources: ['Tersambung ke Katalog Mengendap & Brand DNA'],
    presets: ['SOLOPRENEUR', 'GROWTH', 'SCALE'],
    goalCategory: 'ads',
    outputAspectRatio: '4:5',
    contextBinding: {
      includeBrandDna: true,
      entityType: 'slow_skus',
      entityLabel: '3 SKU Mengendap (>21 hari)',
    },
    userInputs: [
      {
        id: 'discountCapPct',
        label: 'Batas Diskon Maksimal',
        type: 'segmented',
        defaultValue: '15',
        options: [
          { label: '10% Konservatif', value: '10' },
          { label: '15% Seimbang', value: '15' },
          { label: '22% Agresif', value: '22' },
        ],
      },
      {
        id: 'channelFocus',
        label: 'Kanal Utama',
        type: 'segmented',
        defaultValue: 'WhatsApp VIP & Instagram',
        options: [
          { label: 'WhatsApp VIP & IG', value: 'WhatsApp VIP & Instagram' },
          { label: 'TikTok Flash Sale', value: 'TikTok Flash Sale' },
          { label: 'Marketplace Bundle', value: 'Marketplace Bundle' },
        ],
      },
      {
        id: 'campaignDays',
        label: 'Durasi Kampanye',
        type: 'select',
        defaultValue: '7 hari',
        options: [
          { label: '3 hari (Kilat)', value: '3 hari' },
          { label: '7 hari (Pekan Gajian)', value: '7 hari' },
          { label: '14 hari (Bertahap)', value: '14 hari' },
        ],
      },
    ],
    aiStages: [
      'Menyelaraskan Brand DNA & batas margin aman...',
      'Menyusun 3 sudut naskah kampanye cuci gudang...',
      'Merakit paket visual & penawaran bundling siap sebar...',
    ],
    outputActions: [
      { type: 'SAVE_STUDIO_ASSET', label: 'Simpan ke Aset Studio', primary: true },
      { type: 'DOWNLOAD_REPORT', label: 'Unduh Brief Kampanye' },
      { type: 'CREATE_VARIATION', label: 'Buat Variasi Sudut' },
    ],
    technicalDefaults: {
      modelSlug: 'gemini-4-hydrogen',
      promptStrategy: 'NATURAL_PROSE',
      seed: 42819,
    },
  },
  {
    id: 'ops.payroll_auto_run',
    pillar: 'people',
    title: 'Hitung & Siapkan Payroll Otomatis',
    actionLabel: 'Hitung & Siapkan Payroll',
    outcomeSummary:
      'Kalkulasi deterministik gaji pokok, lembur, komisi, potongan, deteksi anomali AI, dan posting jurnal ke Vault.',
    estimatedDuration: '8–14 dtk',
    dataSources: ['Tersambung ke Absensi Staf & Buku Kas Vault'],
    presets: ['GROWTH', 'SCALE'],
    goalCategory: 'ops',
    outputAspectRatio: 'document',
    contextBinding: {
      includeBrandDna: true,
      entityType: 'payroll_cycle',
      entityLabel: 'Siklus Gajian Bulan Berjalan (9 Staf)',
    },
    userInputs: [
      {
        id: 'overtimePolicy',
        label: 'Kebijakan Tarif Lembur',
        type: 'segmented',
        defaultValue: '1.5x',
        options: [
          { label: 'Standar 1.5x', value: '1.5x' },
          { label: 'Progresif 1.75x', value: '1.75x' },
        ],
      },
      {
        id: 'includeBonus',
        label: 'Sertakan Komisi Penjualan',
        type: 'toggle',
        defaultValue: true,
      },
    ],
    aiStages: [
      'Memverifikasi log absensi 7 hari & anomali jam lembur...',
      'Menyusun catatan ringkas HR & rekomendasi efisiensi shift...',
      'Menyiapkan ringkasan slip gaji & jurnal beban Vault...',
    ],
    outputActions: [
      {
        type: 'POST_PAYROLL_TO_VAULT',
        label: 'Kunci & Posting ke Buku Kas',
        primary: true,
      },
      { type: 'DOWNLOAD_REPORT', label: 'Unduh Rekap Slip Gaji' },
    ],
    technicalDefaults: {
      modelSlug: 'gemini-4-hydrogen',
      promptStrategy: 'NATURAL_PROSE',
      seed: 10942,
    },
  },
  {
    id: 'ops.productivity_pulse_audit',
    pillar: 'people',
    title: 'Audit Produktivitas & Bottleneck Tim',
    actionLabel: 'Audit Produktivitas',
    outcomeSummary:
      'Memetakan penyebab lembur berlebih, keterlambatan shift, dan rencana perbaikan 14 hari per divisi.',
    estimatedDuration: '10–16 dtk',
    dataSources: ['Tersambung ke Log Absensi & Skor KPI Tim'],
    presets: ['GROWTH', 'SCALE'],
    goalCategory: 'ops',
    outputAspectRatio: 'document',
    contextBinding: {
      includeBrandDna: true,
      entityType: 'staff_member',
      entityLabel: 'Seluruh Tim Operasional (9 Staf)',
    },
    userInputs: [
      {
        id: 'focusArea',
        label: 'Fokus Audit',
        type: 'segmented',
        defaultValue: 'Lembur & Bottleneck',
        options: [
          { label: 'Lembur & Bottleneck', value: 'Lembur & Bottleneck' },
          { label: 'Disiplin Shift', value: 'Disiplin Shift' },
          { label: 'Output Produksi', value: 'Output Produksi' },
        ],
      },
      {
        id: 'horizon',
        label: 'Horizon Evaluasi',
        type: 'select',
        defaultValue: '14 hari',
        options: [
          { label: '7 hari terakhir', value: '7 hari' },
          { label: '14 hari terakhir', value: '14 hari' },
          { label: '30 hari terakhir', value: '30 hari' },
        ],
      },
    ],
    aiStages: [
      'Membaca pola absensi, skor produktivitas, dan lonjakan lembur...',
      'Mengidentifikasi akar bottleneck lintas divisi...',
      'Menyusun rencana tindakan 1-on-1 & penataan ulang shift...',
    ],
    outputActions: [
      { type: 'SAVE_STUDIO_ASSET', label: 'Simpan Laporan Audit', primary: true },
      { type: 'DOWNLOAD_REPORT', label: 'Unduh Ringkasan Audit' },
    ],
    technicalDefaults: {
      modelSlug: 'gemini-4-hydrogen',
      promptStrategy: 'NATURAL_PROSE',
      seed: 22184,
    },
  },
  {
    id: 'ops.role_sop_onboarding_kit',
    pillar: 'people',
    title: 'Buat SOP & Kit Onboarding Posisi Baru',
    actionLabel: 'Buat SOP Posisi Baru',
    outcomeSummary:
      'Dokumen SOP harian, checklist onboarding 7 hari, dan standar KPI terukur siap pakai untuk rekrutan baru.',
    estimatedDuration: '10–18 dtk',
    dataSources: ['Tersambung ke Struktur Tim & Standar Brand DNA'],
    presets: ['GROWTH', 'SCALE'],
    goalCategory: 'ops',
    outputAspectRatio: 'document',
    contextBinding: {
      includeBrandDna: true,
      entityType: 'staff_member',
      entityLabel: 'Struktur Divisi Aktif',
    },
    userInputs: [
      {
        id: 'roleTitle',
        label: 'Nama Posisi Baru',
        type: 'text',
        defaultValue: 'Admin Fulfilment & QC Kemasan',
      },
      {
        id: 'shiftPattern',
        label: 'Pola Shift',
        type: 'segmented',
        defaultValue: 'Full-Time 5 Hari',
        options: [
          { label: 'Full-Time 5 Hari', value: 'Full-Time 5 Hari' },
          { label: 'Rotasi 2 Shift', value: 'Rotasi 2 Shift' },
          { label: 'Paruh Waktu', value: 'Paruh Waktu' },
        ],
      },
    ],
    aiStages: [
      'Menyelaraskan budaya kerja & standar kualitas brand...',
      'Menyusun SOP operasional harian & alur eskalasi...',
      'Merangkai checklist onboarding 7 hari + rubrik KPI...',
    ],
    outputActions: [
      { type: 'SAVE_STUDIO_ASSET', label: 'Simpan Dokumen SOP', primary: true },
      { type: 'DOWNLOAD_REPORT', label: 'Unduh SOP (.md)' },
    ],
    technicalDefaults: {
      modelSlug: 'gemini-4-hydrogen',
      promptStrategy: 'NATURAL_PROSE',
      seed: 31502,
    },
  },
  {
    id: 'fin.cashflow_leak_radar',
    pillar: 'vault',
    title: 'Audit Kebocoran Kas & Deviasi COA',
    actionLabel: 'Audit Kebocoran Kas',
    outcomeSummary:
      'Mendeteksi pos pengeluaran melampaui benchmark industri dan menyusun langkah penghematan kas 30 hari.',
    estimatedDuration: '10–15 dtk',
    dataSources: ['Tersambung ke Buku Kas Vault & Benchmark Industri'],
    presets: ['SOLOPRENEUR', 'GROWTH', 'SCALE'],
    goalCategory: 'finance',
    outputAspectRatio: 'document',
    contextBinding: {
      includeBrandDna: true,
      entityType: 'cashflow_ledger',
      entityLabel: 'Buku Kas & Pos COA Bulan Berjalan',
    },
    userInputs: [
      {
        id: 'targetSavingsPct',
        label: 'Target Efisiensi Biaya',
        type: 'segmented',
        defaultValue: '10',
        options: [
          { label: '5% Ringan', value: '5' },
          { label: '10% Terukur', value: '10' },
          { label: '15% Ketat', value: '15' },
        ],
      },
      {
        id: 'auditScope',
        label: 'Cakupan Pos',
        type: 'select',
        defaultValue: 'Semua pos di atas benchmark',
        options: [
          { label: 'Semua pos di atas benchmark', value: 'Semua pos di atas benchmark' },
          { label: 'Biaya Iklan & Fee Kanal', value: 'Biaya Iklan & Fee Kanal' },
          { label: 'Bahan Baku & Kemasan', value: 'Bahan Baku & Kemasan' },
        ],
      },
    ],
    aiStages: [
      'Membandingkan seluruh pos COA dengan ambang benchmark...',
      'Menghitung potensi penghematan kas bulanan...',
      'Menyusun rekomendasi negosiasi vendor & batas pengeluaran...',
    ],
    outputActions: [
      { type: 'SAVE_STUDIO_ASSET', label: 'Simpan Laporan Radar Kas', primary: true },
      { type: 'DOWNLOAD_REPORT', label: 'Unduh Laporan Audit' },
    ],
    technicalDefaults: {
      modelSlug: 'gemini-4-hydrogen',
      promptStrategy: 'NATURAL_PROSE',
      seed: 51204,
    },
  },
  {
    id: 'fin.hpp_margin_pricing',
    pillar: 'vault',
    title: 'Optimasi Harga Jual & Struktur HPP',
    actionLabel: 'Optimasi Harga & HPP',
    outcomeSummary:
      'Menghitung harga jual baru yang sehat terhadap target margin bersih, Break-Even ROAS, dan Max CPA, lalu menerapkan langsung ke katalog.',
    estimatedDuration: '10–15 dtk',
    dataSources: ['Tersambung ke Rincian HPP Katalog & Fee Kanal'],
    presets: ['SOLOPRENEUR', 'GROWTH', 'SCALE'],
    goalCategory: 'finance',
    outputAspectRatio: 'document',
    contextBinding: {
      includeBrandDna: true,
      entityType: 'catalog_item',
      entityLabel: 'Pilih SKU Katalog',
    },
    userInputs: [
      {
        id: 'targetMarginPct',
        label: 'Target Margin Bersih',
        type: 'segmented',
        defaultValue: '35',
        options: [
          { label: '30% Kompetitif', value: '30' },
          { label: '35% Sehat', value: '35' },
          { label: '42% Butik', value: '42' },
        ],
      },
      {
        id: 'positioning',
        label: 'Strategi Komunikasi Harga',
        type: 'select',
        defaultValue: 'Value-led (Soroti kualitas bahan)',
        options: [
          { label: 'Value-led (Soroti kualitas bahan)', value: 'Value-led (Soroti kualitas bahan)' },
          { label: 'Bundling pelunak kenaikan', value: 'Bundling pelunak kenaikan' },
          { label: 'Penyesuaian bertahap VIP', value: 'Penyesuaian bertahap VIP' },
        ],
      },
    ],
    aiStages: [
      'Mengunci kalkulasi HPP, harga optimal, dan Break-Even ROAS...',
      'Menyusun narasi penyesuaian harga tanpa menurunkan konversi...',
      'Menyiapkan skenario opsi paket untuk katalog aktif...',
    ],
    outputActions: [
      {
        type: 'APPLY_CATALOG_PRICE',
        label: 'Terapkan Harga Baru ke Katalog',
        primary: true,
      },
      { type: 'DOWNLOAD_REPORT', label: 'Unduh Analisis HPP' },
    ],
    technicalDefaults: {
      modelSlug: 'gemini-4-hydrogen',
      promptStrategy: 'NATURAL_PROSE',
      seed: 60412,
    },
  },
  {
    id: 'studio.commercial_image_pack',
    pillar: 'studio',
    title: 'Cetak Paket Foto Produk Studio',
    actionLabel: 'Cetak Foto Produk Studio',
    outcomeSummary:
      'Arahan seni 3 sudut foto katalog komersial + prompt terkompilasi berstandar Brand DNA siap produksi.',
    estimatedDuration: '12–20 dtk',
    dataSources: ['Tersambung ke Katalog & Brand DNA'],
    presets: ['SOLOPRENEUR', 'GROWTH', 'SCALE'],
    goalCategory: 'foto',
    outputAspectRatio: '4:5',
    contextBinding: {
      includeBrandDna: true,
      entityType: 'catalog_item',
      entityLabel: 'Item Katalog Terpilih',
    },
    userInputs: [
      {
        id: 'mood',
        label: 'Nuansa Pencahayaan',
        type: 'segmented',
        defaultValue: 'Hangat Artisan',
        options: [
          { label: 'Hangat Artisan', value: 'Hangat Artisan' },
          { label: 'Minimalis Klinik', value: 'Minimalis Klinik' },
          { label: 'Gelap Dramatis', value: 'Gelap Dramatis' },
        ],
      },
      {
        id: 'aspectRatio',
        label: 'Rasio Target',
        type: 'segmented',
        defaultValue: '4:5',
        options: [
          { label: '4:5 Feed', value: '4:5' },
          { label: '1:1 Katalog', value: '1:1' },
          { label: '16:9 Banner', value: '16:9' },
        ],
      },
      {
        id: 'shotCount',
        label: 'Jumlah Sudut',
        type: 'select',
        defaultValue: '3 sudut (Hero, Tekstur, Lifestyle)',
        options: [
          { label: '3 sudut (Hero, Tekstur, Lifestyle)', value: '3 sudut (Hero, Tekstur, Lifestyle)' },
          { label: '4 sudut (Tambah Flatlay Kemasan)', value: '4 sudut (Tambah Flatlay Kemasan)' },
        ],
      },
    ],
    aiStages: [
      'Menyelaraskan Brand DNA & profil kemasan SKU...',
      'Mengompilasi pencahayaan studio & tata lensa 85mm...',
      'Menyusun 3 kartu arahan produksi & pratinjau visual...',
    ],
    outputActions: [
      { type: 'SAVE_STUDIO_ASSET', label: 'Simpan ke Katalog & Studio', primary: true },
      { type: 'CREATE_VARIATION', label: 'Buat Variasi Nuansa' },
      { type: 'DOWNLOAD_REPORT', label: 'Unduh Shot List' },
    ],
    technicalDefaults: {
      modelSlug: 'gemini-3.1-flash-lite-image',
      promptStrategy: 'NATURAL_PROSE',
      seed: 78102,
      denoising: 0.28,
    },
  },
  {
    id: 'studio.short_promo_video',
    pillar: 'studio',
    title: 'Buat Video Promo Pendek (Reels/TikTok)',
    actionLabel: 'Buat Video Reels',
    outcomeSummary:
      'Storyboard detik-per-detik (hook 3 detik, demo tekstur, CTA), naskah voiceover, dan cue transisi sinematik.',
    estimatedDuration: '14–22 dtk',
    dataSources: ['Tersambung ke Katalog & Brand DNA'],
    presets: ['SOLOPRENEUR', 'GROWTH', 'SCALE'],
    goalCategory: 'video',
    outputAspectRatio: '9:16',
    contextBinding: {
      includeBrandDna: true,
      entityType: 'catalog_item',
      entityLabel: 'Produk Fokus Video',
    },
    userInputs: [
      {
        id: 'duration',
        label: 'Durasi Klip',
        type: 'segmented',
        defaultValue: '15 detik',
        options: [
          { label: '15 detik', value: '15 detik' },
          { label: '30 detik', value: '30 detik' },
          { label: '45 detik', value: '45 detik' },
        ],
      },
      {
        id: 'videoStyle',
        label: 'Gaya Penyampaian',
        type: 'segmented',
        defaultValue: 'Editorial ASMR',
        options: [
          { label: 'Editorial ASMR', value: 'Editorial ASMR' },
          { label: 'Founder Story', value: 'Founder Story' },
          { label: 'Problem → Solusi', value: 'Problem → Solusi' },
        ],
      },
      {
        id: 'ratio',
        label: 'Format Layar',
        type: 'select',
        defaultValue: '9:16 Vertikal',
        options: [
          { label: '9:16 Vertikal (Reels/TikTok)', value: '9:16 Vertikal' },
          { label: '16:9 Lanskap (YouTube)', value: '16:9 Lanskap' },
        ],
      },
    ],
    aiStages: [
      'Menyelaraskan Brand DNA & keunggulan produk...',
      'Menulis hook 3 detik pertama & naskah voiceover...',
      'Menyusun storyboard shot-by-shot & ritme visual...',
    ],
    outputActions: [
      { type: 'SAVE_STUDIO_ASSET', label: 'Simpan Storyboard Video', primary: true },
      { type: 'CREATE_VARIATION', label: 'Buat Variasi Hook' },
      { type: 'DOWNLOAD_REPORT', label: 'Unduh Naskah Video' },
    ],
    technicalDefaults: {
      modelSlug: 'gemini-omni-1.2-flash',
      promptStrategy: 'NATURAL_PROSE',
      seed: 84210,
    },
  },
  {
    id: 'studio.brand_jingle_bgm',
    pillar: 'studio',
    title: 'Produksi Jingle & BGM Brand',
    actionLabel: 'Buat Jingle & BGM',
    outcomeSummary:
      'Konsep aransemen musik latar (BPM, instrumen, struktur bar), lirik mnemonic 8 detik, dan panduan mixing audio.',
    estimatedDuration: '10–16 dtk',
    dataSources: ['Tersambung ke Tone Suara & Brand DNA'],
    presets: ['SOLOPRENEUR', 'GROWTH', 'SCALE'],
    goalCategory: 'audio',
    outputAspectRatio: 'audio',
    contextBinding: {
      includeBrandDna: true,
    },
    userInputs: [
      {
        id: 'sonicMood',
        label: 'Karakter Audio',
        type: 'segmented',
        defaultValue: 'Warm Acoustic Lo-Fi',
        options: [
          { label: 'Warm Acoustic', value: 'Warm Acoustic Lo-Fi' },
          { label: 'Boutique Piano', value: 'Boutique Neo-Classical Piano' },
          { label: 'Upbeat Modern', value: 'Upbeat Modern Pop' },
        ],
      },
      {
        id: 'clipLength',
        label: 'Durasi Audio',
        type: 'segmented',
        defaultValue: '30 detik',
        options: [
          { label: '15 dtk Bumper', value: '15 detik' },
          { label: '30 dtk Reels BGM', value: '30 detik' },
          { label: '60 dtk Store Loop', value: '60 detik' },
        ],
      },
    ],
    aiStages: [
      'Menerjemahkan karakter Brand DNA ke palet instrumen...',
      'Menyusun progresi akor, tempo BPM, dan tag audio 3 detik...',
      'Menyiapkan lembar produksi audio siap pakai...',
    ],
    outputActions: [
      { type: 'SAVE_STUDIO_ASSET', label: 'Simpan Paket Audio', primary: true },
      { type: 'CREATE_VARIATION', label: 'Buat Variasi Tempo' },
    ],
    technicalDefaults: {
      modelSlug: 'lyria-3-clip-preview',
      promptStrategy: 'NATURAL_PROSE',
      seed: 90123,
    },
  },
  {
    id: 'studio.paid_ads_kit',
    pillar: 'studio',
    title: 'Paket Iklan Multi-Sudut (Meta/TikTok)',
    actionLabel: 'Susun Paket Iklan',
    outcomeSummary:
      'Menghitung Max CPA & Break-Even ROAS dari HPP asli, lalu menyusun 3 sudut copy iklan siap uji A/B.',
    estimatedDuration: '12–18 dtk',
    dataSources: ['Tersambung ke HPP Katalog, Margin & Brand DNA'],
    presets: ['SOLOPRENEUR', 'GROWTH', 'SCALE'],
    goalCategory: 'ads',
    outputAspectRatio: '4:5',
    contextBinding: {
      includeBrandDna: true,
      entityType: 'catalog_item',
      entityLabel: 'Produk Iklan Utama',
    },
    userInputs: [
      {
        id: 'adObjective',
        label: 'Tujuan Kampanye',
        type: 'segmented',
        defaultValue: 'Konversi Pembelian',
        options: [
          { label: 'Konversi Pembelian', value: 'Konversi Pembelian' },
          { label: 'Leads WhatsApp', value: 'Leads WhatsApp' },
          { label: 'Retargeting Keranjang', value: 'Retargeting Keranjang' },
        ],
      },
      {
        id: 'dailyBudget',
        label: 'Anggaran Harian',
        type: 'select',
        defaultValue: 'Rp350.000/hari',
        options: [
          { label: 'Rp150.000/hari (Uji Awal)', value: 'Rp150.000/hari' },
          { label: 'Rp350.000/hari (Growth)', value: 'Rp350.000/hari' },
          { label: 'Rp1.000.000/hari (Scale)', value: 'Rp1.000.000/hari' },
        ],
      },
    ],
    aiStages: [
      'Mengunci angka Max CPA & Break-Even ROAS dari HPP...',
      'Menyusun 3 sudut naskah iklan (Emosional, Bukti, Penawaran)...',
      'Merakit panduan visual & struktur testing ad-set...',
    ],
    outputActions: [
      { type: 'SAVE_STUDIO_ASSET', label: 'Simpan Paket Iklan', primary: true },
      { type: 'DOWNLOAD_REPORT', label: 'Unduh Copy Iklan' },
    ],
    technicalDefaults: {
      modelSlug: 'gemini-4-hydrogen',
      promptStrategy: 'NATURAL_PROSE',
      seed: 33418,
    },
  },
  {
    id: 'studio.content_calendar_30d',
    pillar: 'studio',
    title: 'Kalender Konten Editorial 30 Hari',
    actionLabel: 'Susun Kalender 30 Hari',
    outcomeSummary:
      'Peta konten 4 pekan seimbang (edukasi, cerita produk, bukti sosial, promo halus) terikat ke SKU prioritas.',
    estimatedDuration: '14–22 dtk',
    dataSources: ['Tersambung ke Katalog Prioritas & Brand DNA'],
    presets: ['SOLOPRENEUR', 'GROWTH', 'SCALE'],
    goalCategory: 'calendar',
    outputAspectRatio: 'document',
    contextBinding: {
      includeBrandDna: true,
    },
    userInputs: [
      {
        id: 'cadence',
        label: 'Ritme Publikasi',
        type: 'segmented',
        defaultValue: '4 konten/pekan',
        options: [
          { label: '3 konten/pekan', value: '3 konten/pekan' },
          { label: '4 konten/pekan', value: '4 konten/pekan' },
          { label: 'Harian (6/pekan)', value: '6 konten/pekan' },
        ],
      },
      {
        id: 'monthlyTheme',
        label: 'Tema Bulan Ini',
        type: 'select',
        defaultValue: 'Ritual Kulit Sehat & Cuci Gudang Halus',
        options: [
          { label: 'Ritual Kulit Sehat & Cuci Gudang Halus', value: 'Ritual Kulit Sehat & Cuci Gudang Halus' },
          { label: 'Peluncuran Paket Hadiah', value: 'Peluncuran Paket Hadiah' },
          { label: 'Transparansi Bahan & Dapur Produksi', value: 'Transparansi Bahan & Dapur Produksi' },
        ],
      },
    ],
    aiStages: [
      'Memetakan SKU cepat & SKU mengendap ke pilar konten...',
      'Menyusun kalender 4 pekan lengkap dengan format & hook...',
      'Menyiapkan checklist produksi mingguan tim konten...',
    ],
    outputActions: [
      { type: 'SAVE_STUDIO_ASSET', label: 'Simpan Kalender ke Studio', primary: true },
      { type: 'DOWNLOAD_REPORT', label: 'Unduh Kalender 30 Hari' },
    ],
    technicalDefaults: {
      modelSlug: 'gemini-4-hydrogen',
      promptStrategy: 'NATURAL_PROSE',
      seed: 91204,
    },
  },
  {
    id: 'growth.bundle_upsell_architect',
    pillar: 'studio',
    title: 'Arsitek Paket Bundling & Upsell',
    actionLabel: 'Rancang Paket Bundling',
    outcomeSummary:
      'Memasangkan produk terlaris dengan SKU mengendap untuk menaikkan Average Order Value sambil menjaga margin >30%.',
    estimatedDuration: '10–16 dtk',
    dataSources: ['Tersambung ke Kecepatan Stok & Margin Katalog'],
    presets: ['SOLOPRENEUR', 'GROWTH', 'SCALE'],
    goalCategory: 'ads',
    outputAspectRatio: '4:5',
    contextBinding: {
      includeBrandDna: true,
      entityType: 'slow_skus',
      entityLabel: 'Pasangan Fast-Mover × SKU Mengendap',
    },
    userInputs: [
      {
        id: 'bundleTier',
        label: 'Format Paket',
        type: 'segmented',
        defaultValue: 'Duo Ritual (2 SKU)',
        options: [
          { label: 'Duo Ritual (2 SKU)', value: 'Duo Ritual (2 SKU)' },
          { label: 'Coffret Hadiah (3 SKU)', value: 'Coffret Hadiah (3 SKU)' },
        ],
      },
      {
        id: 'targetAovLift',
        label: 'Target Kenaikan AOV',
        type: 'segmented',
        defaultValue: '25%',
        options: [
          { label: '+20% Ringan', value: '20%' },
          { label: '+25% Optimal', value: '25%' },
          { label: '+35% Hadiah', value: '35%' },
        ],
      },
    ],
    aiStages: [
      'Menghitung kombinasi margin paket Fast-Mover + Slow-Mover...',
      'Merancang nama paket butik, posisi harga, dan copy penawaran...',
      'Menyiapkan panduan display katalog & skrip kasir/CS...',
    ],
    outputActions: [
      { type: 'SAVE_STUDIO_ASSET', label: 'Simpan Konsep Bundling', primary: true },
      { type: 'DOWNLOAD_REPORT', label: 'Unduh Struktur Bundling' },
    ],
    technicalDefaults: {
      modelSlug: 'gemini-4-hydrogen',
      promptStrategy: 'NATURAL_PROSE',
      seed: 44710,
    },
  },
];

export function getMasterFormulaById(
  formulaId: string,
): MasterFormulaContract | undefined {
  return MASTER_FORMULAS.find((f) => f.id === formulaId);
}

export function createInitialWorkspaceState(): WorkspaceOperationalState {
  return {
    preset: 'GROWTH',
    maturityStage: 'SETUP',
    brandDna: {
      businessName: 'Lumina Botanica Atelier',
      vertical: 'Boutique Skincare & Botanical Rituals',
      activeBranch: 'Jakarta Kemang (HQ)',
      branches: ['Jakarta Kemang (HQ)', 'Bandung Dago', 'Bali Canggu'],
      paletteHex: ['#10182D', '#A8F0D6', '#F2C16B', '#E8DFD3'],
      toneOfVoice: 'Tenang, editorial, jujur pada bahan aktif, dan hangat.',
      targetAudience: 'Profesional urban 25–42 tahun pencari perawatan kulit bersih.',
    },
    cashBalance: 148_650_000,
    monthlyNetMarginPct: 28.4,
    benchmarkMarginPct: 30.0,
    catalogItems: [
      {
        id: 'sku-amber-serum',
        sku: 'LBA-SER-01',
        name: 'Amber Rosehip Botanical Serum 30ml',
        category: 'Serum',
        sellingPrice: 285_000,
        hppBreakdown: {
          materials: 74_000,
          packaging: 28_000,
          overhead: 22_000,
          channelFee: 34_200,
        },
        stockUnits: 42,
        daysIdle: 4,
        stockStatus: 'Fast',
        bomNote: 'Rosehip cold-pressed 18ml, Squalane 8ml, Vitamin E, botol pipet amber UV.',
        variants: ['30ml Full Size', '15ml Travel'],
        thumbnailUrl: STUDIO_GENERATED_IMAGES.amberSerum,
      },
      {
        id: 'sku-hydrating-mist',
        sku: 'LBA-MST-02',
        name: 'Botanical Hydrating Face Mist 100ml',
        category: 'Toner & Mist',
        sellingPrice: 175_000,
        hppBreakdown: {
          materials: 42_000,
          packaging: 24_000,
          overhead: 16_000,
          channelFee: 21_000,
        },
        stockUnits: 34,
        daysIdle: 8,
        stockStatus: 'Stabil',
        bomNote: 'Hydrosol mawar organik, ekstrak geranium, botol kaca frosted + tutup bambu.',
        variants: ['100ml', '50ml Pocket'],
        thumbnailUrl: STUDIO_GENERATED_IMAGES.botanicalMist,
      },
      {
        id: 'sku-clay-mask',
        sku: 'LBA-MSK-03',
        name: 'Kaolin & Green Tea Detox Mask 60g',
        category: 'Masker',
        sellingPrice: 165_000,
        hppBreakdown: {
          materials: 52_000,
          packaging: 26_000,
          overhead: 21_000,
          channelFee: 24_750,
        },
        stockUnits: 14,
        daysIdle: 34,
        stockStatus: 'Mengendap',
        bomNote: 'French kaolin clay, matcha uji grade, jar kaca tebal + spatula kayu.',
        variants: ['60g Jar'],
        thumbnailUrl: STUDIO_GENERATED_IMAGES.kaolinMask,
      },
      {
        id: 'sku-night-balm',
        sku: 'LBA-BLM-04',
        name: 'Chamomile Barrier Night Balm 40g',
        category: 'Pelembap',
        sellingPrice: 220_000,
        hppBreakdown: {
          materials: 64_000,
          packaging: 27_000,
          overhead: 22_000,
          channelFee: 28_600,
        },
        stockUnits: 10,
        daysIdle: 28,
        stockStatus: 'Mengendap',
        bomNote: 'Shea butter unrefined, bisabolol, ceramide complex, jar amber 40g.',
        variants: ['40g Jar'],
        thumbnailUrl: STUDIO_GENERATED_IMAGES.chamomileBalm,
      },
      {
        id: 'sku-body-oil',
        sku: 'LBA-OIL-05',
        name: 'Cedarwood Calming Body Oil 120ml',
        category: 'Body Care',
        sellingPrice: 195_000,
        hppBreakdown: {
          materials: 48_000,
          packaging: 25_000,
          overhead: 19_000,
          channelFee: 23_400,
        },
        stockUnits: 9,
        daysIdle: 24,
        stockStatus: 'Mengendap',
        bomNote: 'Sweet almond oil, jojoba, cedarwood essential oil, botol pump kaca.',
        variants: ['120ml Pump'],
        thumbnailUrl: STUDIO_GENERATED_IMAGES.cedarwoodOil,
      },
      {
        id: 'sku-coffret-set',
        sku: 'LBA-SET-06',
        name: 'Nourish & Glow Artisan Coffret Set',
        category: 'Gift Set',
        sellingPrice: 640_000,
        hppBreakdown: {
          materials: 168_000,
          packaging: 78_000,
          overhead: 46_000,
          channelFee: 76_800,
        },
        stockUnits: 18,
        daysIdle: 6,
        stockStatus: 'Fast',
        bomNote: 'Hardbox navy emboss emas + Restorative Serum + Facial Oil + Essence.',
        variants: ['Signature Navy Box'],
        thumbnailUrl: STUDIO_GENERATED_IMAGES.artisanCoffret,
      },
    ],
    transactions: [
      {
        id: 'tx-101',
        date: '2026-12-10',
        title: 'Settlement Penjualan Direct Web & Butik Kemang',
        coa: 'Pendapatan Produk',
        type: 'IN',
        amount: 18_450_000,
        source: 'MANUAL',
      },
      {
        id: 'tx-102',
        date: '2026-12-10',
        title: 'Belanja Iklan Meta & TikTok (Pekan 2)',
        coa: 'Pemasaran & Iklan',
        type: 'OUT',
        amount: 9_800_000,
        benchmarkLimit: 7_500_000,
        source: 'MANUAL',
      },
      {
        id: 'tx-103',
        date: '2026-12-09',
        title: 'Settlement Marketplace Resmi',
        coa: 'Pendapatan Produk',
        type: 'IN',
        amount: 14_200_000,
        source: 'MANUAL',
      },
      {
        id: 'tx-104',
        date: '2026-12-09',
        title: 'Restock Bahan Aktif Rosehip & Botol Kaca Amber',
        coa: 'Bahan Baku & Kemasan',
        type: 'OUT',
        amount: 11_600_000,
        benchmarkLimit: 12_500_000,
        source: 'MANUAL',
      },
      {
        id: 'tx-105',
        date: '2026-12-08',
        title: 'Biaya Pengiriman Ekspres & Kemasan Pelindung',
        coa: 'Logistik & Fulfilment',
        type: 'OUT',
        amount: 4_350_000,
        benchmarkLimit: 3_400_000,
        source: 'MANUAL',
      },
      {
        id: 'tx-106',
        date: '2026-12-08',
        title: 'Pesanan Corporate Hampers Akhir Tahun',
        coa: 'Pendapatan B2B',
        type: 'IN',
        amount: 22_500_000,
        source: 'MANUAL',
      },
    ],
    staff: [
      {
        id: 'st-01',
        name: 'Nadia Kusuma',
        role: 'Lead Formulator & Lab',
        department: 'Dapur Produksi',
        attendanceToday: 'Hadir',
        attendance7d: [
          { day: 'Sen', status: 'Hadir', hours: 9.5 },
          { day: 'Sel', status: 'Hadir', hours: 10 },
          { day: 'Rab', status: 'Hadir', hours: 9 },
          { day: 'Kam', status: 'Hadir', hours: 10.5 },
          { day: 'Jum', status: 'Hadir', hours: 9.5 },
          { day: 'Sab', status: 'Off', hours: 0 },
          { day: 'Min', status: 'Off', hours: 0 },
        ],
        productivityScore: 93,
        overtimeHours: 11,
        baseSalary: 7_200_000,
        commission: 450_000,
        deductions: 210_000,
        kpiNote: 'Zero batch defect pada 14 batch produksi bulan ini.',
        oneOnOneNote: 'Perlu bantuan 1 asisten filling saat lonjakan hampers B2B.',
      },
      {
        id: 'st-02',
        name: 'Raka Pratama',
        role: 'Operator Produksi & Filling',
        department: 'Dapur Produksi',
        attendanceToday: 'Hadir',
        attendance7d: [
          { day: 'Sen', status: 'Hadir', hours: 10 },
          { day: 'Sel', status: 'Hadir', hours: 10.5 },
          { day: 'Rab', status: 'Hadir', hours: 9.5 },
          { day: 'Kam', status: 'Hadir', hours: 10 },
          { day: 'Jum', status: 'Hadir', hours: 9 },
          { day: 'Sab', status: 'Off', hours: 0 },
          { day: 'Min', status: 'Off', hours: 0 },
        ],
        productivityScore: 88,
        overtimeHours: 14,
        baseSalary: 5_100_000,
        commission: 250_000,
        deductions: 150_000,
        kpiNote: 'Output pengemasan naik 18% dibanding bulan lalu.',
        oneOnOneNote: 'Lembur terkonsentrasi pada Kamis malam akibat botol baru tiba sore.',
      },
      {
        id: 'st-03',
        name: 'Sinta Maharani',
        role: 'Koordinator Fulfilment & Stok',
        department: 'Gudang & Logistik',
        attendanceToday: 'Hadir',
        attendance7d: [
          { day: 'Sen', status: 'Hadir', hours: 8.5 },
          { day: 'Sel', status: 'Hadir', hours: 8 },
          { day: 'Rab', status: 'Hadir', hours: 9 },
          { day: 'Kam', status: 'Hadir', hours: 8.5 },
          { day: 'Jum', status: 'Hadir', hours: 8 },
          { day: 'Sab', status: 'Off', hours: 0 },
          { day: 'Min', status: 'Off', hours: 0 },
        ],
        productivityScore: 90,
        overtimeHours: 4,
        baseSalary: 5_400_000,
        commission: 300_000,
        deductions: 160_000,
        kpiNote: 'SLA pengiriman same-day tercapai 98,6%.',
        oneOnOneNote: 'Mengusulkan bundling 3 SKU mengendap agar rak B segera lega.',
      },
      {
        id: 'st-04',
        name: 'Dimas Wijaya',
        role: 'Visual Content & Fotografi',
        department: 'Studio Kreatif',
        attendanceToday: 'Terlambat',
        attendance7d: [
          { day: 'Sen', status: 'Hadir', hours: 8 },
          { day: 'Sel', status: 'Terlambat', hours: 7.5 },
          { day: 'Rab', status: 'Hadir', hours: 8.5 },
          { day: 'Kam', status: 'Hadir', hours: 8 },
          { day: 'Jum', status: 'Terlambat', hours: 7.5 },
          { day: 'Sab', status: 'Off', hours: 0 },
          { day: 'Min', status: 'Off', hours: 0 },
        ],
        productivityScore: 79,
        overtimeHours: 2,
        baseSalary: 5_800_000,
        commission: 400_000,
        deductions: 240_000,
        kpiNote: '12 aset kampanye Desember selesai tepat waktu.',
        oneOnOneNote: 'Sepakati fleksibilitas jam masuk 09:30 pasca sesi pemotretan malam.',
      },
      {
        id: 'st-05',
        name: 'Ayu Lestari',
        role: 'Customer Experience & VIP WA',
        department: 'Penjualan',
        attendanceToday: 'Hadir',
        attendance7d: [
          { day: 'Sen', status: 'Hadir', hours: 8 },
          { day: 'Sel', status: 'Hadir', hours: 8 },
          { day: 'Rab', status: 'Hadir', hours: 8 },
          { day: 'Kam', status: 'Hadir', hours: 8.5 },
          { day: 'Jum', status: 'Hadir', hours: 8 },
          { day: 'Sab', status: 'Off', hours: 0 },
          { day: 'Min', status: 'Off', hours: 0 },
        ],
        productivityScore: 91,
        overtimeHours: 3,
        baseSalary: 4_900_000,
        commission: 850_000,
        deductions: 140_000,
        kpiNote: 'Konversi broadcast pelanggan VIP mencapai 24,5%.',
        oneOnOneNote: 'Siap mengeksekusi penawaran cuci gudang untuk 340 kontak VIP.',
      },
      {
        id: 'st-06',
        name: 'Fajar Hidayat',
        role: 'Performance & Marketplace Ops',
        department: 'Pertumbuhan',
        attendanceToday: 'Hadir',
        attendance7d: [
          { day: 'Sen', status: 'Hadir', hours: 8.5 },
          { day: 'Sel', status: 'Hadir', hours: 8 },
          { day: 'Rab', status: 'Hadir', hours: 8.5 },
          { day: 'Kam', status: 'Hadir', hours: 8 },
          { day: 'Jum', status: 'Hadir', hours: 8 },
          { day: 'Sab', status: 'Off', hours: 0 },
          { day: 'Min', status: 'Off', hours: 0 },
        ],
        productivityScore: 85,
        overtimeHours: 3,
        baseSalary: 6_200_000,
        commission: 600_000,
        deductions: 185_000,
        kpiNote: 'ROAS rata-rata 3,4x pada seri Amber Serum.',
        oneOnOneNote: 'Perlu 3 variasi kreatif baru untuk menekan kenaikan CPM pekan ini.',
      },
      {
        id: 'st-07',
        name: 'Tania Dewi',
        role: 'Boutique Advisor Kemang',
        department: 'Ritel',
        attendanceToday: 'Hadir',
        attendance7d: [
          { day: 'Sen', status: 'Off', hours: 0 },
          { day: 'Sel', status: 'Hadir', hours: 8 },
          { day: 'Rab', status: 'Hadir', hours: 8 },
          { day: 'Kam', status: 'Hadir', hours: 8 },
          { day: 'Jum', status: 'Hadir', hours: 8.5 },
          { day: 'Sab', status: 'Hadir', hours: 8.5 },
          { day: 'Min', status: 'Off', hours: 0 },
        ],
        productivityScore: 87,
        overtimeHours: 2,
        baseSalary: 4_800_000,
        commission: 720_000,
        deductions: 145_000,
        kpiNote: 'Average basket size butik mencapai Rp415.000.',
        oneOnOneNote: 'Pengunjung sering menanyakan paket hadiah 3 botol.',
      },
      {
        id: 'st-08',
        name: 'Bagas Nugroho',
        role: 'Asisten Dapur & QC',
        department: 'Dapur Produksi',
        attendanceToday: 'Hadir',
        attendance7d: [
          { day: 'Sen', status: 'Hadir', hours: 9.5 },
          { day: 'Sel', status: 'Hadir', hours: 9.5 },
          { day: 'Rab', status: 'Hadir', hours: 9 },
          { day: 'Kam', status: 'Hadir', hours: 10 },
          { day: 'Jum', status: 'Hadir', hours: 9 },
          { day: 'Sab', status: 'Off', hours: 0 },
          { day: 'Min', status: 'Off', hours: 0 },
        ],
        productivityScore: 84,
        overtimeHours: 9,
        baseSalary: 4_600_000,
        commission: 150_000,
        deductions: 135_000,
        kpiNote: 'Tingkat kelulusan QC label & segel 99,2%.',
        oneOnOneNote: 'Ikut menanggung lonjakan lembur Dapur Produksi pekan ini.',
      },
      {
        id: 'st-09',
        name: 'Clara Santoso',
        role: 'Finance & Admin Kas',
        department: 'Keuangan',
        attendanceToday: 'Hadir',
        attendance7d: [
          { day: 'Sen', status: 'Hadir', hours: 8 },
          { day: 'Sel', status: 'Hadir', hours: 8 },
          { day: 'Rab', status: 'Hadir', hours: 8 },
          { day: 'Kam', status: 'Hadir', hours: 8 },
          { day: 'Jum', status: 'Hadir', hours: 8 },
          { day: 'Sab', status: 'Off', hours: 0 },
          { day: 'Min', status: 'Off', hours: 0 },
        ],
        productivityScore: 89,
        overtimeHours: 1,
        baseSalary: 6_000_000,
        commission: 0,
        deductions: 180_000,
        kpiNote: 'Rekonsiliasi harian Vault 100% tepat waktu.',
        oneOnOneNote: 'Menandai pos iklan & logistik melebihi benchmark 28%.',
      },
    ],
    payrollRun: {
      id: 'pay-2026-12',
      periodLabel: 'Desember 2026',
      daysUntilPayday: 5,
      attendanceCompletenessPct: 100,
      status: 'DRAFT',
      totalNetPay: 53_862_000,
      totalOvertimePay: 2_397_000,
      staffCount: 9,
    },
    studioAssets: [
      {
        id: 'asset-01',
        campaignName: 'Kampanye Serum Akhir Tahun',
        title: 'Hero Travertine — Amber Rosehip Serum',
        format: 'Visual',
        aspectRatio: '3:4',
        createdAt: 'Hari ini · 09:20',
        summary: 'Foto studio 85mm macro pada plinth travertine dengan rim light hangat.',
        contentBody:
          'Arahan pencahayaan 45 derajat dengan latar Midnight Navy untuk feed Instagram 4:5 dan banner hero e-commerce.',
        imageUrl: STUDIO_GENERATED_IMAGES.amberSerum,
        formulaId: 'studio.commercial_image_pack',
      },
      {
        id: 'asset-02',
        campaignName: 'Kampanye Serum Akhir Tahun',
        title: 'Editorial Flatlay — Botanical Hydrating Mist',
        format: 'Visual',
        aspectRatio: '3:4',
        createdAt: 'Kemarin · 16:45',
        summary: 'Komposisi natural eucalyptus & keramik artisan untuk lookbook musiman.',
        contentBody:
          'Natural side window light dengan tekstur batu slate gelap, siap untuk carousel edukasi manfaat bahan aktif.',
        imageUrl: STUDIO_GENERATED_IMAGES.botanicalMist,
        formulaId: 'studio.commercial_image_pack',
      },
      {
        id: 'asset-03',
        campaignName: 'Peluncuran Gift Coffret B2B',
        title: 'Banner Koleksi Nourish & Glow Coffret',
        format: 'Visual',
        aspectRatio: '16:9',
        createdAt: '8 Des · 14:10',
        summary: 'Visual wide editorial 3 botol frosted glass + kotak navy emboss emas.',
        contentBody:
          'Dirancang khusus untuk proposal hampers korporat dan hero banner web desktop.',
        imageUrl: STUDIO_GENERATED_IMAGES.artisanCoffret,
        formulaId: 'studio.commercial_image_pack',
      },
      {
        id: 'asset-04',
        campaignName: 'Peluncuran Gift Coffret B2B',
        title: 'Paket 3 Sudut Copy Iklan & Kalender Pekan 2',
        format: 'Copy & Kalender',
        aspectRatio: 'Dokumen',
        createdAt: '7 Des · 11:30',
        summary: '3 variasi hook Meta Ads + jadwal publikasi 4 konten pekan berjalan.',
        contentBody:
          'Sudut 1 (Ritual Tenang): Hadiah akhir tahun yang benar-benar dipakai setiap malam. Sudut 2 (Bukti Bahan): 100% cold-pressed rosehip tanpa pewangi sintetis.',
        formulaId: 'studio.paid_ads_kit',
      },
    ],
    snoozedSignals: {},
  };
}

export function derivePulseSignals(
  state: WorkspaceOperationalState,
  nowMs: number = Date.now(),
): PulseSignal[] {
  const signals: PulseSignal[] = [];
  const slowItems = getSlowMovingItems(state.catalogItems);
  const tiedCapital = slowItems.reduce(
    (sum, item) => sum + getCatalogItemTiedCapital(item),
    0,
  );

  if (slowItems.length > 0) {
    signals.push({
      id: 'sig-slow-stock',
      title: `${slowItems.length} SKU mengendap > 21 hari`,
      causeEffect: `Menahan modal kerja ${formatIdrCompact(tiedCapital)} di gudang; cuci gudang terukur dengan diskon aman 15% dapat mencairkan arus kas pekan ini.`,
      tone: 'alert',
      formulaId: 'growth.clearance_promo_campaign',
      actionLabel: 'Jalankan Promo Cuci Gudang',
    });
  }

  if (
    state.preset !== 'SOLOPRENEUR' &&
    state.payrollRun.status !== 'POSTED' &&
    state.payrollRun.daysUntilPayday <= 7
  ) {
    signals.push({
      id: 'sig-payroll-window',
      title: `H-${state.payrollRun.daysUntilPayday} tutup buku payroll ${state.payrollRun.periodLabel}`,
      causeEffect: `Absensi ${state.payrollRun.staffCount} staf sudah ${state.payrollRun.attendanceCompletenessPct}% lengkap, namun jam lembur Dapur Produksi naik 32% pekan ini.`,
      tone: 'growth',
      formulaId: 'ops.payroll_auto_run',
      actionLabel: 'Hitung & Siapkan Payroll',
    });
  }

  const flaggedTx = state.transactions.filter(
    (tx) => tx.type === 'OUT' && tx.benchmarkLimit && tx.amount > tx.benchmarkLimit,
  );
  if (
    state.monthlyNetMarginPct < state.benchmarkMarginPct ||
    flaggedTx.length > 0
  ) {
    const excessTotal = flaggedTx.reduce(
      (sum, tx) => sum + (tx.amount - (tx.benchmarkLimit ?? tx.amount)),
      0,
    );
    signals.push({
      id: 'sig-margin-leak',
      title: `Margin bersih ${state.monthlyNetMarginPct.toFixed(1).replace('.', ',')}% di bawah benchmark ${state.benchmarkMarginPct.toFixed(0)}%`,
      causeEffect: `${flaggedTx.length} pos pengeluaran melewati ambang batas sebesar ${formatIdrCompact(excessTotal)}; audit cepat dapat mengembalikan margin sehat.`,
      tone: 'alert',
      formulaId: 'fin.cashflow_leak_radar',
      actionLabel: 'Audit Kebocoran Kas',
    });
  }

  return signals
    .filter((sig) => {
      const snoozedUntil = state.snoozedSignals[sig.id];
      return !snoozedUntil || snoozedUntil <= nowMs;
    })
    .slice(0, 3);
}

/**
 * Stage 1 (0 - 300ms): Kalkulasi deterministik instan berbasis data nyata workspace
 * sebelum mesin SSE Gemini mulai menyusun naskah/aset kreatif.
 */
export function computeFormulaDeterministicMath(
  formulaId: string,
  inputs: Record<string, string | number | boolean>,
  state: WorkspaceOperationalState,
  boundEntityId?: string,
): DeterministicMathResult {
  const slowItems = getSlowMovingItems(state.catalogItems);
  const selectedItem =
    state.catalogItems.find((i) => i.id === boundEntityId) ??
    slowItems[0] ??
    state.catalogItems[0];

  switch (formulaId) {
    case 'growth.clearance_promo_campaign': {
      const discountPct = Number(inputs.discountCapPct ?? 15);
      const totalCapital = slowItems.reduce(
        (sum, item) => sum + getCatalogItemTiedCapital(item),
        0,
      );
      const grossRetail = slowItems.reduce(
        (sum, item) => sum + item.sellingPrice * item.stockUnits,
        0,
      );
      const promoRevenue = Math.round(grossRetail * (1 - discountPct / 100));
      const netCashRecovered = promoRevenue - totalCapital;
      const postDiscountMargin =
        promoRevenue > 0
          ? Number(((netCashRecovered / promoRevenue) * 100).toFixed(1))
          : 0;

      return {
        headline: `Batas diskon ${discountPct}% tetap menjaga laba bersih positif`,
        summary: `Mencairkan ${slowItems.length} SKU mengendap berpotensi mendatangkan kas kotor ${formatIdr(promoRevenue)} dengan sisa margin ${postDiscountMargin}%.`,
        metrics: [
          {
            id: 'm1',
            label: 'Modal Tertahan',
            valueFormatted: formatIdr(totalCapital),
            tone: 'alert',
            benchmarkNote: `${slowItems.reduce((s, i) => s + i.stockUnits, 0)} unit > 21 hari`,
          },
          {
            id: 'm2',
            label: 'Estimasi Kas Masuk',
            valueFormatted: formatIdr(promoRevenue),
            tone: 'healthy',
            benchmarkNote: `Diskon maksimal ${discountPct}%`,
          },
          {
            id: 'm3',
            label: 'Margin Setelah Diskon',
            valueFormatted: `${postDiscountMargin}%`,
            tone: postDiscountMargin >= 12 ? 'healthy' : 'growth',
            benchmarkNote: 'Ambang aman minimal 10%',
          },
        ],
        mathSteps: [
          `Nilai ritel penuh (${slowItems.length} SKU): ${formatIdr(grossRetail)}`,
          `Total HPP tertahan di stok: ${formatIdr(totalCapital)}`,
          `Proyeksi omzet pada diskon ${discountPct}%: ${formatIdr(grossRetail)} × ${(1 - discountPct / 100).toFixed(2)} = ${formatIdr(promoRevenue)}`,
          `Surplus kas di atas HPP: ${formatIdr(promoRevenue)} − ${formatIdr(totalCapital)} = ${formatIdr(netCashRecovered)} (${postDiscountMargin}%)`,
        ],
      };
    }

    case 'ops.payroll_auto_run': {
      const multiplier = inputs.overtimePolicy === '1.75x' ? 1.75 : 1.5;
      const includeBonus = inputs.includeBonus !== false;

      const breakdown = state.staff.map((st) => {
        const hourly = Math.round(st.baseSalary / 173);
        const overtimePay = Math.round(st.overtimeHours * hourly * multiplier);
        const commission = includeBonus ? st.commission : 0;
        const netPay = st.baseSalary + overtimePay + commission - st.deductions;
        return {
          staffId: st.id,
          name: st.name,
          role: st.role,
          baseSalary: st.baseSalary,
          overtimePay,
          commission,
          deductions: st.deductions,
          netPay,
        };
      });

      const totalNet = breakdown.reduce((s, r) => s + r.netPay, 0);
      const totalOvertime = breakdown.reduce((s, r) => s + r.overtimePay, 0);
      const totalBase = breakdown.reduce((s, r) => s + r.baseSalary, 0);
      const kitchenOtHours = state.staff
        .filter((s) => s.department === 'Dapur Produksi')
        .reduce((s, r) => s + r.overtimeHours, 0);

      return {
        headline: `Total Net Payroll ${state.payrollRun.periodLabel} terkunci pada ${formatIdr(totalNet)}`,
        summary: `Seluruh ${breakdown.length} staf telah dihitung otomatis dari log absensi (${multiplier}x lembur). Siap ditinjau anomali dan diposting ke Buku Kas Vault.`,
        metrics: [
          {
            id: 'p1',
            label: 'Total Net Pay',
            valueFormatted: formatIdr(totalNet),
            tone: 'healthy',
            benchmarkNote: `${breakdown.length} staf aktif`,
          },
          {
            id: 'p2',
            label: 'Total Beban Lembur',
            valueFormatted: formatIdr(totalOvertime),
            tone: 'alert',
            benchmarkNote: 'Dapur Produksi +32% vs bulan lalu',
          },
          {
            id: 'p3',
            label: 'Rasio Kas Tersisa',
            valueFormatted: formatIdr(state.cashBalance - totalNet),
            tone: state.cashBalance - totalNet > 50_000_000 ? 'healthy' : 'growth',
            benchmarkNote: 'Proyeksi saldo Vault pasca-posting',
          },
        ],
        mathSteps: [
          `Total gaji pokok (${breakdown.length} staf): ${formatIdr(totalBase)}`,
          `Tarif lembur per jam = Gaji Pokok ÷ 173 jam × ${multiplier}x → Total lembur: ${formatIdr(totalOvertime)}`,
          `Total komisi (${includeBonus ? 'aktif' : 'nonaktif'}): ${formatIdr(breakdown.reduce((s, r) => s + r.commission, 0))}`,
          `Total potongan BPJS & koreksi: -${formatIdr(breakdown.reduce((s, r) => s + r.deductions, 0))}`,
          `Net Pay Final = ${formatIdr(totalNet)}`,
        ],
        anomalies: [
          {
            id: 'anom-kitchen-ot',
            title: 'Lembur Dapur Produksi naik 32%',
            detail: `Nadia, Raka, dan Bagas mencatat ${kitchenOtHours} jam lembur kolektif karena kedatangan botol kemasan sore hari.`,
            tone: 'alert',
          },
          {
            id: 'anom-late-studio',
            title: '2 kali keterlambatan ringan di Studio Kreatif',
            detail: 'Dimas Wijaya tercatat 2 hari masuk melewati 09:00 pasca sesi foto malam; potongan otomatis sudah diterapkan.',
            tone: 'growth',
          },
        ],
        payrollBreakdown: breakdown,
      };
    }

    case 'fin.hpp_margin_pricing': {
      const targetMargin = Number(inputs.targetMarginPct ?? 35);
      const hpp = getCatalogItemTotalHpp(selectedItem);
      const currentMargin = getCatalogItemMarginPct(selectedItem);
      const rawRecommended = hpp / (1 - targetMargin / 100);
      const recommendedPrice = Math.ceil(rawRecommended / 5_000) * 5_000;
      const projectedMarginPct = Number(
        (((recommendedPrice - hpp) / recommendedPrice) * 100).toFixed(1),
      );
      const contribution = recommendedPrice - hpp;
      const breakEvenRoas =
        contribution > 0 ? Number((recommendedPrice / contribution).toFixed(2)) : 0;

      return {
        headline: `Harga optimal ${selectedItem.name}: ${formatIdr(recommendedPrice)}`,
        summary: `Menyesuaikan harga dari ${formatIdr(selectedItem.sellingPrice)} ke ${formatIdr(recommendedPrice)} mengangkat margin bersih dari ${currentMargin}% menjadi ${projectedMarginPct}%.`,
        metrics: [
          {
            id: 'h1',
            label: 'Total HPP per Unit',
            valueFormatted: formatIdr(hpp),
            tone: 'neutral',
            benchmarkNote: 'Bahan + Kemasan + Overhead + Fee',
          },
          {
            id: 'h2',
            label: 'Harga Rekomendasi',
            valueFormatted: formatIdr(recommendedPrice),
            tone: 'healthy',
            benchmarkNote: `Margin baru ${projectedMarginPct}%`,
          },
          {
            id: 'h3',
            label: 'Break-Even ROAS / Max CPA',
            valueFormatted: `${breakEvenRoas}x · ${formatIdr(contribution)}`,
            tone: 'growth',
            benchmarkNote: 'Batas aman belanja iklan per transaksi',
          },
        ],
        mathSteps: [
          `HPP = Bahan (${formatIdr(selectedItem.hppBreakdown.materials)}) + Kemasan (${formatIdr(selectedItem.hppBreakdown.packaging)}) + Overhead (${formatIdr(selectedItem.hppBreakdown.overhead)}) + Fee Kanal (${formatIdr(selectedItem.hppBreakdown.channelFee)}) = ${formatIdr(hpp)}`,
          `Rumus Harga Target (${targetMargin}%) = HPP ÷ (1 − ${(targetMargin / 100).toFixed(2)}) = ${formatIdr(rawRecommended)}`,
          `Pembulatan harga psikologis ke kelipatan Rp5.000 = ${formatIdr(recommendedPrice)}`,
          `Break-Even ROAS = ${formatIdr(recommendedPrice)} ÷ ${formatIdr(contribution)} = ${breakEvenRoas}x`,
        ],
        recommendedCatalogPrice: {
          itemId: selectedItem.id,
          itemName: selectedItem.name,
          currentPrice: selectedItem.sellingPrice,
          recommendedPrice,
          projectedMarginPct,
        },
      };
    }

    case 'fin.cashflow_leak_radar': {
      const targetSavings = Number(inputs.targetSavingsPct ?? 10);
      const totalOut = state.transactions
        .filter((t) => t.type === 'OUT')
        .reduce((s, t) => s + t.amount, 0);
      const totalIn = state.transactions
        .filter((t) => t.type === 'IN')
        .reduce((s, t) => s + t.amount, 0);
      const flagged = state.transactions.filter(
        (t) => t.type === 'OUT' && t.benchmarkLimit && t.amount > t.benchmarkLimit,
      );
      const totalExcess = flagged.reduce(
        (s, t) => s + (t.amount - (t.benchmarkLimit ?? t.amount)),
        0,
      );
      const targetRpSaved = Math.round(totalOut * (targetSavings / 100));

      return {
        headline: `Ditemukan ${flagged.length} pos melampaui benchmark sebesar ${formatIdr(totalExcess)}`,
        summary: `Menutup kebocoran biaya dan efisiensi ${targetSavings}% berpotensi menyelamatkan ${formatIdr(targetRpSaved)} per bulan.`,
        metrics: [
          {
            id: 'c1',
            label: 'Arus Kas Bersih Periode Ini',
            valueFormatted: formatIdr(totalIn - totalOut),
            tone: totalIn >= totalOut ? 'healthy' : 'alert',
            benchmarkNote: `Masuk ${formatIdrCompact(totalIn)} · Keluar ${formatIdrCompact(totalOut)}`,
          },
          {
            id: 'c2',
            label: 'Deviasi di Atas Benchmark',
            valueFormatted: formatIdr(totalExcess),
            tone: 'alert',
            benchmarkNote: `${flagged.length} transaksi ditandai Coral`,
          },
          {
            id: 'c3',
            label: `Target Penghematan (${targetSavings}%)`,
            valueFormatted: formatIdr(targetRpSaved),
            tone: 'growth',
            benchmarkNote: 'Dampak langsung ke laba bersih',
          },
        ],
        mathSteps: [
          `Total kas masuk terbukukan: ${formatIdr(totalIn)}`,
          `Total kas keluar terbukukan: ${formatIdr(totalOut)}`,
          ...flagged.map(
            (tx) =>
              `Deviasi "${tx.coa}": ${formatIdr(tx.amount)} vs batas ${formatIdr(tx.benchmarkLimit ?? 0)} (+${formatIdr(tx.amount - (tx.benchmarkLimit ?? 0))})`,
          ),
          `Target penghematan ${targetSavings}% × ${formatIdr(totalOut)} = ${formatIdr(targetRpSaved)}`,
        ],
      };
    }

    case 'studio.paid_ads_kit': {
      const hpp = getCatalogItemTotalHpp(selectedItem);
      const contribution = Math.max(10_000, selectedItem.sellingPrice - hpp);
      const breakEvenRoas = Number((selectedItem.sellingPrice / contribution).toFixed(2));
      const targetRoas = Number((breakEvenRoas * 1.45).toFixed(2));
      const maxCpa = Math.round(contribution * 0.72);

      return {
        headline: `Max CPA aman ${formatIdr(maxCpa)} · Target ROAS ${targetRoas}x`,
        summary: `Kalkulasi iklan untuk ${selectedItem.name} terkunci dari HPP asli sehingga tim kreatif tidak membakar anggaran di bawah titik impas.`,
        metrics: [
          {
            id: 'a1',
            label: 'Max CPA Aman',
            valueFormatted: formatIdr(maxCpa),
            tone: 'healthy',
            benchmarkNote: '72% dari margin kontribusi',
          },
          {
            id: 'a2',
            label: 'Break-Even ROAS',
            valueFormatted: `${breakEvenRoas}x`,
            tone: 'neutral',
            benchmarkNote: 'Titik impas iklan',
          },
          {
            id: 'a3',
            label: 'Target ROAS Profit',
            valueFormatted: `${targetRoas}x`,
            tone: 'growth',
            benchmarkNote: 'Target skala iklan sehat',
          },
        ],
        mathSteps: [
          `Harga jual ${selectedItem.name}: ${formatIdr(selectedItem.sellingPrice)}`,
          `Total HPP + Fee Kanal: ${formatIdr(hpp)}`,
          `Margin kontribusi = ${formatIdr(selectedItem.sellingPrice)} − ${formatIdr(hpp)} = ${formatIdr(contribution)}`,
          `Break-Even ROAS = ${formatIdr(selectedItem.sellingPrice)} ÷ ${formatIdr(contribution)} = ${breakEvenRoas}x`,
        ],
      };
    }

    default: {
      const avgProductivity = Math.round(
        state.staff.reduce((s, m) => s + m.productivityScore, 0) /
          Math.max(1, state.staff.length),
      );
      const hpp = getCatalogItemTotalHpp(selectedItem);
      const marginPct = getCatalogItemMarginPct(selectedItem);

      return {
        headline: `Konteks bisnis & Brand DNA ${state.brandDna.businessName} terkunci`,
        summary: `Parameter deterministik telah dikalibrasi untuk ${selectedItem.name} (margin ${marginPct}%) dan ritme tim (${avgProductivity}/100).`,
        metrics: [
          {
            id: 'd1',
            label: 'SKU Terikat',
            valueFormatted: selectedItem.sku,
            tone: 'ai',
            benchmarkNote: `${formatIdr(selectedItem.sellingPrice)} · Margin ${marginPct}%`,
          },
          {
            id: 'd2',
            label: 'HPP Terverifikasi',
            valueFormatted: formatIdr(hpp),
            tone: 'healthy',
            benchmarkNote: 'Sinkron dari Vault',
          },
          {
            id: 'd3',
            label: 'Skor Produktivitas Tim',
            valueFormatted: `${avgProductivity}/100`,
            tone: 'growth',
            benchmarkNote: `${state.staff.length} anggota aktif`,
          },
        ],
        mathSteps: [
          `Brand DNA aktif: ${state.brandDna.businessName} (${state.brandDna.activeBranch})`,
          `Palet warna terkunci: ${state.brandDna.paletteHex.join(', ')}`,
          `Margin SKU terikat: (${formatIdr(selectedItem.sellingPrice)} − ${formatIdr(hpp)}) ÷ ${formatIdr(selectedItem.sellingPrice)} = ${marginPct}%`,
        ],
      };
    }
  }
}
