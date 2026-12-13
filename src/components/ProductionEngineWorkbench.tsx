import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  Frame,
  Maximize2,
  Palette,
  QrCode,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { useFirebaseAuth } from '../contexts/FirebaseAuthContext';
import { getTierLimitsForUser, toEngineUser } from '../lib/enginePolicy';
import { StudioMode } from '../data/studioRegistry';
import {
  BrandKitProfile,
  COMMERCIAL_CHANNELS,
  CommercialChannelSpec,
  computeCoverCropRect,
  DEFAULT_BRAND_KIT,
  injectBrandKitIntoPrompt,
  loadBrandKit,
  saveBrandKit,
} from '../engine/brandKitEngine';
import {
  evaluatePrintPreflight,
  PRINT_PRESETS,
} from '../engine/printPreflightEngine';
import {
  buildPaletteCssVariables,
  ExtractedSwatch,
  extractPaletteFromRgba,
} from '../engine/paletteExtractor';
import {
  applyEditorialWatermarkToCanvas,
  generateQrMatrix,
  renderQrMatrixToSvg,
} from '../engine/qrAndWatermarkEngine';

interface ProductionEngineWorkbenchProps {
  onSelectMode: (mode: StudioMode) => void;
}

type WorkbenchTab = 'framing' | 'preflight' | 'brandkit' | 'qr';
type ExportFormat = 'image/webp' | 'image/jpeg' | 'image/png';

interface StudioImageSource {
  label: string;
  width: number;
  height: number;
  originalBytes: number;
  canvas: HTMLCanvasElement;
}

/**
 * Generates a deterministic, CORS-safe editorial studio sample canvas so users can test
 * framing, compression, DPI pre-flight, and palette extraction immediately on page load.
 */
function createProceduralStudioSampleCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 1500;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Warm travertine & midnight architectural backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, 1200, 1500);
  bgGrad.addColorStop(0, '#1B2845');
  bgGrad.addColorStop(0.52, '#273859');
  bgGrad.addColorStop(1, '#10182D');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1200, 1500);

  // Soft studio key-light halo
  const halo = ctx.createRadialGradient(540, 520, 40, 540, 520, 560);
  halo.addColorStop(0, 'rgba(168, 240, 214, 0.24)');
  halo.addColorStop(0.55, 'rgba(143, 234, 255, 0.08)');
  halo.addColorStop(1, 'rgba(16, 24, 45, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 1200, 1500);

  // Travertine stone plinth
  const plinthGrad = ctx.createLinearGradient(220, 1010, 980, 1340);
  plinthGrad.addColorStop(0, '#E8DFD1');
  plinthGrad.addColorStop(0.6, '#D4C7B4');
  plinthGrad.addColorStop(1, '#A99984');
  ctx.fillStyle = plinthGrad;
  ctx.beginPath();
  ctx.roundRect(210, 1020, 780, 250, 22);
  ctx.fill();

  // Contact shadow
  const shadow = ctx.createRadialGradient(600, 1025, 25, 600, 1025, 230);
  shadow.addColorStop(0, 'rgba(10, 16, 30, 0.55)');
  shadow.addColorStop(1, 'rgba(10, 16, 30, 0)');
  ctx.fillStyle = shadow;
  ctx.fillRect(350, 960, 500, 140);

  // Amber glass luxury serum bottle
  const bottleGrad = ctx.createLinearGradient(465, 440, 735, 1015);
  bottleGrad.addColorStop(0, '#C9893C');
  bottleGrad.addColorStop(0.35, '#8A4E1A');
  bottleGrad.addColorStop(0.75, '#4A250B');
  bottleGrad.addColorStop(1, '#2B1406');
  ctx.fillStyle = bottleGrad;
  ctx.beginPath();
  ctx.roundRect(465, 460, 270, 560, [48, 48, 26, 26]);
  ctx.fill();

  // Specular glass highlight
  ctx.fillStyle = 'rgba(255, 244, 226, 0.28)';
  ctx.beginPath();
  ctx.roundRect(496, 500, 28, 470, 14);
  ctx.fill();

  // Brushed gold collar & matte dropper cap
  const collarGrad = ctx.createLinearGradient(545, 390, 655, 460);
  collarGrad.addColorStop(0, '#F2C16B');
  collarGrad.addColorStop(0.5, '#C99642');
  collarGrad.addColorStop(1, '#F6D798');
  ctx.fillStyle = collarGrad;
  ctx.fillRect(545, 392, 110, 70);

  ctx.fillStyle = '#151E32';
  ctx.beginPath();
  ctx.roundRect(568, 280, 64, 118, [26, 26, 6, 6]);
  ctx.fill();

  // Crisp editorial product label
  ctx.fillStyle = '#F4F7FB';
  ctx.beginPath();
  ctx.roundRect(500, 610, 200, 275, 10);
  ctx.fill();

  ctx.fillStyle = '#10182D';
  ctx.font = '600 22px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('NUSANTARA', 600, 675);
  ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#4B5B78';
  ctx.fillText('BOTANICAL SERUM', 600, 708);
  ctx.fillStyle = '#A8F0D6';
  ctx.fillRect(560, 730, 80, 3);
  ctx.fillStyle = '#10182D';
  ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('30 ML · 1.0 FL OZ', 600, 845);

  return canvas;
}

function formatBytesKb(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function ProductionEngineWorkbench({
  onSelectMode,
}: ProductionEngineWorkbenchProps) {
  const { userProfile } = useFirebaseAuth();
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('framing');

  // Shared active studio image (starts with procedural CORS-safe studio bottle)
  const [imageSource, setImageSource] = useState<StudioImageSource | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Tab 1: Framing & Compression state
  const [selectedChannelId, setSelectedChannelId] = useState<string>(
    COMMERCIAL_CHANNELS[1].id, // 4:5 Instagram Feed default
  );
  const [showSafeZone, setShowSafeZone] = useState<boolean>(true);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('image/webp');
  const [exportQuality, setExportQuality] = useState<number>(0.88);
  const [includeWatermark, setIncludeWatermark] = useState<boolean>(false);
  const [exportedBytes, setExportedBytes] = useState<number>(0);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Tab 2: Print Pre-Flight state
  const [selectedPrintPresetId, setSelectedPrintPresetId] = useState<string>(
    PRINT_PRESETS[1].id, // A4 default
  );
  const [customPrintWidthCm, setCustomPrintWidthCm] = useState<number>(
    PRINT_PRESETS[1].widthCm,
  );
  const [customPrintHeightCm, setCustomPrintHeightCm] = useState<number>(
    PRINT_PRESETS[1].heightCm,
  );
  const [preflightSrcW, setPreflightSrcW] = useState<number>(1200);
  const [preflightSrcH, setPreflightSrcH] = useState<number>(1500);

  // Tab 3: Brand Kit & Palette state
  const [brandKit, setBrandKit] = useState<BrandKitProfile>(() => loadBrandKit());
  const [brandSaveNotice, setBrandSaveNotice] = useState<string | null>(null);
  const [extractedSwatches, setExtractedSwatches] = useState<ExtractedSwatch[]>([]);
  const [copiedCss, setCopiedCss] = useState<boolean>(false);
  const [brandSamplePrompt, setBrandSamplePrompt] = useState<string>(
    'Foto produk komersial botol serum di atas batu travertine hangat',
  );

  // Tab 4: Commercial QR Studio state
  const [qrPayload, setQrPayload] = useState<string>(
    'https://creativeimaginglabs.com/katalog',
  );
  const [qrStylePreset, setQrStylePreset] = useState<'brand' | 'midnight' | 'mono'>('brand');
  const [qrRounded, setQrRounded] = useState<boolean>(true);
  const [qrQuietZone, setQrQuietZone] = useState<number>(4);

  // Sync watermark default to authenticated user's TierLimits
  const effectiveWatermarkPolicy = useMemo(() => {
    if (!userProfile) return false;
    return getTierLimitsForUser(toEngineUser(userProfile)).applyWatermark;
  }, [userProfile]);

  useEffect(() => {
    setIncludeWatermark(effectiveWatermarkPolicy);
  }, [effectiveWatermarkPolicy]);

  // Initialize deterministic sample studio image once on mount
  const loadProceduralSample = useCallback(() => {
    const sampleCanvas = createProceduralStudioSampleCanvas();
    const fallbackBytes = 420 * 1024;
    setImageSource({
      label: 'Sampel Studio · Serum Nusantara (1200 × 1500px)',
      width: sampleCanvas.width,
      height: sampleCanvas.height,
      originalBytes: fallbackBytes,
      canvas: sampleCanvas,
    });
    setPreflightSrcW(sampleCanvas.width);
    setPreflightSrcH(sampleCanvas.height);
    setUploadError(null);
  }, []);

  useEffect(() => {
    loadProceduralSample();
  }, [loadProceduralSample]);

  const selectedChannel: CommercialChannelSpec = useMemo(
    () =>
      COMMERCIAL_CHANNELS.find((c) => c.id === selectedChannelId) ??
      COMMERCIAL_CHANNELS[0],
    [selectedChannelId],
  );

  // Extract dominant palette whenever imageSource changes
  useEffect(() => {
    if (!imageSource) return;
    const ctx = imageSource.canvas.getContext('2d');
    if (!ctx) return;
    const sampleW = Math.min(240, imageSource.width);
    const sampleH = Math.min(240, imageSource.height);
    const smallCanvas = document.createElement('canvas');
    smallCanvas.width = sampleW;
    smallCanvas.height = sampleH;
    const sCtx = smallCanvas.getContext('2d');
    if (!sCtx) return;
    sCtx.drawImage(imageSource.canvas, 0, 0, sampleW, sampleH);
    const imgData = sCtx.getImageData(0, 0, sampleW, sampleH);
    setExtractedSwatches(extractPaletteFromRgba(imgData.data, 5));
  }, [imageSource]);

  // Re-render framed & compressed export canvas whenever source/channel/format/quality/watermark changes
  const renderFramedOutputCanvas = useCallback((): HTMLCanvasElement | null => {
    if (!imageSource) return null;
    const out = document.createElement('canvas');
    out.width = selectedChannel.targetWidthPx;
    out.height = selectedChannel.targetHeightPx;
    const ctx = out.getContext('2d');
    if (!ctx) return null;

    const crop = computeCoverCropRect(
      imageSource.width,
      imageSource.height,
      out.width,
      out.height,
    );
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      imageSource.canvas,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      0,
      0,
      out.width,
      out.height,
    );

    if (includeWatermark) {
      applyEditorialWatermarkToCanvas(
        ctx,
        out.width,
        out.height,
        `${brandKit.brandName.toUpperCase()} · CIL STUDIO`,
      );
    }

    return out;
  }, [imageSource, selectedChannel, includeWatermark, brandKit.brandName]);

  useEffect(() => {
    const outCanvas = renderFramedOutputCanvas();
    if (!outCanvas) return;

    let cancelled = false;
    outCanvas.toBlob(
      (blob) => {
        if (cancelled || !blob) return;
        setExportedBytes(blob.size);
        const reader = new FileReader();
        reader.onloadend = () => {
          if (!cancelled && typeof reader.result === 'string') {
            setPreviewDataUrl(reader.result);
          }
        };
        reader.readAsDataURL(blob);
      },
      exportFormat,
      exportFormat === 'image/png' ? undefined : exportQuality,
    );

    return () => {
      cancelled = true;
    };
  }, [renderFramedOutputCanvas, exportFormat, exportQuality]);

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Mohon unggah file gambar valid (PNG, JPG, atau WebP).');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setUploadError('Ukuran gambar maksimal 20 MB untuk pemrosesan instan di browser.');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
      }
      URL.revokeObjectURL(objectUrl);
      setImageSource({
        label: `${file.name} (${img.naturalWidth} × ${img.naturalHeight}px)`,
        width: img.naturalWidth,
        height: img.naturalHeight,
        originalBytes: file.size,
        canvas,
      });
      setPreflightSrcW(img.naturalWidth);
      setPreflightSrcH(img.naturalHeight);
      setUploadError(null);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setUploadError('File gambar tidak dapat dibaca oleh browser.');
    };
    img.src = objectUrl;
    event.target.value = '';
  };

  const handleDownloadFramedAsset = () => {
    const outCanvas = renderFramedOutputCanvas();
    if (!outCanvas) return;
    const ext =
      exportFormat === 'image/webp'
        ? 'webp'
        : exportFormat === 'image/jpeg'
          ? 'jpg'
          : 'png';
    outCanvas.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `cil-${selectedChannel.id}-${selectedChannel.targetWidthPx}x${selectedChannel.targetHeightPx}.${ext}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      exportFormat,
      exportFormat === 'image/png' ? undefined : exportQuality,
    );
  };

  // Print Pre-Flight computation
  const selectedPrintPreset = useMemo(
    () =>
      PRINT_PRESETS.find((p) => p.id === selectedPrintPresetId) ?? PRINT_PRESETS[0],
    [selectedPrintPresetId],
  );
  const preflightReport = useMemo(
    () =>
      evaluatePrintPreflight({
        sourceWidthPx: preflightSrcW,
        sourceHeightPx: preflightSrcH,
        widthCm: customPrintWidthCm,
        heightCm: customPrintHeightCm,
        recommendedDpi: selectedPrintPreset.recommendedDpi,
        bleedMm: selectedPrintPreset.bleedMm,
      }),
    [
      preflightSrcW,
      preflightSrcH,
      customPrintWidthCm,
      customPrintHeightCm,
      selectedPrintPreset,
    ],
  );

  // Brand Kit directive preview
  const brandDirectivePreview = useMemo(
    () => injectBrandKitIntoPrompt(brandSamplePrompt, brandKit, selectedChannel),
    [brandSamplePrompt, brandKit, selectedChannel],
  );

  const handleSaveBrandKit = () => {
    const saved = saveBrandKit(brandKit);
    setBrandKit(saved);
    setBrandSaveNotice('Brand Kit tersimpan dan siap diinjeksi ke produksi studio.');
    window.setTimeout(() => setBrandSaveNotice(null), 3200);
  };

  const handleApplyPaletteToBrandKit = () => {
    if (extractedSwatches.length === 0) return;
    const next: BrandKitProfile = {
      ...brandKit,
      primaryHex: extractedSwatches[0]?.hex ?? brandKit.primaryHex,
      accentHex: extractedSwatches[1]?.hex ?? brandKit.accentHex,
      surfaceHex: extractedSwatches[2]?.hex ?? brandKit.surfaceHex,
    };
    const saved = saveBrandKit(next);
    setBrandKit(saved);
    setBrandSaveNotice('3 warna dominan berhasil diterapkan ke Brand Kit aktif.');
    window.setTimeout(() => setBrandSaveNotice(null), 3200);
  };

  const handleCopyPaletteCss = async () => {
    if (extractedSwatches.length === 0) return;
    const cssText = buildPaletteCssVariables(brandKit.brandName, extractedSwatches);
    try {
      await navigator.clipboard.writeText(cssText);
      setCopiedCss(true);
      window.setTimeout(() => setCopiedCss(false), 2000);
    } catch {
      // Clipboard fallback ignored safely
    }
  };

  // Commercial QR generation
  const qrColors = useMemo(() => {
    if (qrStylePreset === 'brand') {
      return { fgHex: brandKit.primaryHex, bgHex: '#F4F7FB' };
    }
    if (qrStylePreset === 'midnight') {
      return { fgHex: '#A8F0D6', bgHex: '#10182D' };
    }
    return { fgHex: '#111827', bgHex: '#FFFFFF' };
  }, [qrStylePreset, brandKit.primaryHex]);

  const qrMatrix = useMemo(() => generateQrMatrix(qrPayload), [qrPayload]);
  const qrSvgString = useMemo(
    () =>
      renderQrMatrixToSvg(qrMatrix, {
        fgHex: qrColors.fgHex,
        bgHex: qrColors.bgHex,
        quietZone: qrQuietZone,
        roundedModules: qrRounded,
      }),
    [qrMatrix, qrColors, qrQuietZone, qrRounded],
  );
  const qrSvgDataUrl = useMemo(
    () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvgString)}`,
    [qrSvgString],
  );

  const handleDownloadQrSvg = () => {
    const blob = new Blob([qrSvgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cil-qr-v${qrMatrix.version}.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadQrPng = () => {
    const canvas = document.createElement('canvas');
    const px = 1024;
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const total = qrMatrix.size + qrQuietZone * 2;
    const cell = px / total;
    ctx.fillStyle = qrColors.bgHex;
    ctx.fillRect(0, 0, px, px);
    ctx.fillStyle = qrColors.fgHex;
    for (let r = 0; r < qrMatrix.size; r++) {
      for (let c = 0; c < qrMatrix.size; c++) {
        if (!qrMatrix.modules[r][c]) continue;
        const x = (c + qrQuietZone) * cell;
        const y = (r + qrQuietZone) * cell;
        if (qrRounded) {
          ctx.beginPath();
          ctx.roundRect(x, y, cell * 0.92, cell * 0.92, cell * 0.28);
          ctx.fill();
        } else {
          ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(cell), Math.ceil(cell));
        }
      }
    }

    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cil-qr-1024px-v${qrMatrix.version}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  };

  const tabs: { id: WorkbenchTab; label: string; icon: typeof Frame }[] = [
    { id: 'framing', label: 'Framing & Kompresor', icon: Frame },
    { id: 'preflight', label: 'Print DPI Pre-Flight', icon: FileCheck2 },
    { id: 'brandkit', label: 'Brand Kit & Palet', icon: Palette },
    { id: 'qr', label: 'QR Kemasan (SVG)', icon: QrCode },
  ];

  const compressionSavingsPct =
    imageSource && exportedBytes > 0 && imageSource.originalBytes > 0
      ? Math.round((1 - exportedBytes / imageSource.originalBytes) * 100)
      : 0;

  return (
    <section
      id="production-engine"
      aria-labelledby="production-engine-heading"
      className="relative w-full py-20 sm:py-28 border-t border-[rgba(168,240,214,0.12)]"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        {/* Editorial Section Header */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#A8F0D6]">
              One-Stop Production Engine · 0 Kredit Utilitas Deterministik
            </p>
            <h2
              id="production-engine-heading"
              className="font-display-editorial mt-2.5 text-[34px] sm:text-[46px] font-medium leading-[1.08] tracking-[-0.025em] text-[#F4F7FB] text-balance"
            >
              Dari draft mentah hingga aset siap tayang &amp; naik cetak.
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-[#A8B5CF]">
              Bukan sekadar generator gambar. Siapkan rasio aman marketplace &amp; iklan,
              audit kesiapan DPI cetak 4x, kunci palet Brand Kit, hingga buat QR kemasan
              vektor langsung di browser—tanpa memotong saldo kredit.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleImageUpload}
              className="hidden"
              aria-label="Unggah foto produk ke Production Workbench"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              data-testid="workbench-upload-btn"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#A8F0D6] hover:bg-[#8FEAFF] px-5 py-2 text-xs font-semibold text-[#10182D] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Unggah Foto Produk</span>
            </button>
            <button
              type="button"
              onClick={loadProceduralSample}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[rgba(168,240,214,0.20)] px-4 py-2 text-xs font-medium text-[#A8B5CF] hover:border-[rgba(168,240,214,0.40)] hover:text-[#F4F7FB] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Sampel</span>
            </button>
          </div>
        </div>

        {/* Active Asset Strip & Segmented Tool Selector */}
        <div className="mt-10 flex flex-col gap-4 border-y border-[rgba(168,240,214,0.12)] py-4 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="Modul Production Studio Engine"
            className="flex flex-wrap items-center gap-1.5"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`workbench-tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#15203B] text-[#A8F0D6] border border-[rgba(168,240,214,0.26)]'
                      : 'text-[#A8B5CF] hover:text-[#F4F7FB] border border-transparent'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="text-xs text-[#8B9BB8] tabular-nums truncate">
            Aset aktif:{' '}
            <span className="font-medium text-[#F4F7FB]">
              {imageSource?.label ?? 'Memuat sampel...'}
            </span>
          </div>
        </div>

        {uploadError && (
          <p role="alert" className="mt-4 text-xs text-[#FF7A8A]">
            {uploadError}
          </p>
        )}

        {/* TAB 1: COMMERCIAL CHANNEL FRAMING & COMPRESSOR */}
        {activeTab === 'framing' && (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
            {/* Left: Interactive Preview Viewport with Live Safe-Zone Overlay */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between text-xs text-[#A8B5CF]">
                <span>
                  {selectedChannel.label} · {selectedChannel.channel}
                </span>
                <button
                  type="button"
                  onClick={() => setShowSafeZone((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8FEAFF] hover:text-[#A8F0D6] cursor-pointer"
                >
                  {showSafeZone ? (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{showSafeZone ? 'Sembunyikan Safe-Zone' : 'Tampilkan Safe-Zone'}</span>
                </button>
              </div>

              <div className="relative flex min-h-[380px] items-center justify-center rounded-2xl border border-[rgba(168,240,214,0.12)] bg-[#15203B]/55 p-6">
                <div
                  className="relative overflow-hidden rounded-xl shadow-[0_24px_60px_-20px_rgba(4,9,20,0.8)]"
                  style={{
                    aspectRatio: `${selectedChannel.targetWidthPx} / ${selectedChannel.targetHeightPx}`,
                    maxHeight: '420px',
                    width:
                      selectedChannel.targetWidthPx >= selectedChannel.targetHeightPx
                        ? '100%'
                        : 'auto',
                    height:
                      selectedChannel.targetWidthPx < selectedChannel.targetHeightPx
                        ? '400px'
                        : 'auto',
                  }}
                >
                  {previewDataUrl && (
                    <img
                      src={previewDataUrl}
                      alt={`Pratinjau framing ${selectedChannel.label}`}
                      className="h-full w-full object-cover"
                    />
                  )}

                  {/* Real Safe-Zone Overlay */}
                  {showSafeZone && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute border border-dashed border-[#8FEAFF]/80 bg-[#8FEAFF]/[0.04]"
                      style={{
                        top: `${selectedChannel.safeZone.topPct}%`,
                        right: `${selectedChannel.safeZone.rightPct}%`,
                        bottom: `${selectedChannel.safeZone.bottomPct}%`,
                        left: `${selectedChannel.safeZone.leftPct}%`,
                      }}
                    >
                      <span className="absolute left-2 top-2 rounded bg-[#10182D]/85 px-1.5 py-0.5 text-[10px] font-medium text-[#8FEAFF]">
                        Safe Area {selectedChannel.aspectRatio}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <p className="text-xs text-[#8B9BB8]">
                Panduan kanal: {selectedChannel.safeZone.note}.
              </p>
            </div>

            {/* Right: Controls & Export Readout */}
            <div className="lg:col-span-5 space-y-6 rounded-2xl border border-[rgba(168,240,214,0.12)] bg-[#15203B]/45 p-6">
              <div>
                <p className="text-xs font-medium text-[#A8B5CF]">
                  Pilih Kanal Komersial (Auto Cover-Crop)
                </p>
                <div className="mt-2.5 grid grid-cols-1 gap-1.5">
                  {COMMERCIAL_CHANNELS.map((ch) => {
                    const isSelected = ch.id === selectedChannel.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setSelectedChannelId(ch.id)}
                        className={`flex min-h-[42px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[rgba(168,240,214,0.38)] bg-[#10182D] text-[#F4F7FB]'
                            : 'border-[rgba(168,240,214,0.10)] text-[#A8B5CF] hover:text-[#F4F7FB]'
                        }`}
                      >
                        <span className="font-medium">{ch.label}</span>
                        <span className="tabular-nums text-[11px] text-[#8FEAFF]">
                          {ch.aspectRatio} · {ch.targetWidthPx}×{ch.targetHeightPx}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-[rgba(168,240,214,0.10)] pt-5">
                <label className="space-y-1.5 text-xs">
                  <span className="text-[#A8B5CF]">Format Ekspor</span>
                  <select
                    value={exportFormat}
                    onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
                    className="w-full rounded-lg border border-[rgba(168,240,214,0.16)] bg-[#10182D] px-3 py-2 text-xs text-[#F4F7FB]"
                  >
                    <option value="image/webp">WebP (Marketplace &amp; Web)</option>
                    <option value="image/jpeg">JPEG (Kompatibilitas Penuh)</option>
                    <option value="image/png">PNG (Lossless Master)</option>
                  </select>
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="flex justify-between text-[#A8B5CF] tabular-nums">
                    <span>Kualitas</span>
                    <span className="text-[#F2C16B]">{Math.round(exportQuality * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0.6}
                    max={0.98}
                    step={0.02}
                    disabled={exportFormat === 'image/png'}
                    value={exportQuality}
                    onChange={(e) => setExportQuality(Number(e.target.value))}
                    className="mt-2 w-full accent-[#A8F0D6] cursor-pointer disabled:opacity-40"
                  />
                </label>
              </div>

              <label className="flex items-center justify-between gap-3 text-xs text-[#A8B5CF] cursor-pointer">
                <span>Sematkan Watermark Studio (simulasi Tier FREE/Brand)</span>
                <input
                  type="checkbox"
                  checked={includeWatermark}
                  onChange={(e) => setIncludeWatermark(e.target.checked)}
                  className="h-4 w-4 accent-[#A8F0D6]"
                />
              </label>

              {/* Tabular Output Summary */}
              <div className="divide-y divide-[rgba(168,240,214,0.10)] border-y border-[rgba(168,240,214,0.10)] text-xs tabular-nums">
                <div className="flex justify-between py-2.5">
                  <span className="text-[#8B9BB8]">Resolusi Ekspor</span>
                  <span className="font-medium text-[#F4F7FB]">
                    {selectedChannel.targetWidthPx} × {selectedChannel.targetHeightPx} px
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-[#8B9BB8]">Estimasi Ukuran File</span>
                  <span className="font-medium text-[#A8F0D6]">
                    {formatBytesKb(exportedBytes)}
                    {compressionSavingsPct > 0 ? ` (−${compressionSavingsPct}%)` : ''}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-[#8B9BB8]">Biaya Kredit</span>
                  <span className="font-semibold text-[#F2C16B]">0 kredit (Deterministik)</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDownloadFramedAsset}
                data-testid="workbench-download-framed"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#A8F0D6] hover:bg-[#8FEAFF] px-5 py-2.5 text-xs font-semibold text-[#10182D] transition-colors cursor-pointer"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Unduh Aset Siap Tayang</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: PRINT PRE-FLIGHT & 4X DPI ENGINE */}
        {activeTab === 'preflight' && (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
            <div className="lg:col-span-6 space-y-5 rounded-2xl border border-[rgba(168,240,214,0.12)] bg-[#15203B]/45 p-6">
              <div>
                <p className="text-xs font-medium text-[#A8B5CF]">
                  Target Media Cetak (Percetakan / Kemasan / DTF)
                </p>
                <div className="mt-2.5 grid grid-cols-1 gap-1.5">
                  {PRINT_PRESETS.map((preset) => {
                    const isSelected = preset.id === selectedPrintPresetId;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setSelectedPrintPresetId(preset.id);
                          setCustomPrintWidthCm(preset.widthCm);
                          setCustomPrintHeightCm(preset.heightCm);
                        }}
                        className={`flex min-h-[42px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[rgba(168,240,214,0.38)] bg-[#10182D] text-[#F4F7FB]'
                            : 'border-[rgba(168,240,214,0.10)] text-[#A8B5CF] hover:text-[#F4F7FB]'
                        }`}
                      >
                        <span className="font-medium">{preset.label}</span>
                        <span className="tabular-nums text-[11px] text-[#8B9BB8]">
                          Min {preset.recommendedDpi} DPI
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-[rgba(168,240,214,0.10)] pt-4">
                <label className="space-y-1 text-xs">
                  <span className="text-[#8B9BB8]">Lebar Cetak (cm)</span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    step={0.5}
                    value={customPrintWidthCm}
                    onChange={(e) => setCustomPrintWidthCm(Math.max(1, Number(e.target.value)))}
                    className="tabular-nums w-full rounded-lg border border-[rgba(168,240,214,0.16)] bg-[#10182D] px-3 py-2 text-xs text-[#F4F7FB]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#8B9BB8]">Tinggi Cetak (cm)</span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    step={0.5}
                    value={customPrintHeightCm}
                    onChange={(e) => setCustomPrintHeightCm(Math.max(1, Number(e.target.value)))}
                    className="tabular-nums w-full rounded-lg border border-[rgba(168,240,214,0.16)] bg-[#10182D] px-3 py-2 text-xs text-[#F4F7FB]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#8B9BB8]">Lebar Sumber (px)</span>
                  <input
                    type="number"
                    min={64}
                    max={12000}
                    step={64}
                    value={preflightSrcW}
                    onChange={(e) => setPreflightSrcW(Math.max(64, Number(e.target.value)))}
                    className="tabular-nums w-full rounded-lg border border-[rgba(168,240,214,0.16)] bg-[#10182D] px-3 py-2 text-xs text-[#F4F7FB]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#8B9BB8]">Tinggi Sumber (px)</span>
                  <input
                    type="number"
                    min={64}
                    max={12000}
                    step={64}
                    value={preflightSrcH}
                    onChange={(e) => setPreflightSrcH(Math.max(64, Number(e.target.value)))}
                    className="tabular-nums w-full rounded-lg border border-[rgba(168,240,214,0.16)] bg-[#10182D] px-3 py-2 text-xs text-[#F4F7FB]"
                  />
                </label>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-5 rounded-2xl border border-[rgba(168,240,214,0.12)] bg-[#15203B]/45 p-6">
              <div>
                <p className="text-xs font-medium text-[#8B9BB8]">
                  Hasil Audit Print Pre-Flight
                </p>
                <p
                  data-testid="preflight-verdict"
                  className={`mt-2 text-sm font-semibold ${
                    preflightReport.status === 'READY_300DPI'
                      ? 'text-[#A8F0D6]'
                      : preflightReport.status === 'ACCEPTABLE_LARGE_FORMAT'
                        ? 'text-[#F2C16B]'
                        : 'text-[#FF7A8A]'
                  }`}
                >
                  {preflightReport.verdictLabel}
                </p>
              </div>

              <div className="divide-y divide-[rgba(168,240,214,0.10)] border-y border-[rgba(168,240,214,0.10)] text-xs tabular-nums">
                <div className="flex justify-between py-3">
                  <span className="text-[#8B9BB8]">DPI Efektif Saat Ini</span>
                  <span className="font-semibold text-[#F4F7FB]">
                    {preflightReport.effectiveDpi} DPI (target {preflightReport.recommendedDpi} DPI)
                  </span>
                </div>
                <div className="flex justify-between py-3">
                  <span className="text-[#8B9BB8]">Resolusi Setelah 4x Clarity Upscaler</span>
                  <span className="font-semibold text-[#A8F0D6]">
                    {preflightReport.upscaledWidthPx} × {preflightReport.upscaledHeightPx} px
                  </span>
                </div>
                <div className="flex justify-between py-3">
                  <span className="text-[#8B9BB8]">DPI Pasca 4x Upscale</span>
                  <span className="font-semibold text-[#8FEAFF]">
                    {preflightReport.postUpscaleDpi} DPI
                  </span>
                </div>
                <div className="flex justify-between py-3">
                  <span className="text-[#8B9BB8]">Margin Bleed Cetak ({preflightReport.bleedMm} mm)</span>
                  <span className="font-medium text-[#F4F7FB]">
                    +{preflightReport.bleedPxAtRecommendedDpi} px per sisi
                  </span>
                </div>
                <div className="flex justify-between py-3">
                  <span className="text-[#8B9BB8]">Estimasi Biaya 4x Upscaler (4K)</span>
                  <span className="font-semibold text-[#F2C16B]">
                    {preflightReport.estimatedUpscaleCredits} kredit
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectMode('upscale')}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#A8F0D6] hover:bg-[#8FEAFF] px-5 py-2.5 text-xs font-semibold text-[#10182D] transition-colors cursor-pointer"
              >
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
                <span>Lanjutkan ke 4x Precision Upscaler</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: BRAND KIT & PALETTE EXTRACTOR */}
        {activeTab === 'brandkit' && (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
            {/* Left: Extracted Dominant Swatches & WCAG Contrast */}
            <div className="lg:col-span-5 space-y-4 rounded-2xl border border-[rgba(168,240,214,0.12)] bg-[#15203B]/45 p-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#F4F7FB]">
                  Ekstraktor Palet &amp; Kontras WCAG
                </h3>
                <button
                  type="button"
                  onClick={() => void handleCopyPaletteCss()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#8FEAFF] hover:text-[#A8F0D6] cursor-pointer"
                >
                  {copiedCss ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedCss ? 'CSS Disalin' : 'Salin CSS'}</span>
                </button>
              </div>

              <div className="divide-y divide-[rgba(168,240,214,0.10)] border-y border-[rgba(168,240,214,0.10)]">
                {extractedSwatches.map((swatch) => (
                  <div
                    key={swatch.hex}
                    className="flex items-center justify-between gap-3 py-3 text-xs tabular-nums"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="h-8 w-8 shrink-0 rounded-lg border border-white/15"
                        style={{ backgroundColor: swatch.hex }}
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-semibold text-[#F4F7FB]">{swatch.hex}</p>
                        <p className="text-[11px] text-[#8B9BB8]">
                          Dominasi {swatch.sharePct}%
                        </p>
                      </div>
                    </div>
                    <div className="text-right text-[11px]">
                      <p className="text-[#A8B5CF]">
                        Teks Gelap: {swatch.contrastOnDark}:1 ({swatch.wcagOnDark})
                      </p>
                      <p className="text-[#8B9BB8]">
                        Teks Terang: {swatch.contrastOnLight}:1 ({swatch.wcagOnLight})
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleApplyPaletteToBrandKit}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full border border-[rgba(168,240,214,0.28)] px-4 py-2 text-xs font-medium text-[#A8F0D6] hover:bg-[#A8F0D6] hover:text-[#10182D] transition-colors cursor-pointer"
              >
                <Palette className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Terapkan 3 Warna Utama ke Brand Kit</span>
              </button>
            </div>

            {/* Right: Persistent Brand Kit Editor & Live Prompt Injection Preview */}
            <div className="lg:col-span-7 space-y-5 rounded-2xl border border-[rgba(168,240,214,0.12)] bg-[#15203B]/45 p-6">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-[#F4F7FB]">
                  Brand Kit Persisten (Siap Injeksi Paket 2)
                </h3>
                {brandSaveNotice && (
                  <span className="text-xs text-[#A8F0D6]">{brandSaveNotice}</span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs">
                  <span className="text-[#8B9BB8]">Nama Brand</span>
                  <input
                    type="text"
                    value={brandKit.brandName}
                    onChange={(e) =>
                      setBrandKit((prev) => ({ ...prev, brandName: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[rgba(168,240,214,0.16)] bg-[#10182D] px-3 py-2 text-xs text-[#F4F7FB]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#8B9BB8]">Kategori Industri</span>
                  <input
                    type="text"
                    value={brandKit.industry}
                    onChange={(e) =>
                      setBrandKit((prev) => ({ ...prev, industry: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[rgba(168,240,214,0.16)] bg-[#10182D] px-3 py-2 text-xs text-[#F4F7FB]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {(
                  [
                    { key: 'primaryHex', label: 'Primary HEX' },
                    { key: 'accentHex', label: 'Accent HEX' },
                    { key: 'surfaceHex', label: 'Surface HEX' },
                  ] as const
                ).map((field) => (
                  <label key={field.key} className="space-y-1 text-xs">
                    <span className="text-[#8B9BB8]">{field.label}</span>
                    <div className="flex items-center gap-2 rounded-lg border border-[rgba(168,240,214,0.16)] bg-[#10182D] px-2.5 py-1.5">
                      <span
                        className="h-4 w-4 shrink-0 rounded border border-white/20"
                        style={{ backgroundColor: brandKit[field.key] }}
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={brandKit[field.key]}
                        onChange={(e) =>
                          setBrandKit((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                        className="tabular-nums w-full bg-transparent text-xs text-[#F4F7FB] focus:outline-none"
                      />
                    </div>
                  </label>
                ))}
              </div>

              <label className="block space-y-1 text-xs">
                <span className="text-[#8B9BB8]">Signature Pencahayaan &amp; Kamera</span>
                <input
                  type="text"
                  value={brandKit.lightingSignature}
                  onChange={(e) =>
                    setBrandKit((prev) => ({
                      ...prev,
                      lightingSignature: e.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-[rgba(168,240,214,0.16)] bg-[#10182D] px-3 py-2 text-xs text-[#F4F7FB]"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="text-[#8B9BB8]">Uji Prompt Dasar</span>
                <input
                  type="text"
                  value={brandSamplePrompt}
                  onChange={(e) => setBrandSamplePrompt(e.target.value)}
                  className="w-full rounded-lg border border-[rgba(168,240,214,0.16)] bg-[#10182D] px-3 py-2 text-xs text-[#F4F7FB]"
                />
              </label>

              <div className="rounded-xl bg-[#0C1324]/85 p-3.5 text-xs leading-relaxed space-y-1.5">
                <p className="font-medium text-[#A8F0D6]">
                  Hasil Injeksi Brand-Locked Directive ({brandDirectivePreview.channelAspectRatio}):
                </p>
                <p className="text-[#A8B5CF]">{brandDirectivePreview.positiveDirective}</p>
                <p className="text-[11px] text-[#6F7F9E]">
                  Negative Guardrail: {brandDirectivePreview.negativeDirective}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleSaveBrandKit}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-full bg-[#A8F0D6] hover:bg-[#8FEAFF] px-5 py-2 text-xs font-semibold text-[#10182D] transition-colors cursor-pointer"
                >
                  Simpan Brand Kit
                </button>
                <button
                  type="button"
                  onClick={() => setBrandKit({ ...DEFAULT_BRAND_KIT })}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-full border border-[rgba(168,240,214,0.20)] px-4 py-2 text-xs font-medium text-[#A8B5CF] hover:text-[#F4F7FB] transition-colors cursor-pointer"
                >
                  Reset Default
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: COMMERCIAL QR & PACKAGING STUDIO */}
        {activeTab === 'qr' && (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
            <div className="lg:col-span-5 flex flex-col items-center justify-center rounded-2xl border border-[rgba(168,240,214,0.12)] bg-[#15203B]/50 p-8">
              <div className="w-full max-w-[260px] overflow-hidden rounded-2xl border border-[rgba(168,240,214,0.18)] shadow-[0_24px_60px_-20px_rgba(4,9,20,0.85)]">
                <img
                  src={qrSvgDataUrl}
                  alt={`QR Code untuk ${qrPayload}`}
                  data-testid="workbench-qr-preview"
                  className="h-auto w-full block"
                />
              </div>
              <p className="mt-4 text-xs text-[#8B9BB8] tabular-nums">
                ISO/IEC 18004 · Versi {qrMatrix.version} ({qrMatrix.size}×{qrMatrix.size}) · ECC-M ·{' '}
                {qrMatrix.encodedLengthBytes} bytes
              </p>
            </div>

            <div className="lg:col-span-7 space-y-5 rounded-2xl border border-[rgba(168,240,214,0.12)] bg-[#15203B]/45 p-6">
              <label className="block space-y-1.5 text-xs">
                <span className="text-[#A8B5CF]">
                  URL Toko / WhatsApp / Menu Kemasan (maks. 106 karakter)
                </span>
                <input
                  type="text"
                  maxLength={106}
                  value={qrPayload}
                  onChange={(e) => setQrPayload(e.target.value)}
                  placeholder="https://shopee.co.id/toko-anda"
                  className="w-full rounded-xl border border-[rgba(168,240,214,0.16)] bg-[#10182D] px-3.5 py-2.5 text-xs text-[#F4F7FB] focus:outline-none focus:border-[#A8F0D6]"
                />
              </label>

              <div className="flex flex-wrap gap-2">
                {[
                  { label: 'WhatsApp Order', url: 'https://wa.me/6281234567890?text=Halo' },
                  { label: 'Toko Shopee', url: 'https://shopee.co.id/nusantarabotanica' },
                  { label: 'Katalog Web', url: 'https://creativeimaginglabs.com/katalog' },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setQrPayload(preset.url)}
                    className="rounded-lg border border-[rgba(168,240,214,0.14)] bg-[#10182D]/70 px-3 py-1.5 text-xs text-[#A8B5CF] hover:border-[rgba(168,240,214,0.34)] hover:text-[#F4F7FB] transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 border-t border-[rgba(168,240,214,0.10)] pt-4">
                <label className="space-y-1 text-xs">
                  <span className="text-[#8B9BB8]">Skema Warna</span>
                  <select
                    value={qrStylePreset}
                    onChange={(e) =>
                      setQrStylePreset(e.target.value as 'brand' | 'midnight' | 'mono')
                    }
                    className="w-full rounded-lg border border-[rgba(168,240,214,0.16)] bg-[#10182D] px-3 py-2 text-xs text-[#F4F7FB]"
                  >
                    <option value="brand">Brand Kit ({brandKit.primaryHex})</option>
                    <option value="midnight">Midnight &amp; Mint</option>
                    <option value="mono">Monokrom Cetak</option>
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[#8B9BB8]">Quiet Zone</span>
                  <select
                    value={qrQuietZone}
                    onChange={(e) => setQrQuietZone(Number(e.target.value))}
                    className="tabular-nums w-full rounded-lg border border-[rgba(168,240,214,0.16)] bg-[#10182D] px-3 py-2 text-xs text-[#F4F7FB]"
                  >
                    <option value={2}>2 modul (Ringkas)</option>
                    <option value={4}>4 modul (Standar ISO)</option>
                    <option value={6}>6 modul (Kemasan)</option>
                  </select>
                </label>

                <label className="flex items-center gap-2 pt-5 text-xs text-[#A8B5CF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={qrRounded}
                    onChange={(e) => setQrRounded(e.target.checked)}
                    className="h-4 w-4 accent-[#A8F0D6]"
                  />
                  <span>Modul Rounded</span>
                </label>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row pt-2">
                <button
                  type="button"
                  onClick={handleDownloadQrSvg}
                  data-testid="workbench-download-qr-svg"
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-[#A8F0D6] hover:bg-[#8FEAFF] px-5 py-2.5 text-xs font-semibold text-[#10182D] transition-colors cursor-pointer"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Unduh Vektor SVG (Siap Cetak)</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadQrPng}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[rgba(168,240,214,0.24)] px-5 py-2.5 text-xs font-medium text-[#F4F7FB] hover:border-[#8FEAFF] hover:text-[#8FEAFF] transition-colors cursor-pointer"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Unduh PNG 1024px</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
