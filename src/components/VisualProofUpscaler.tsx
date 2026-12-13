import React, { useCallback, useRef, useState } from 'react';
import { ArrowRight, MoveHorizontal, Search } from 'lucide-react';
import { STUDIO_MEDIA_ASSETS } from '../data/mediaAssets';
import { CLOSED_CREATIVE_LOOP_STEPS } from '../data/phase2Registry';
import { StudioMode } from '../data/studioRegistry';
import { clampSliderPercent } from '../utils/phase2Helpers';
import { SmartVisualMedia } from './SmartVisualMedia';

interface VisualProofUpscalerProps {
  onSelectMode: (mode: StudioMode) => void;
}

const MACRO_SPECIMEN = STUDIO_MEDIA_ASSETS['culinary-artisan-bread'];

export function VisualProofUpscaler({ onSelectMode }: VisualProofUpscalerProps) {
  const [sliderPercent, setSliderPercent] = useState<number>(50);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isLoupeEnabled, setIsLoupeEnabled] = useState<boolean>(false);
  const [loupeCoords, setLoupeCoords] = useState<{ x: number; y: number } | null>({
    x: 62,
    y: 48,
  });
  const [photoLoaded, setPhotoLoaded] = useState<boolean>(false);
  const [photoError, setPhotoError] = useState<boolean>(false);

  const frameRef = useRef<HTMLDivElement>(null);

  const updateFromClientX = useCallback((clientX: number) => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) {
      return;
    }
    const rawPercent = ((clientX - rect.left) / rect.width) * 100;
    setSliderPercent(clampSliderPercent(rawPercent));
  }, []);

  const updateLoupeCoords = useCallback((clientX: number, clientY: number) => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const x = Math.max(8, Math.min(92, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(10, Math.min(90, ((clientY - rect.top) / rect.height) * 100));
    setLoupeCoords({ x, y });
  }, []);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsDragging(true);
    updateFromClientX(event.clientX);
    if (isLoupeEnabled) {
      updateLoupeCoords(event.clientX, event.clientY);
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (isLoupeEnabled) {
      updateLoupeCoords(event.clientX, event.clientY);
    }
    if (!isDragging) {
      return;
    }
    updateFromClientX(event.clientX);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setIsDragging(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 10 : 5;
    switch (event.key) {
      case 'ArrowLeft':
        event.preventDefault();
        setSliderPercent((prev) => clampSliderPercent(prev - step));
        break;
      case 'ArrowRight':
        event.preventDefault();
        setSliderPercent((prev) => clampSliderPercent(prev + step));
        break;
      case 'Home':
        event.preventDefault();
        setSliderPercent(0);
        break;
      case 'End':
        event.preventDefault();
        setSliderPercent(100);
        break;
    }
  };

  const loupeReadsSharpSide = (loupeCoords?.x ?? 62) >= sliderPercent;

  return (
    <section
      id="visual-proof"
      aria-labelledby="visual-proof-heading"
      className="relative mx-auto w-full max-w-[1160px] scroll-mt-24 border-t border-[rgba(168,240,214,0.12)] px-5 py-20 sm:px-8 sm:py-28"
    >
      {/* Editorial Section Intro */}
      <div className="mx-auto max-w-[760px] text-center">
        <p className="text-xs font-medium tracking-[0.06em] text-[#A8F0D6]">
          Bukti Visual · Rekonstruksi Presisi 4x
        </p>
        <h2
          id="visual-proof-heading"
          className="font-display-editorial mt-3 text-[2rem] font-medium leading-[1.1] text-[#F4F7FB] sm:text-[3rem] [text-wrap:balance]"
        >
          Dari Draf 1x ke Kejernihan{' '}
          <span className="italic text-[#A8F0D6]">Siap Cetak 4K.</span>
        </h2>
        <p className="mx-auto mt-4 max-w-[600px] text-[15px] leading-[1.68] text-[#A8B5CF] sm:text-base">
          Geser pembanding atau aktifkan kaca pembesar 2,5x untuk melihat bagaimana
          pipeline optikal CIL memulihkan mikro-tekstur organik tanpa artefak plastik.
        </p>
      </div>

      {/* Interactive Before / After 4x Upscaler Photographic Stage */}
      <div className="mx-auto mt-10 max-w-[980px] sm:mt-12">
        <div
          ref={frameRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          data-testid="upscaler-comparison-stage"
          className={`relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-[rgba(168,240,214,0.16)] bg-[#0E162A] shadow-[0_28px_84px_-32px_rgba(4,9,22,0.85)] touch-none select-none ${
            isLoupeEnabled ? 'cursor-crosshair' : 'cursor-ew-resize'
          }`}
        >
          {!photoLoaded && !photoError && (
            <div
              aria-hidden="true"
              className="cil-skeleton-shimmer absolute inset-0 z-0"
            />
          )}

          {/* Base Right Layer: 4x CIL Precision (Crystal-Clear High-Contrast Macro Photo) */}
          <div className="absolute inset-0">
            {!photoError ? (
              <img
                src={MACRO_SPECIMEN.url}
                alt="Spesimen makro 4x CIL Precision beresolusi 4096 kali 2304 piksel"
                referrerPolicy="no-referrer"
                onLoad={() => setPhotoLoaded(true)}
                onError={() => setPhotoError(true)}
                className={`h-full w-full object-cover contrast-[1.07] saturate-[1.06] transition-opacity duration-500 ${
                  photoLoaded ? 'opacity-100' : 'opacity-0'
                }`}
              />
            ) : (
              <div
                style={{ background: MACRO_SPECIMEN.fallbackGradient }}
                className="flex h-full w-full items-center justify-center p-8 text-center"
              >
                <p className="font-display-editorial text-2xl text-[#F4F7FB]">
                  4x CIL Precision · 4096 × 2304px
                </p>
              </div>
            )}
          </div>

          {/* Clipped Left Layer: 1x Raw Draft (Low-Res Softness + Desaturation + Pixel Grid) */}
          <div
            className="absolute inset-0 will-change-[clip-path]"
            style={{
              clipPath: `inset(0 ${100 - sliderPercent}% 0 0)`,
            }}
          >
            {!photoError ? (
              <img
                src={MACRO_SPECIMEN.url}
                alt="Spesimen makro 1x Raw Draft beresolusi 1024 kali 576 piksel"
                referrerPolicy="no-referrer"
                className="h-full w-full scale-[1.02] object-cover blur-[3px] saturate-[0.76] contrast-[0.9] brightness-[0.94]"
              />
            ) : (
              <div
                style={{ background: MACRO_SPECIMEN.fallbackGradient }}
                className="h-full w-full blur-[3px] saturate-[0.76]"
              />
            )}
            {/* Subtle Pixel-Grid Overlay on 1x Raw Draft Side */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-25"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(11,17,32,0.55) 1px, transparent 1px), linear-gradient(to bottom, rgba(11,17,32,0.55) 1px, transparent 1px)',
                backgroundSize: '8px 8px',
              }}
            />
          </div>

          {/* Interactive 2.5x Magnifier Loupe Lens */}
          {isLoupeEnabled && loupeCoords && !photoError && (
            <div
              data-testid="upscaler-magnifier-loupe"
              aria-hidden="true"
              style={{
                left: `${loupeCoords.x}%`,
                top: `${loupeCoords.y}%`,
              }}
              className="pointer-events-none absolute z-30 h-32 w-32 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full border-2 border-[#8FEAFF] bg-[#0E162A] shadow-[0_16px_44px_rgba(4,9,22,0.9),0_0_24px_rgba(143,234,255,0.35)] sm:h-40 sm:w-40"
            >
              <div
                className={`h-full w-full bg-cover bg-no-repeat ${
                  loupeReadsSharpSide
                    ? 'contrast-[1.08] saturate-[1.08]'
                    : 'blur-[3.5px] saturate-[0.76]'
                }`}
                style={{
                  backgroundImage: `url(${MACRO_SPECIMEN.url})`,
                  backgroundSize: '250% 250%',
                  backgroundPosition: `${loupeCoords.x}% ${loupeCoords.y}%`,
                }}
              />
              <span className="tabular-nums absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-[#10182D]/90 px-2 py-0.5 text-[10px] font-semibold text-[#8FEAFF] whitespace-nowrap border border-[rgba(143,234,255,0.32)]">
                2,5x · {loupeReadsSharpSide ? '4x Tajam' : '1x Draf'}
              </span>
            </div>
          )}

          {/* Measured Top Corner Readouts */}
          <div className="pointer-events-none absolute top-3.5 left-3.5 z-10 sm:top-5 sm:left-5">
            <span className="tabular-nums inline-block rounded-lg bg-[#10182D]/85 px-3 py-1.5 text-[11px] sm:text-xs font-medium text-[#A8B5CF] backdrop-blur-md border border-[rgba(168,240,214,0.14)]">
              1x Raw Draft · 1024 × 576px
            </span>
          </div>

          <div className="pointer-events-none absolute top-3.5 right-3.5 z-10 sm:top-5 sm:right-5">
            <span className="tabular-nums inline-block rounded-lg bg-[#10182D]/85 px-3 py-1.5 text-[11px] sm:text-xs font-medium text-[#A8F0D6] backdrop-blur-md border border-[rgba(168,240,214,0.28)]">
              4x CIL Precision · 4096 × 2304px
            </span>
          </div>

          {/* Bottom Live Percentage Readout */}
          <div className="pointer-events-none absolute right-3.5 bottom-3.5 z-10 sm:right-5 sm:bottom-5">
            <span
              data-testid="upscaler-percent-readout"
              className="tabular-nums inline-block rounded-lg bg-[#10182D]/85 px-3 py-1.5 text-[11px] sm:text-xs font-medium text-[#F4F7FB] backdrop-blur-md border border-[rgba(168,240,214,0.14)]"
            >
              Perbandingan: {sliderPercent}%
            </span>
          </div>

          {/* Vertical Hairline Divider + Subtle Cyan Scan Shimmer + Slider Handle */}
          <div
            role="slider"
            tabIndex={0}
            aria-label="Geser pembanding 1x Raw Draft dan 4x CIL Precision"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={sliderPercent}
            aria-valuetext={`${sliderPercent}% tampilan 1x Raw Draft`}
            onKeyDown={handleKeyDown}
            style={{ left: `${sliderPercent}%` }}
            className="absolute inset-y-0 z-20 -translate-x-1/2 flex items-center justify-center w-11 focus-visible:outline-none group"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-[2px] bg-gradient-to-b from-[#A8F0D6] via-[#8FEAFF] to-[#A8F0D6] shadow-[0_0_20px_rgba(143,234,255,0.85)]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-[#8FEAFF]/18 to-transparent animate-pulse"
            />
            <span
              aria-hidden="true"
              className="relative flex h-11 w-11 items-center justify-center rounded-full bg-[#10182D]/92 text-[#A8F0D6] border border-[#8FEAFF]/75 shadow-[0_8px_28px_rgba(4,9,22,0.8)] transition-transform duration-150 group-hover:scale-105 group-focus-visible:ring-2 group-focus-visible:ring-[#8FEAFF] group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-[#10182D]"
            >
              <MoveHorizontal className="h-4 w-4" />
            </span>
          </div>
        </div>

        {/* Interactive Controls Row: Presets + 2.5x Magnifier Loupe Toggle */}
        <div className="mt-4 flex flex-col items-center justify-between gap-3 text-xs text-[#8B9BB8] sm:flex-row">
          <p>
            Geser pegangan dengan mouse, sentuhan, atau tombol panah kiri/kanan (← / →).
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              aria-pressed={isLoupeEnabled}
              data-testid="toggle-magnifier-loupe"
              onClick={() => setIsLoupeEnabled((prev) => !prev)}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                isLoupeEnabled
                  ? 'border-[#8FEAFF] bg-[#8FEAFF]/15 text-[#8FEAFF]'
                  : 'border-[rgba(168,240,214,0.18)] bg-[#15203B]/65 text-[#F4F7FB] hover:border-[#8FEAFF]/60'
              }`}
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isLoupeEnabled ? 'Loupe 2,5x Aktif' : 'Loupe 2,5x'}</span>
            </button>

            {[
              { value: 25, label: '25% · Fokus 4x' },
              { value: 50, label: '50% · Seimbang' },
              { value: 75, label: '75% · Fokus 1x' },
            ].map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => setSliderPercent(preset.value)}
                className={`tabular-nums min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                  sliderPercent === preset.value
                    ? 'border-[rgba(168,240,214,0.34)] bg-[#15203B] text-[#A8F0D6]'
                    : 'border-[rgba(168,240,214,0.10)] text-[#A8B5CF] hover:text-[#F4F7FB]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Borderless Hairline 3-Step Closed Creative Loop Strip WITH Visual Mini Thumbnails */}
        <div className="mt-14 border-t border-[rgba(168,240,214,0.12)] pt-10 sm:mt-16">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-0 md:divide-x md:divide-[rgba(168,240,214,0.12)]">
            {CLOSED_CREATIVE_LOOP_STEPS.map((step, index) => (
              <div
                key={step.number}
                className={`flex flex-col justify-between ${
                  index === 0
                    ? 'md:pr-8'
                    : index === 1
                      ? 'md:px-8'
                      : 'md:pl-8'
                }`}
              >
                <div>
                  {/* Visual Thumbnail Preview per Closed-Loop Step */}
                  <div className="mb-4 overflow-hidden rounded-xl border border-[rgba(168,240,214,0.12)] bg-[#15203B]/40">
                    {step.targetMode === 'compare' && (
                      <div className="grid aspect-[16/9] grid-cols-2 grid-rows-2 gap-0.5 bg-[#10182D]">
                        {[
                          'skincare-amber-macro',
                          'skincare-minimal-stone',
                          'packaging-editorial-ceramic',
                          'product-fragrance-glass',
                        ].map((aid) => (
                          <SmartVisualMedia
                            key={aid}
                            assetId={aid}
                            motionMode="static-zoom"
                            aspectClassName="h-full w-full"
                            disableInteractiveHover
                          />
                        ))}
                      </div>
                    )}

                    {step.targetMode === 'upscale' && (
                      <div className="relative aspect-[16/9] overflow-hidden">
                        <img
                          src={MACRO_SPECIMEN.url}
                          alt="Crop detail tajam 4x"
                          referrerPolicy="no-referrer"
                          className="h-full w-full scale-110 object-cover contrast-[1.08]"
                        />
                        <div
                          aria-hidden="true"
                          className="cil-autosweep-clip absolute inset-0"
                        >
                          <img
                            src={MACRO_SPECIMEN.url}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="h-full w-full scale-110 object-cover blur-[2.5px] saturate-[0.78]"
                          />
                        </div>
                        <div
                          aria-hidden="true"
                          className="cil-autosweep-line pointer-events-none absolute inset-y-0 w-px bg-[#8FEAFF] shadow-[0_0_12px_rgba(143,234,255,0.8)]"
                        />
                        <span className="tabular-nums absolute bottom-2 left-2.5 rounded bg-[#10182D]/82 px-2 py-0.5 text-[10px] font-medium text-[#A8F0D6]">
                          4096 × 2304px Crop
                        </span>
                      </div>
                    )}

                    {step.targetMode === 'video' && (
                      <SmartVisualMedia
                        assetId="coffee-pour-cinema"
                        motionMode="ken-burns-video"
                        aspectClassName="aspect-[16/9]"
                        motionBadgeLabel="Asset-ID Motion · 5s"
                      />
                    )}
                  </div>

                  <div className="flex items-baseline gap-2.5">
                    <span className="tabular-nums text-xs font-semibold tracking-[0.08em] text-[#F2C16B]">
                      {step.number}
                    </span>
                    <h3 className="font-display-editorial text-[24px] font-semibold text-[#F4F7FB]">
                      {step.title}
                    </h3>
                  </div>
                  <p className="mt-2.5 text-sm leading-[1.68] text-[#A8B5CF]">
                    {step.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectMode(step.targetMode)}
                  className="mt-5 inline-flex w-fit items-center gap-1.5 text-xs font-medium text-[#A8F0D6] hover:text-[#8FEAFF] transition-colors cursor-pointer"
                >
                  <span>Uji tahap ini di konsol</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
