import { StudioMode } from './studioRegistry';

export type FaqCategory =
  | 'all'
  | 'Kredit & Harga'
  | 'Engine & Workflow'
  | 'Privasi & UU PDP';

export interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, 'all'>;
  question: string;
  answer: string;
}

export interface ToolWorkflowStep {
  number: string;
  title: string;
  description: string;
}

export interface ToolTierCapacityRow {
  tierId: string;
  tierName: string;
  priceSummary: string;
  monthlyCredits: number;
  estimatedOutput: string;
}

export interface ToolSamplePrompt {
  id: string;
  label: string;
  promptText: string;
}

export interface ToolSpecificFaq {
  id: string;
  question: string;
  answer: string;
}

export interface SeoToolPage {
  slug: string;
  engineName: string;
  providerGateway: string;
  speedTier: string;
  seoTitle: string;
  metaDescription: string;
  h1: string;
  subtitle: string;
  heroMode: StudioMode;
  defaultModelId: string;
  defaultModelLabel: string;
  creditCost: number;
  creditUnit: string;
  creditDisplay: string;
  workflowSteps: readonly [ToolWorkflowStep, ToolWorkflowStep, ToolWorkflowStep];
  tierCapacities: readonly [
    ToolTierCapacityRow,
    ToolTierCapacityRow,
    ToolTierCapacityRow,
  ];
  samplePrompts: readonly [ToolSamplePrompt, ToolSamplePrompt];
  toolFaqs: readonly [ToolSpecificFaq, ToolSpecificFaq];
}

export type LegalDocId =
  | 'privacy-uupdp'
  | 'terms'
  | 'refund-credits'
  | 'trademark-notice';

export interface LegalDocSection {
  heading: string;
  body: string;
}

export interface LegalDocument {
  id: LegalDocId;
  title: string;
  subtitle: string;
  updatedLabel: string;
  sections: readonly LegalDocSection[];
}

export const FAQ_CATEGORIES: readonly { id: FaqCategory; label: string }[] = [
  { id: 'all', label: 'Semua Topik' },
  { id: 'Kredit & Harga', label: 'Kredit & Harga' },
  { id: 'Engine & Workflow', label: 'Engine & Workflow' },
  { id: 'Privasi & UU PDP', label: 'Privasi & UU PDP' },
] as const;

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: 'faq-dual-bucket',
    category: 'Kredit & Harga',
    question: 'Bagaimana cara kerja Dual-Bucket Credit Ledger di Creative Imaging Labs™?',
    answer:
      'Saldo Anda dipisahkan ke dua kantong transparan. Kantong 1 (Subscription Credits: 100 cr di Starter Micro, 300 cr di Creator Studio, atau 600 cr di Pro UMKM & Tim) selalu dipakai lebih dulu pada setiap siklus tagihan bulanan atau tahunan. Kantong 2 (Additional Top-Up Credits: +180 cr Rp80.000/$5, +400 cr Rp160.000/$10, atau +620 cr Rp240.000/$15) hanya terpakai saat Kantong 1 habis, melakukan rollover selamanya, dan tidak pernah hangus meski langganan Anda dijeda.',
  },
  {
    id: 'faq-credit-weights',
    category: 'Kredit & Harga',
    question:
      'Mengapa bobot kredit video (25–50 cr) berbeda dari gambar (2–4 cr) dan utilitas deterministik gratis (0 cr)?',
    answer:
      'Setiap kredit dipatok transparan ke biaya komputasi riil ($0,01/kredit). Generasi gambar membutuhkan komputasi ringkas sehingga cukup 2 kredit (Gemini Image, Flux Pro, CIL 4x Upscaler) atau 4 kredit (GPT Image). Sintesis video 5 detik memproses ratusan frame berurutan sehingga berbobot 25 kredit (Kling Multi-Shot) hingga 50 kredit (Veo Video Engine). Sementara itu, utilitas deterministik seperti Palette Extractor, QR Vector, dan Video Compressor berjalan lokal di CIL Local Worker sehingga gratis 0 kredit (Unlimited).',
  },
  {
    id: 'faq-auto-refund',
    category: 'Kredit & Harga',
    question: 'Bagaimana mekanisme Auto-Refund instan jika prompt diblokir filter moderasi?',
    answer:
      'Apabila proses generasi gagal atau tertahan oleh filter keselamatan penyedia gateway sebelum aset final terbentuk, sistem ledger CIL secara otomatis membatalkan pemotongan dan mengembalikan 100% kredit ke kantong asal secara instan tanpa perlu mengirim tiket dukungan manual.',
  },
  {
    id: 'faq-compare-chaining',
    category: 'Engine & Workflow',
    question: 'Bagaimana cara kerja 4-Engine Compare (10 cr) dan Workflow Chaining berbasis Asset-ID?',
    answer:
      'Mode 4-Engine Compare mengeksekusi satu prompt master secara paralel di 4 engine gambar dengan biaya tunggal 10 kredit per 4 hasil. Begitu Anda memilih visual terbaik, Asset-ID unik aset tersebut dapat langsung diteruskan ke CIL Precision 4x Upscaler (2 cr) atau ke sintesis video Kling Multi-Shot (25 cr) maupun Veo Video Engine (50 cr) agar identitas produk tetap konsisten.',
  },
  {
    id: 'faq-payment-cancel',
    category: 'Kredit & Harga',
    question:
      'Metode pembayaran apa saja yang didukung dan bagaimana kebijakan pembatalan langganan?',
    answer:
      'Anda dapat bertransaksi dalam mata uang IDR melalui QRIS, Virtual Account bank lokal, dan e-Wallet, atau dalam USD menggunakan kartu debit/kredit global (mulai $3/Rp48.000 per bulan, atau hemat 15% pada siklus tahunan). Pembatalan langganan dilakukan 1-klik langsung dari pengaturan akun tanpa telepon retensi, dan sisa kredit Top-Up di Kantong 2 tetap aman selamanya.',
  },
  {
    id: 'faq-team-rbac',
    category: 'Engine & Workflow',
    question: 'Bagaimana manajemen anggota tim bekerja pada paket Pro UMKM & Tim ($15 / Rp240.000)?',
    answer:
      'Paket Pro UMKM & Tim menyediakan 600 Subscription Credits per bulan dan mendukung hingga 3 anggota tim dalam satu workspace multi-tenant terisolasi. Pemilik workspace dapat berbagi Brand Kit, Locked Recipe, dan kuota kredit terpusat tanpa membagikan kredensial pribadi antar anggota.',
  },
  {
    id: 'faq-uupdp-compliance',
    category: 'Privasi & UU PDP',
    question: 'Bagaimana kepatuhan Creative Imaging Labs™ terhadap UU PDP No. 27/2022?',
    answer:
      'Seluruh aset, prompt, dan Brand Kit disimpan dalam isolasi data multi-tenant per workspace dengan kontrol akses ketat. Aset Anda tidak pernah dipakai untuk melatih ulang model AI pihak ketiga atau internal, dan Anda memiliki hak penghapusan akun serta seluruh data aset secara penuh melalui mekanisme 1-klik (hubungi DPO kami di privacy@creativeimaginglabs.com untuk permintaan audit resmi).',
  },
  {
    id: 'faq-commercial-ip',
    category: 'Privasi & UU PDP',
    question:
      'Siapa pemilik hak komersial hasil generasi, dan apa posisi CIL terhadap merek model pihak ketiga?',
    answer:
      'Hak penggunaan komersial atas aset yang Anda hasilkan mengikuti ketentuan lisensi komersial masing-masing gateway API resmi yang Anda pilih. Creative Imaging Labs™ beroperasi secara independen sebagai studio orkestrasi melalui gateway API komersial berizin dan tidak berafiliasi dengan pemilik merek model pihak ketiga mana pun.',
  },
] as const;

export const SEO_TOOL_PAGES: readonly SeoToolPage[] = [
  {
    slug: 'gemini-image',
    engineName: 'Gemini Image Engine',
    providerGateway: 'Google Gateway',
    speedTier: 'Cepat',
    seoTitle: 'Gemini Image Engine — Studio Visual Komersial 2 Kredit | Creative Imaging Labs™',
    metaDescription:
      'Orkestrasi Gemini Image Engine melalui Google Gateway hanya 2 kredit per gambar. Ideal untuk katalog UMKM, foto produk, dan kampanye visual konsisten.',
    h1: 'Gemini Image Engine untuk Visual Komersial Presisi',
    subtitle:
      'Hasilkan foto katalog produk, komposisi studio, dan aset kampanye merek beresolusi tinggi dengan tarif transparan 2 kredit / gambar melalui Google Gateway.',
    heroMode: 'image',
    defaultModelId: 'gemini-image',
    defaultModelLabel: 'Gemini Image Engine',
    creditCost: 2,
    creditUnit: 'per gambar',
    creditDisplay: '2 kredit / gambar',
    workflowSteps: [
      {
        number: '01',
        title: 'Kunci Arahan Visual',
        description:
          'Masukkan deskripsi pencahayaan studio, tekstur material, dan lampirkan gambar referensi merek langsung di konsol.',
      },
      {
        number: '02',
        title: 'Render via Google Gateway',
        description:
          'Eksekusi cepat 2 kredit per gambar dengan rasio aspek presisi (1:1, 4:5, 16:9, atau 9:16) dan auto-refund jika terblokir moderasi.',
      },
      {
        number: '03',
        title: 'Lanjutkan ke 4x atau Video',
        description:
          'Tingkatkan aset terpilih ke 4096 × 2304px lewat CIL 4x Upscaler (2 cr) atau teruskan ke video lewat Asset-ID.',
      },
    ],
    tierCapacities: [
      {
        tierId: 'starter-micro',
        tierName: 'Starter Micro',
        priceSummary: '$3 / Rp48.000 per bln',
        monthlyCredits: 100,
        estimatedOutput: '50 gambar komersial / bln',
      },
      {
        tierId: 'creator-studio',
        tierName: 'Creator Studio',
        priceSummary: '$8 / Rp128.000 per bln',
        monthlyCredits: 300,
        estimatedOutput: '150 gambar komersial / bln',
      },
      {
        tierId: 'pro-umkm-tim',
        tierName: 'Pro UMKM & Tim',
        priceSummary: '$15 / Rp240.000 per bln',
        monthlyCredits: 600,
        estimatedOutput: '300 gambar komersial / bln (3 anggota)',
      },
    ],
    samplePrompts: [
      {
        id: 'gemini-prompt-skincare',
        label: 'Foto Katalog Serum Travertine',
        promptText:
          'Foto studio komersial botol serum kaca amber di atas batu travertine hangat, cahaya matahari pagi lembut dari kanan, bayangan arsitektural rapi, lensa makro 85mm.',
      },
      {
        id: 'gemini-prompt-kuliner',
        label: 'Hidangan Artisan Editorial',
        promptText:
          'Fotografi kuliner editorial semangkuk matcha latte artisan di atas meja keramik matte gelap, uap tipis, pencahayaan jendela lembut, komposisi 45 derajat.',
      },
    ],
    toolFaqs: [
      {
        id: 'gemini-faq-1',
        question: 'Berapa biaya kredit per render pada Gemini Image Engine?',
        answer:
          'Setiap render pada Gemini Image Engine berbobot tepat 2 kredit / gambar. Dengan paket Starter Micro (100 cr · $3 / Rp48.000), Anda dapat menghasilkan hingga 50 gambar per bulan, dan kredit terblokir moderasi langsung dikembalikan otomatis.',
      },
      {
        id: 'gemini-faq-2',
        question: 'Apakah rasio aspek 4:5 untuk marketplace dan Instagram didukung?',
        answer:
          'Ya. Anda dapat memilih rasio 1:1, 4:5, 16:9, atau 9:16 sebelum eksekusi dan mengunci Brand Kit pada paket Creator Studio atau Pro UMKM & Tim.',
      },
    ],
  },
  {
    slug: 'flux-pro',
    engineName: 'Flux Pro Series',
    providerGateway: 'Fal.ai Gateway',
    speedTier: 'Cepat',
    seoTitle: 'Flux Pro Series — Fotorealisme & Seed Deterministik 2 Kredit | Creative Imaging Labs™',
    metaDescription:
      'Jalankan Flux Pro Series lewat Fal.ai Gateway dengan biaya 2 kredit per gambar. Ideal untuk lookbook fashion, interior, dan iterasi produk berbasis seed.',
    h1: 'Flux Pro Series untuk Tekstur Fotorealistis & Konsistensi Seed',
    subtitle:
      'Kualitas tekstur kain, kulit, dan arsitektur yang natural dengan kontrol seed deterministik seharga 2 kredit / gambar melalui Fal.ai Gateway.',
    heroMode: 'image',
    defaultModelId: 'flux-pro',
    defaultModelLabel: 'Flux Pro Series',
    creditCost: 2,
    creditUnit: 'per gambar',
    creditDisplay: '2 kredit / gambar',
    workflowSteps: [
      {
        number: '01',
        title: 'Tetapkan Prompt & Seed',
        description:
          'Susun detail material dan pencahayaan pada konsol untuk menjaga konsistensi sudut pengambilan gambar lintas seri produk.',
      },
      {
        number: '02',
        title: 'Eksekusi 2 Kredit via Fal.ai',
        description:
          'Flux Pro Series merender detail fotorealistis dalam hitungan detik dengan biaya 2 kredit / gambar.',
      },
      {
        number: '03',
        title: 'Siap Cetak atau Animasi',
        description:
          'Gandakan ketajaman untuk lookbook cetak melalui CIL 4x Upscaler (2 cr) atau ubah menjadi klip iklan 5 detik.',
      },
    ],
    tierCapacities: [
      {
        tierId: 'starter-micro',
        tierName: 'Starter Micro',
        priceSummary: '$3 / Rp48.000 per bln',
        monthlyCredits: 100,
        estimatedOutput: '50 gambar lookbook / bln',
      },
      {
        tierId: 'creator-studio',
        tierName: 'Creator Studio',
        priceSummary: '$8 / Rp128.000 per bln',
        monthlyCredits: 300,
        estimatedOutput: '150 gambar lookbook / bln',
      },
      {
        tierId: 'pro-umkm-tim',
        tierName: 'Pro UMKM & Tim',
        priceSummary: '$15 / Rp240.000 per bln',
        monthlyCredits: 600,
        estimatedOutput: '300 gambar lookbook / bln (3 anggota)',
      },
    ],
    samplePrompts: [
      {
        id: 'flux-prompt-fashion',
        label: 'Lookbook Tenun Kontemporer',
        promptText:
          'Potret editorial studio jaket tenun kontemporer bertekstur linen kasar, pencahayaan rim lembut, latar dinding beton arsitektural netral, lensa 50mm f/2.8.',
      },
      {
        id: 'flux-prompt-interior',
        label: 'Interior Kafe Minimalis',
        promptText:
          'Foto arsitektur interior kafe minimalis dengan meja kayu jati solid, cahaya sore hangat masuk melalui kisi kayu, bayangan geometris bersih.',
      },
    ],
    toolFaqs: [
      {
        id: 'flux-faq-1',
        question: 'Kapan sebaiknya memilih Flux Pro Series dibanding model gambar lainnya?',
        answer:
          'Pilih Flux Pro Series (2 kredit / gambar) saat memproduksi lookbook fashion, interior arsitektur, atau foto produk yang menuntut tekstur material autentik dan konsistensi antar seri menggunakan seed deterministik.',
      },
      {
        id: 'flux-faq-2',
        question: 'Bisakah saya membandingkan Flux Pro dengan Gemini dan GPT Image sekaligus?',
        answer:
          'Bisa. Gunakan mode 4-Engine Compare (10 kredit / 4 hasil) di beranda untuk melihat output keempat engine berdampingan dari satu prompt master.',
      },
    ],
  },
  {
    slug: 'gpt-image',
    engineName: 'GPT Image Engine',
    providerGateway: 'OpenAI Gateway',
    speedTier: 'Cepat',
    seoTitle: 'GPT Image Engine — Presisi Tipografi & Kemasan 4 Kredit | Creative Imaging Labs™',
    metaDescription:
      'Gunakan GPT Image Engine melalui OpenAI Gateway seharga 4 kredit per gambar untuk poster kampanye, label kemasan berteks, dan adegan multi-objek presisi.',
    h1: 'GPT Image Engine untuk Tipografi Kemasan & Tata Letak Kompleks',
    subtitle:
      'Presisi tinggi dalam merender teks merek, poster kampanye, dan komposisi produk multi-elemen melalui OpenAI Gateway dengan biaya 4 kredit / gambar.',
    heroMode: 'image',
    defaultModelId: 'gpt-image',
    defaultModelLabel: 'GPT Image Engine',
    creditCost: 4,
    creditUnit: 'per gambar',
    creditDisplay: '4 kredit / gambar',
    workflowSteps: [
      {
        number: '01',
        title: 'Tulis Instruksi Teks & Layout',
        description:
          'Sertakan kalimat judul, nama merek, atau tata letak objek spesifik secara terstruktur di dalam textarea prompt.',
      },
      {
        number: '02',
        title: 'Render Presisi 4 Kredit',
        description:
          'OpenAI Gateway mengeksekusi relasi spasial dan huruf label kemasan secara akurat dengan biaya 4 kredit / gambar.',
      },
      {
        number: '03',
        title: 'Finalisasi untuk Cetak & Iklan',
        description:
          'Periksa ketajaman tipografi menggunakan CIL 4x Upscaler (2 cr) atau kompres aset siap unggah dengan utilitas 0 kredit.',
      },
    ],
    tierCapacities: [
      {
        tierId: 'starter-micro',
        tierName: 'Starter Micro',
        priceSummary: '$3 / Rp48.000 per bln',
        monthlyCredits: 100,
        estimatedOutput: '25 gambar tipografi / bln',
      },
      {
        tierId: 'creator-studio',
        tierName: 'Creator Studio',
        priceSummary: '$8 / Rp128.000 per bln',
        monthlyCredits: 300,
        estimatedOutput: '75 gambar tipografi / bln',
      },
      {
        tierId: 'pro-umkm-tim',
        tierName: 'Pro UMKM & Tim',
        priceSummary: '$15 / Rp240.000 per bln',
        monthlyCredits: 600,
        estimatedOutput: '150 gambar tipografi / bln (3 anggota)',
      },
    ],
    samplePrompts: [
      {
        id: 'gpt-prompt-packaging',
        label: 'Kemasan Teh Artisan Berlabel',
        promptText:
          'Desain kemasan kaleng teh artisan warna biru malam matte dengan teks emas tipis bertuliskan "SENJA BOTANICAL", diletakkan di atas meja batu gelap, cahaya studio lembut.',
      },
      {
        id: 'gpt-prompt-poster',
        label: 'Poster Pameran Produk Minimalis',
        promptText:
          'Tata letak poster editorial pameran keramik lokal dengan tipografi serif bersih di bagian atas dan siluet vas terakota di bagian tengah, latar krem hangat.',
      },
    ],
    toolFaqs: [
      {
        id: 'gpt-faq-1',
        question: 'Mengapa GPT Image Engine berbobot 4 kredit per gambar?',
        answer:
          'Bobot 4 kredit mencerminkan biaya gateway API untuk penalaran tata letak kompleks dan ketepatan teks pada poster atau kemasan. Anda tetap terlindungi auto-refund otomatis jika hasil terblokir filter moderasi.',
      },
      {
        id: 'gpt-faq-2',
        question: 'Apakah teks bahasa Indonesia pada kemasan dirender dengan akurat?',
        answer:
          'Ya, cantumkan teks target di dalam tanda kutip pada prompt Anda dan gunakan rasio 4:5 atau 1:1 untuk keterbacaan optimal.',
      },
    ],
  },
  {
    slug: 'cil-upscale-4x',
    engineName: 'CIL Precision 4x Upscaler',
    providerGateway: 'CIL Imaging Worker',
    speedTier: 'Cepat',
    seoTitle: 'CIL Precision 4x Upscaler — Peningkatan Resolusi Siap Cetak 2 Kredit | Creative Imaging Labs™',
    metaDescription:
      'Tingkatkan draf 1024px menjadi master siap cetak 4096 × 2304px dengan CIL Precision 4x Upscaler seharga 2 kredit per aset tanpa artefak plastik.',
    h1: 'CIL Precision 4x Upscaler untuk Master Cetak 4096 × 2304px',
    subtitle:
      'Rekonstruksi serat kain, tepi tipografi kemasan, dan pantulan kaca dari draf 1x ke resolusi 4x siap cetak hanya 2 kredit / aset.',
    heroMode: 'upscale',
    defaultModelId: 'cil-upscale-4x',
    defaultModelLabel: 'CIL Precision 4x Upscaler',
    creditCost: 2,
    creditUnit: 'per aset',
    creditDisplay: '2 kredit / aset',
    workflowSteps: [
      {
        number: '01',
        title: 'Lampirkan Aset atau Asset-ID',
        description:
          'Unggah gambar sumber dari perangkat atau teruskan hasil render terbaik dari Image Studio / 4-Engine Compare.',
      },
      {
        number: '02',
        title: 'Rekonstruksi Optikal 4x',
        description:
          'CIL Imaging Worker memulihkan detail mikro tanpa menghaluskan tekstur kulit atau kertas secara berlebihan (2 kredit / aset).',
      },
      {
        number: '03',
        title: 'Ekspor Master 300 DPI',
        description:
          'Unduh aset beresolusi tinggi dengan rasio aspek asli terjaga penuh, siap untuk cetak kemasan, spanduk, dan lookbook.',
      },
    ],
    tierCapacities: [
      {
        tierId: 'starter-micro',
        tierName: 'Starter Micro',
        priceSummary: '$3 / Rp48.000 per bln',
        monthlyCredits: 100,
        estimatedOutput: '50 aset 4x upscale / bln',
      },
      {
        tierId: 'creator-studio',
        tierName: 'Creator Studio',
        priceSummary: '$8 / Rp128.000 per bln',
        monthlyCredits: 300,
        estimatedOutput: '150 aset 4x upscale / bln',
      },
      {
        tierId: 'pro-umkm-tim',
        tierName: 'Pro UMKM & Tim',
        priceSummary: '$15 / Rp240.000 per bln',
        monthlyCredits: 600,
        estimatedOutput: '300 aset 4x upscale / bln (3 anggota)',
      },
    ],
    samplePrompts: [
      {
        id: 'upscale-prompt-label',
        label: 'Restorasi Tipografi Kemasan 300 DPI',
        promptText:
          'Tajamkan tepi tipografi serif pada label kertas linen dan refleksi kaca botol amber untuk kebutuhan cetak katalog 300 DPI, hindari penghalusan plastik.',
      },
      {
        id: 'upscale-prompt-fabric',
        label: 'Detail Serat Tenun & Batik',
        promptText:
          'Pertahankan tekstur serat tenun alami dan detail motif batik tulis pada resolusi 4x tanpa mengubah warna dasar kain.',
      },
    ],
    toolFaqs: [
      {
        id: 'upscale-faq-1',
        question: 'Apakah 4x Upscaler mengubah rasio aspek gambar asli saya?',
        answer:
          'Tidak. Mode 4x Upscale mempertahankan rasio aspek asli secara otomatis agar komposisi desain Anda tidak terpotong.',
      },
      {
        id: 'upscale-faq-2',
        question: 'Berapa kredit yang dibutuhkan per peningkatan resolusi 4x?',
        answer:
          'Biaya tetap 2 kredit / aset, sehingga paket Starter Micro (100 cr · $3 / Rp48.000) sudah cukup untuk 50 kali upscale siap cetak.',
      },
    ],
  },
  {
    slug: 'kling-omni',
    engineName: 'Kling Multi-Shot',
    providerGateway: 'Fal.ai Gateway',
    speedTier: 'Sinematik',
    seoTitle: 'Kling Multi-Shot — Sintesis Video Iklan 5 Detik 25 Kredit | Creative Imaging Labs™',
    metaDescription:
      'Produksi video iklan produk 5 detik 1080p dengan konsistensi subjek tinggi lewat Kling Multi-Shot (Fal.ai Gateway) seharga 25 kredit per 5 detik.',
    h1: 'Kling Multi-Shot untuk Klip Iklan Produk & Gerak Terkendali',
    subtitle:
      'Sintesis klip video 5 detik beresolusi 1080p dengan kestabilan subjek produk dan transisi kamera halus seharga 25 kredit / 5 dtk via Fal.ai Gateway.',
    heroMode: 'video',
    defaultModelId: 'kling-omni',
    defaultModelLabel: 'Kling Multi-Shot',
    creditCost: 25,
    creditUnit: 'per 5 dtk',
    creditDisplay: '25 kredit / 5 dtk',
    workflowSteps: [
      {
        number: '01',
        title: 'Pilih Frame Awal atau Prompt Gerak',
        description:
          'Lampirkan gambar produk dari Image Studio atau tulis arahan pergerakan kamera (orbit, dolly-in, pan) di konsol.',
      },
      {
        number: '02',
        title: 'Sintesis 24fps via Fal.ai Gateway',
        description:
          'Kling Multi-Shot menghasilkan klip 5 detik dengan konsistensi bentuk produk seharga 25 kredit / 5 dtk.',
      },
      {
        number: '03',
        title: 'Optimasi Ukuran Siap Tayang',
        description:
          'Gunakan Video Compressor 0 kredit di CIL Local Worker agar klip siap diunggah ke kampanye digital tanpa mengurangi ketajaman.',
      },
    ],
    tierCapacities: [
      {
        tierId: 'starter-micro',
        tierName: 'Starter Micro',
        priceSummary: '$3 / Rp48.000 per bln',
        monthlyCredits: 100,
        estimatedOutput: '4 klip video 5 dtk / bln',
      },
      {
        tierId: 'creator-studio',
        tierName: 'Creator Studio',
        priceSummary: '$8 / Rp128.000 per bln',
        monthlyCredits: 300,
        estimatedOutput: '12 klip video 5 dtk / bln',
      },
      {
        tierId: 'pro-umkm-tim',
        tierName: 'Pro UMKM & Tim',
        priceSummary: '$15 / Rp240.000 per bln',
        monthlyCredits: 600,
        estimatedOutput: '24 klip video 5 dtk / bln (3 anggota)',
      },
    ],
    samplePrompts: [
      {
        id: 'kling-prompt-serum',
        label: 'Orbit Halus Botol Skincare',
        promptText:
          'Gerakan kamera orbit lambat 180 derajat mengelilingi botol serum kaca amber di atas travertine, kilau air bergerak halus, cahaya pagi sinematik 24fps.',
      },
      {
        id: 'kling-prompt-sneakers',
        label: 'Reveal Produk Sepatu Lokal',
        promptText:
          'Kamera bergerak rendah menyusuri siluet sepatu kanvas artisan dengan bayangan jendela bergeser perlahan, detail jahitan tetap tajam sepanjang klip.',
      },
    ],
    toolFaqs: [
      {
        id: 'kling-faq-1',
        question: 'Berapa banyak klip 5 detik yang bisa saya produksi per bulan di paket Creator Studio?',
        answer:
          'Dengan 300 Subscription Credits di Creator Studio ($8 / Rp128.000) dan bobot 25 kredit / 5 dtk, Anda dapat memproduksi hingga 12 klip video Kling Multi-Shot setiap bulan.',
      },
      {
        id: 'kling-faq-2',
        question: 'Apakah kredit terpotong jika video terblokir moderasi saat proses berlangsung?',
        answer:
          'Tidak. Sistem Auto-Refund instan akan mengembalikan seluruh 25 kredit ke kantong asal apabila generasi terblokir filter moderasi.',
      },
    ],
  },
  {
    slug: 'veo-video',
    engineName: 'Veo Video Engine',
    providerGateway: 'Google Gateway',
    speedTier: 'Sinematik',
    seoTitle: 'Veo Video Engine — Video Flagship Sinematik 50 Kredit | Creative Imaging Labs™',
    metaDescription:
      'Produksi video sinematik kelas flagship 1080p menggunakan Veo Video Engine via Google Gateway seharga 50 kredit per klip 5 detik.',
    h1: 'Veo Video Engine untuk Sinematografi Flagship & Fisika Cahaya Alami',
    subtitle:
      'Kualitas gerak kamera sinematik, pencahayaan volumetrik realistis, dan kontinuitas adegan tingkat produksi melalui Google Gateway seharga 50 kredit / 5 dtk.',
    heroMode: 'video',
    defaultModelId: 'veo-video',
    defaultModelLabel: 'Veo Video Engine',
    creditCost: 50,
    creditUnit: 'per 5 dtk',
    creditDisplay: '50 kredit / 5 dtk',
    workflowSteps: [
      {
        number: '01',
        title: 'Rancang Skenario Sinematik',
        description:
          'Definisikan pergerakan kamera, kedalaman ruang lensa, dan dinamika cahaya atau gunakan referensi Asset-ID dari Image Studio.',
      },
      {
        number: '02',
        title: 'Render Flagship 50 Kredit',
        description:
          'Google Gateway menyusun frame 1080p 24fps dengan simulasi fisika cairan, uap, dan pantulan yang natural.',
      },
      {
        number: '03',
        title: 'Kombinasikan dengan Top-Up Permanen',
        description:
          'Saat kebutuhan video kampanye melonjak, tambahkan paket Top-Up Ringan (+180 cr) atau Produksi (+400 cr) yang rollover selamanya.',
      },
    ],
    tierCapacities: [
      {
        tierId: 'starter-micro',
        tierName: 'Starter Micro',
        priceSummary: '$3 / Rp48.000 per bln',
        monthlyCredits: 100,
        estimatedOutput: '2 klip flagship 5 dtk / bln',
      },
      {
        tierId: 'creator-studio',
        tierName: 'Creator Studio',
        priceSummary: '$8 / Rp128.000 per bln',
        monthlyCredits: 300,
        estimatedOutput: '6 klip flagship 5 dtk / bln',
      },
      {
        tierId: 'pro-umkm-tim',
        tierName: 'Pro UMKM & Tim',
        priceSummary: '$15 / Rp240.000 per bln',
        monthlyCredits: 600,
        estimatedOutput: '12 klip flagship 5 dtk / bln (3 anggota)',
      },
    ],
    samplePrompts: [
      {
        id: 'veo-prompt-espresso',
        label: 'Tuangan Espresso Golden Hour',
        promptText:
          'Dolly-in sinematik menuju tuangan espresso ke gelas kristal bening, uap tipis diterangi cahaya keemasan pagi di kafe kontemporer, 24fps anamorphic.',
      },
      {
        id: 'veo-prompt-silk',
        label: 'Kain Sutra Tertiup Angin Studio',
        promptText:
          'Gerak lambat kain sutra berwarna mint lembut melayang melewati balok batu travertine di studio minimalis, cahaya terarah halus dan bayangan presisi.',
      },
    ],
    toolFaqs: [
      {
        id: 'veo-faq-1',
        question: 'Apa perbedaan utama Veo Video Engine (50 cr) dengan Kling Multi-Shot (25 cr)?',
        answer:
          'Kling Multi-Shot (25 kredit / 5 dtk) sangat efisien untuk rotasi produk dan iklan harian bervolume tinggi, sedangkan Veo Video Engine (50 kredit / 5 dtk) unggul pada adegan sinematik dengan fisika cahaya, cairan, dan dinamika kamera flagship.',
      },
      {
        id: 'veo-faq-2',
        question: 'Apakah paket Top-Up bisa digunakan untuk render Veo Video Engine?',
        answer:
          'Ya. Jika kuota langganan (Kantong 1) habis, sistem otomatis mengambil kredit dari Kantong 2 (Top-Up permanen) tanpa selisih tarif.',
      },
    ],
  },
  {
    slug: 'cil-deterministic-suite',
    engineName: 'Palette, QR & Video Compressor',
    providerGateway: 'CIL Local Worker',
    speedTier: 'Instan',
    seoTitle: 'Palette, QR & Video Compressor — Utilitas Studio 0 Kredit | Creative Imaging Labs™',
    metaDescription:
      'Ekstraksi palet warna merek, generator QR vektor kampanye, dan kompresor video siap tayang 100% gratis 0 kredit (Unlimited) di CIL Local Worker.',
    h1: 'Palette, QR & Video Compressor — Utilitas Studio 0 Kredit',
    subtitle:
      'Perangkat deterministik harian yang berjalan di CIL Local Worker tanpa memotong saldo kredit langganan maupun top-up Anda sedikit pun (0 kredit / Unlimited).',
    heroMode: 'upscale',
    defaultModelId: 'cil-upscale-4x',
    defaultModelLabel: 'Palette, QR & Video Compressor (0 Kredit)',
    creditCost: 0,
    creditUnit: 'Unlimited',
    creditDisplay: '0 kredit (Unlimited)',
    workflowSteps: [
      {
        number: '01',
        title: 'Pilih Utilitas Deterministik',
        description:
          'Ekstrak palet hex merek dari foto produk, buat kode QR vektor untuk kemasan, atau siapkan profil kompresi video.',
      },
      {
        number: '02',
        title: 'Proses Instan 0 Kredit',
        description:
          'CIL Local Worker menjalankan seluruh utilitas deterministik secara instan tanpa mengurangi Kantong 1 maupun Kantong 2.',
      },
      {
        number: '03',
        title: 'Terapkan ke Kampanye & Brand Kit',
        description:
          'Simpan palet warna ke Brand Kit agar setiap render di Gemini, Flux, atau GPT Image mematuhi identitas merek Anda.',
      },
    ],
    tierCapacities: [
      {
        tierId: 'starter-micro',
        tierName: 'Starter Micro',
        priceSummary: '$3 / Rp48.000 per bln',
        monthlyCredits: 100,
        estimatedOutput: 'Unlimited (0 kredit) + 100 cr AI',
      },
      {
        tierId: 'creator-studio',
        tierName: 'Creator Studio',
        priceSummary: '$8 / Rp128.000 per bln',
        monthlyCredits: 300,
        estimatedOutput: 'Unlimited (0 kredit) + 300 cr AI',
      },
      {
        tierId: 'pro-umkm-tim',
        tierName: 'Pro UMKM & Tim',
        priceSummary: '$15 / Rp240.000 per bln',
        monthlyCredits: 600,
        estimatedOutput: 'Unlimited (0 kredit) + 600 cr AI',
      },
    ],
    samplePrompts: [
      {
        id: 'util-prompt-brand',
        label: 'Siapkan Aset Kampanye & Palet Merek',
        promptText:
          'Ekstrak palet warna utama dari kemasan produk terlampir dan siapkan aset siap cetak 4x beserta kode QR tautan katalog kampanye.',
      },
      {
        id: 'util-prompt-compress',
        label: 'Finalisasi Aset Video & Lookbook',
        promptText:
          'Pertahankan konsistensi palet merek dan siapkan aset akhir dengan ketajaman penuh sebelum kompresi distribusi media sosial.',
      },
    ],
    toolFaqs: [
      {
        id: 'util-faq-1',
        question: 'Mengapa utilitas Palette, QR, dan Video Compressor gratis 0 kredit?',
        answer:
          'Karena utilitas deterministik berjalan di CIL Local Worker tanpa memanggil gateway GPU eksternal. Kami memastikan pengguna dapat menyiapkan aset harian tanpa pemborosan kredit.',
      },
      {
        id: 'util-faq-2',
        question: 'Apakah penggunaan Unlimited berlaku juga untuk paket Starter Micro ($3 / Rp48.000)?',
        answer:
          'Ya. Seluruh tier berlangganan dari Starter Micro, Creator Studio, hingga Pro UMKM & Tim mendapatkan akses 0 kredit (Unlimited) untuk utilitas deterministik.',
      },
    ],
  },
] as const;

export const LEGAL_DOCS: readonly LegalDocument[] = [
  {
    id: 'privacy-uupdp',
    title: 'Kebijakan Privasi & Kepatuhan UU PDP No. 27/2022',
    subtitle:
      'Komitmen perlindungan data pribadi, isolasi tenant workspace, dan hak subjek data.',
    updatedLabel: 'Berlaku · Pembaruan 2026',
    sections: [
      {
        heading: '1. Isolasi Data Multi-Tenant per Workspace',
        body: 'Setiap prompt, gambar referensi, Brand Kit, Locked Recipe, dan hasil generasi disimpan dalam partisi workspace terisolasi. Anggota di luar workspace Anda—termasuk pengguna lain di platform Creative Imaging Labs™—tidak pernah memiliki akses baca maupun indeks atas aset Anda.',
      },
      {
        heading: '2. Jaminan Zero Model Training',
        body: 'Aset, prompt, dan materi merek yang Anda proses di studio tidak pernah digunakan untuk melatih ulang model AI internal maupun model pihak ketiga. Pemrosesan melalui gateway komersial resmi tunduk pada perjanjian zero-retention / non-training komersial.',
      },
      {
        heading: '3. Hak Hapus Data Penuh 1-Klik & Kontak DPO',
        body: 'Sesuai mandat UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP), Anda berhak mengakses, mengekspor, memperbaiki, serta menghapus akun beserta seluruh aset dan riwayat produksi Anda secara permanen melalui kontrol 1-klik. Permintaan audit atau pertanyaan kepatuhan dapat dikirimkan langsung ke Data Protection Officer (DPO) kami di privacy@creativeimaginglabs.com.',
      },
    ],
  },
  {
    id: 'terms',
    title: 'Ketentuan Layanan Creative Imaging Labs™',
    subtitle:
      'Aturan penggunaan platform orkestrasi multi-model untuk kreator, UMKM, dan tim agensi.',
    updatedLabel: 'Berlaku · Pembaruan 2026',
    sections: [
      {
        heading: '1. Penggunaan Komersial yang Sah',
        body: 'Pengguna yang berlangganan paket Starter Micro, Creator Studio, atau Pro UMKM & Tim berhak memanfaatkan aset hasil generasi untuk keperluan komersial yang sah (katalog produk, iklan digital, kemasan cetak, dan kampanye klien) sesuai kebijakan penggunaan wajar masing-masing gateway model.',
      },
      {
        heading: '2. Larangan Konten Berbahaya & Pelanggaran Hak Cipta',
        body: 'Pengguna dilarang menggunakan studio untuk memproduksi konten melanggar hukum, penipuan identitas, materi non-konsensual, atau pelanggaran hak kekayaan intelektual pihak ketiga secara sengaja.',
      },
      {
        heading: '3. Pembatalan 1-Klik Tanpa Jebakan Retensi',
        body: 'Anda dapat menghentikan perpanjangan otomatis langganan kapan saja dalam satu klik melalui panel akun tanpa harus menghubungi tim penjualan atau melewati alur konfirmasi manipulatif.',
      },
    ],
  },
  {
    id: 'refund-credits',
    title: 'Aturan Dual-Bucket Credit Ledger & Auto-Refund',
    subtitle:
      'Transparansi penuh mengenai urutan pemakaian kredit, rollover permanen, dan pengembalian otomatis.',
    updatedLabel: 'Berlaku · Pembaruan 2026',
    sections: [
      {
        heading: '1. Kantong 1 vs Kantong 2 (Prioritas Pakai)',
        body: 'Kantong 1 (Subscription Credits: 100 / 300 / 600 kredit per bulan) selalu dipakai terlebih dahulu pada siklus berjalan dan diperbarui pada tanggal penagihan berikutnya. Kantong 2 (Additional Top-Up Credits: +180 / +400 / +620 kredit) hanya terpakai bila Kantong 1 habis, melakukan rollover selamanya, dan tidak pernah hangus meski langganan dijeda.',
      },
      {
        heading: '2. Bobot Kredit Baku per Operasi',
        body: 'Seluruh operasi mengikuti bobot tetap: Utilitas Deterministik (0 cr), Gemini Image / Flux Pro / CIL 4x Upscaler (2 cr), GPT Image (4 cr), 4-Engine Compare (10 cr), Kling Multi-Shot 5 dtk (25 cr), dan Veo Video Engine 5 dtk (50 cr).',
      },
      {
        heading: '3. Auto-Refund Instan Saat Terblokir Moderasi',
        body: 'Jika eksekusi prompt diblokir oleh filter moderasi atau mengalami kegagalan gateway sebelum aset dikirim, kredit yang dipesan langsung dikembalikan 100% ke kantong asalnya secara otomatis.',
      },
    ],
  },
  {
    id: 'trademark-notice',
    title: 'Pemberitahuan Non-Afiliasi & Merek Pihak Ketiga',
    subtitle:
      'Kejelasan posisi independen Creative Imaging Labs™ terhadap penyedia model AI eksternal.',
    updatedLabel: 'Berlaku · Pembaruan 2026',
    sections: [
      {
        heading: '1. Pengakuan Merek Dagang Pemilik Asli',
        body: 'Nama produk, model, dan penyedia gateway termasuk Google, Gemini, Veo, OpenAI, GPT Image, Black Forest Labs, FLUX, Kling, dan Fal.ai merupakan merek dagang atau merek terdaftar milik masing-masing pemegang haknya.',
      },
      {
        heading: '2. Operasional Independen Melalui Gateway Komersial Resmi',
        body: 'Creative Imaging Labs™ (creativeimaginglabs.com) beroperasi sebagai studio perangkat lunak independen yang mengorkestrasi berbagai engine melalui gateway API komersial berizin. Penyebutan nama model bersifat deskriptif untuk menginformasikan kapabilitas routing dan bobot kredit kepada pengguna, tanpa menyiratkan dukungan resmi, kemitraan merek, atau afiliasi perusahaan.',
      },
    ],
  },
] as const;
