import { AspectRatioOption, StudioMode } from './studioRegistry';

export interface PromptTemplate {
  id: string;
  mode: StudioMode;
  title: string;
  subtitle: string;
  promptText: string;
  recommendedRatio: AspectRatioOption;
  focusTag: string;
  previewAssetId: string;
}

export const PROMPT_TEMPLATES: readonly PromptTemplate[] = [
  // =========================================================================
  // IMAGE STUDIO (4 templates)
  // =========================================================================
  {
    id: 'img-cinematic-portrait',
    mode: 'image',
    title: 'Cinematic Portrait',
    subtitle: 'Potret editorial mode dengan pencahayaan berkarakter',
    promptText:
      'Potret editorial mode dalam studio berlatar gelap hangat, pencahayaan rim light dramatis dari sisi kanan, tekstur kain mantel wol terlihat tajam, kedalaman ruang sempit lensa 85mm f/1.4, gradasi warna film analog komersial.',
    recommendedRatio: '4:5',
    focusTag: 'Lensa 85mm · Rim Light',
    previewAssetId: 'fashion-editorial-coat',
  },
  {
    id: 'img-editorial-packshot',
    mode: 'image',
    title: 'Editorial Product Packshot',
    subtitle: 'Foto produk skincare & kemasan di atas batu natural',
    promptText:
      'Foto produk komersial botol serum kaca amber di atas balok batu travertine hangat, cahaya matahari pagi lembut dari jendela samping, bayangan arsitektural bersih, lensa makro 90mm, tampilan editorial minimalis siap katalog.',
    recommendedRatio: '4:5',
    focusTag: 'Makro 90mm · Cahaya Alami',
    previewAssetId: 'skincare-amber-macro',
  },
  {
    id: 'img-architectural-daylight',
    mode: 'image',
    title: 'Architectural Daylight',
    subtitle: 'Visual ruang interior modern dengan garis cahaya tajam',
    promptText:
      'Fotografi arsitektur ruang tamu minimalis berbahan beton ekspos dan kayu ek hangat, sinar matahari sore membentuk pola geometris di lantai, sudut lebar 24mm bebas distorsi, atmosfer tenang kelas majalah desain interior.',
    recommendedRatio: '16:9',
    focusTag: 'Wide 24mm · Golden Hour',
    previewAssetId: 'architecture-concrete-light',
  },
  {
    id: 'img-artisan-culinary',
    mode: 'image',
    title: 'Artisan Culinary Flat-Lay',
    subtitle: 'Komposisi overhead kopi spesialti & sajian kafe',
    promptText:
      'Foto flat-lay tegak lurus 90 derajat cangkir latte art keramik matte, biji kopi sangrai, dan piring roti artisan di meja kayu gelap, pencahayaan jendela difus lembut, kontras warna hangat siap kampanye kuliner.',
    recommendedRatio: '1:1',
    focusTag: 'Overhead 90° · Kontras Hangat',
    previewAssetId: 'coffee-latte-overhead',
  },

  // =========================================================================
  // VIDEO STUDIO (4 templates)
  // =========================================================================
  {
    id: 'vid-slow-motion-macro',
    mode: 'video',
    title: 'Slow Motion Macro',
    subtitle: 'Detail ekstraksi cairan & uap halus dalam gerak lambat',
    promptText:
      'Klip sinematik slow motion makro 24fps mengikuti aliran espresso kental dengan krema keemasan jatuh ke cangkir kaca bening, uap tipis bergerak pelan diterangi cahaya latar hangat, kamera dolly-in sangat stabil.',
    recommendedRatio: '16:9',
    focusTag: '24fps · Dolly-In Makro',
    previewAssetId: 'coffee-espresso-macro',
  },
  {
    id: 'vid-golden-hour-orbit',
    mode: 'video',
    title: 'Golden Hour Orbit',
    subtitle: 'Gerakan orbit 180° vertikal untuk iklan sosial media',
    promptText:
      'Pergerakan kamera orbit perlahan mengelilingi meja kayu kafe saat tuangan kopi artisan berlangsung, cahaya matahari senja memantul lembut di permukaan gelas, transisi halus 5 detik siap format Reels dan kampanye produk.',
    recommendedRatio: '9:16',
    focusTag: 'Orbit 5 dtk · Cahaya Senja',
    previewAssetId: 'coffee-pour-cinema',
  },
  {
    id: 'vid-architectural-push-in',
    mode: 'video',
    title: 'Architectural Dusk Push-In',
    subtitle: 'Sinematografi ruang arsitektur saat transisi senja',
    promptText:
      'Gerakan kamera push-in halus melintasi teras paviliun kaca modern saat langit berubah biru senja, lampu interior kuning hangat menyala perlahan dengan pantulan air kolam yang tenang, kualitas sinema 1080p.',
    recommendedRatio: '16:9',
    focusTag: 'Push-In Stabil · Refleksi Kaca',
    previewAssetId: 'architecture-pavilion-dusk',
  },
  {
    id: 'vid-fluid-refraction',
    mode: 'video',
    title: 'Fluid Refraction Motion',
    subtitle: 'Dinamika minuman botani & pembiasan cahaya studio',
    promptText:
      'Klip komersial minuman botani kristal dengan irisan jeruk segar dan gelembung halus naik perlahan di dalam gelas tinggi, pembiasan cahaya studio bersih bergerak di permukaan meja, fokus tajam tanpa artefak.',
    recommendedRatio: '16:9',
    focusTag: '1080p Motion · Pembiasan Cahaya',
    previewAssetId: 'botanical-drink-motion',
  },

  // =========================================================================
  // 4-ENGINE COMPARE (4 templates)
  // =========================================================================
  {
    id: 'cmp-packaging-typography',
    mode: 'compare',
    title: 'Packaging Typography Benchmark',
    subtitle: 'Uji ketajaman teks label & tata letak kemasan di 4 engine',
    promptText:
      'Desain kemasan tabung kosmetik matte warna krem dan biru tua dengan tipografi sans-serif bersih terbaca jelas, diletakkan di atas podium kotak kraft minimalis dengan pencahayaan studio komersial terarah.',
    recommendedRatio: '1:1',
    focusTag: 'Tipografi Label · Multi-Engine',
    previewAssetId: 'packaging-editorial-ceramic',
  },
  {
    id: 'cmp-luxury-glass-lighting',
    mode: 'compare',
    title: 'Luxury Glass Lighting Study',
    subtitle: 'Bandingkan akurasi pantulan kaca & bayangan produk parfum',
    promptText:
      'Botol parfum kaca tebal berbentuk geometris berisi cairan amber bening di atas permukaan akrilik reflektif, pencahayaan studio kontras bersih dengan sorotan kaustik cahaya alami, komposisi hero kampanye.',
    recommendedRatio: '4:5',
    focusTag: 'Pembiasan Kaca · Studi Cahaya',
    previewAssetId: 'product-fragrance-glass',
  },
  {
    id: 'cmp-fashion-seed-test',
    mode: 'compare',
    title: 'Fashion Lookbook Seed Test',
    subtitle: 'Evaluasi tekstur kain & siluet busana lintas model',
    promptText:
      'Potret katalog busana kontemporer setelan jas potongan tegas berlatar dinding arsitektur bersih, pencahayaan alami merata, detail jahitan dan jatuhnya kain realistis untuk seleksi arah visual koleksi musim ini.',
    recommendedRatio: '4:5',
    focusTag: 'Tekstur Kain · Seed Paralel',
    previewAssetId: 'fashion-runway-tailoring',
  },
  {
    id: 'cmp-minimalist-cosmetic-set',
    mode: 'compare',
    title: 'Minimalist Cosmetic Set',
    subtitle: 'Komposisi multi-objek katalog produk brand UMKM',
    promptText:
      'Rangkaian tiga botol perawatan kulit minimalis berjajar proporsional di atas lempengan batu alam pucat, dedaunan lembut menciptakan bayangan organik, palet warna tenang dan konsisten untuk evaluasi 4 engine.',
    recommendedRatio: '1:1',
    focusTag: 'Multi-Objek · Batu Natural',
    previewAssetId: 'skincare-minimal-stone',
  },

  // =========================================================================
  // 4x UPSCALE (4 templates)
  // =========================================================================
  {
    id: 'up-textile-weave-300dpi',
    mode: 'upscale',
    title: 'Textile & Weave 300 DPI',
    subtitle: 'Pulihkan serat kain & tekstur busana siap cetak katalog',
    promptText:
      'Tingkatkan resolusi 4x hingga siap cetak 300 DPI sambil memulihkan detail serat kain alami, benang jahitan, dan tekstur kulit organik tanpa efek penghalusan plastik atau tepi berlebih.',
    recommendedRatio: '4:5',
    focusTag: '300 DPI · Serat Kain Alami',
    previewAssetId: 'fashion-editorial-coat',
  },
  {
    id: 'up-micro-typography-restore',
    mode: 'upscale',
    title: 'Micro-Typography Label Restore',
    subtitle: 'Tajamkan teks kecil & garis label kemasan produk',
    promptText:
      'Rekonstruksi ketajaman tipografi mikro pada label kemasan dan batas tepi botol kaca hingga 4096 × 2304px, jaga warna asli merek tetap akurat tanpa distorsi huruf atau halo kontras.',
    recommendedRatio: '4:5',
    focusTag: '4096 × 2304px · Anti-Blur Teks',
    previewAssetId: 'skincare-dropper-glow',
  },
  {
    id: 'up-artisan-crust-macro',
    mode: 'upscale',
    title: 'Artisan Crust Macro Sharpness',
    subtitle: 'Detail mikro kuliner untuk poster & menu cetak besar',
    promptText:
      'Pulihkan mikro-tekstur kerak roti sourdough, butiran tepung halus, dan gradasi bayangan hangat pada foto kuliner makro untuk kebutuhan poster cetak format besar dengan kejernihan natural.',
    recommendedRatio: '16:9',
    focusTag: 'Detail Makro · Tanpa Efek Plastik',
    previewAssetId: 'culinary-artisan-bread',
  },
  {
    id: 'up-glass-caustics-print',
    mode: 'upscale',
    title: 'Glass Caustics Print Master',
    subtitle: 'Kejernihan kaca mewah & sorotan cahaya bebas noise',
    promptText:
      'Tingkatkan kejernihan refraksi kaca parfum, kilau tutup logam, dan gradasi latar studio menjadi master cetak 4x bebas noise kompresi sambil mempertahankan rasio aspek dan komposisi asli.',
    recommendedRatio: '4:5',
    focusTag: 'Print Master · Kontras Bersih',
    previewAssetId: 'product-fragrance-glass',
  },
] as const;

export function getPromptTemplatesForMode(
  mode: StudioMode,
): readonly PromptTemplate[] {
  return PROMPT_TEMPLATES.filter((template) => template.mode === mode);
}
