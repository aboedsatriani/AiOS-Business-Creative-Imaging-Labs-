import { useState } from 'react';
import { Film, Pause, Play, Sparkles } from 'lucide-react';
import {
  STUDIO_MEDIA_ASSETS,
  StudioMediaAsset,
  VisualMotionMode,
} from '../data/mediaAssets';

interface SmartVisualMediaProps {
  assetId: string;
  motionMode?: VisualMotionMode;
  aspectClassName?: string;
  className?: string;
  imageClassName?: string;
  showPlayControls?: boolean;
  motionBadgeLabel?: string;
  isSynthesizing?: boolean;
  priority?: boolean;
  disableInteractiveHover?: boolean;
  customAlt?: string;
}

/**
 * Reusable media surface for Creative Imaging Labs™:
 * - Smooth fade-in skeleton shimmer while loading
 * - Guaranteed CSS/Canvas-inspired animated visual fallback if an image fails
 * - Built-in motion modes:
 *   * `static-zoom`: hover parallax/zoom + subtle specular light reflection
 *   * `ken-burns-video`: continuous slow cinematic pan/zoom + 5.0s timeline bar + live MOTION indicator
 *   * `scan-reveal`: luminous cyan scanline sweep
 */
export function SmartVisualMedia({
  assetId,
  motionMode = 'static-zoom',
  aspectClassName = 'aspect-[16/10]',
  className = '',
  imageClassName = '',
  showPlayControls = false,
  motionBadgeLabel = '5s · LIVE MOTION',
  isSynthesizing = false,
  priority = true,
  disableInteractiveHover = false,
  customAlt,
}: SmartVisualMediaProps) {
  const asset: StudioMediaAsset =
    STUDIO_MEDIA_ASSETS[assetId] ??
    STUDIO_MEDIA_ASSETS['skincare-amber-macro'];

  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [hasError, setHasError] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);

  const isVideoMotion = motionMode === 'ken-burns-video';
  const isScanReveal = motionMode === 'scan-reveal';

  return (
    <div
      className={`group/media relative w-full overflow-hidden bg-[#0E162A] ${aspectClassName} ${className}`}
    >
      {/* Loading Skeleton Shimmer */}
      {!isLoaded && !hasError && (
        <div
          aria-hidden="true"
          className="cil-skeleton-shimmer absolute inset-0 z-10"
        />
      )}

      {/* Primary Editorial Photograph or Automatic Resilient Studio Visual Fallback */}
      {!hasError ? (
        <img
          src={asset.url}
          alt={customAlt ?? asset.alt}
          loading={priority ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          onLoad={() => setIsLoaded(true)}
          onError={() => setHasError(true)}
          className={`h-full w-full object-cover select-none transition-all duration-700 ease-out ${
            isLoaded ? 'opacity-100' : 'opacity-0'
          } ${
            isVideoMotion
              ? `cil-ken-burns-active ${!isPlaying ? 'cil-ken-burns-paused' : ''}`
              : disableInteractiveHover
                ? ''
                : 'group-hover/media:scale-[1.045]'
          } ${imageClassName}`}
        />
      ) : (
        <div
          aria-label={customAlt ?? asset.alt}
          role="img"
          style={{ background: asset.fallbackGradient }}
          className="relative flex h-full w-full flex-col justify-between p-4 sm:p-5"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-35"
            style={{
              backgroundImage:
                'radial-gradient(circle at 75% 25%, rgba(143,234,255,0.22), transparent 55%)',
            }}
          />
          <div className="relative flex items-center justify-between text-[11px] text-[#A8B5CF]">
            <span>{asset.categoryLabel}</span>
            <span className="tabular-nums text-[#F2C16B]">{asset.aspectHint}</span>
          </div>
          <div className="relative">
            <Sparkles className="mb-1.5 h-4 w-4 text-[#A8F0D6]" aria-hidden="true" />
            <p className="font-display-editorial text-lg font-semibold text-[#F4F7FB]">
              {asset.title}
            </p>
            <div className="mt-2 flex items-center gap-1.5">
              {asset.paletteSwatches.map((hex) => (
                <span
                  key={hex}
                  className="h-2.5 w-5 rounded-full border border-white/15"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Subtle Specular Sheen on Hover for Static Images */}
      {motionMode === 'static-zoom' && !disableInteractiveHover && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/12 to-transparent opacity-0 transition-all duration-700 group-hover/media:translate-x-full group-hover/media:opacity-100"
        />
      )}

      {/* Measured Bottom Scrim for Legible Overlays */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#091022]/85 via-[#091022]/25 to-transparent"
      />

      {/* Luminous Cyan Scanline Sweep (during synthesis or scan-reveal mode) */}
      {(isSynthesizing || isScanReveal) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
        >
          <div
            className={`cil-scanline-beam h-[10%] w-full bg-gradient-to-b from-transparent via-[#8FEAFF]/45 to-transparent shadow-[0_0_24px_rgba(143,234,255,0.6)] ${
              isSynthesizing ? 'opacity-100' : 'opacity-55'
            }`}
          />
        </div>
      )}

      {/* Live Ken Burns Video Telemetry & 5.0s Timeline Bar */}
      {isVideoMotion && (
        <>
          <div className="pointer-events-none absolute top-3 left-3 z-20 flex items-center gap-1.5 rounded-lg border border-[rgba(143,234,255,0.28)] bg-[#10182D]/82 px-2.5 py-1 text-[10.5px] font-medium tracking-[0.04em] text-[#8FEAFF] backdrop-blur-md">
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full bg-[#8FEAFF] ${
                isPlaying ? 'animate-pulse' : 'opacity-40'
              }`}
            />
            <Film className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">{motionBadgeLabel}</span>
          </div>

          {showPlayControls && (
            <button
              type="button"
              onClick={() => setIsPlaying((prev) => !prev)}
              aria-label={isPlaying ? 'Jeda pratinjau gerak' : 'Putar pratinjau gerak'}
              className="absolute top-3 right-3 z-30 flex h-8 w-8 items-center justify-center rounded-full border border-[rgba(168,240,214,0.28)] bg-[#10182D]/85 text-[#F4F7FB] backdrop-blur-md transition-colors hover:border-[#A8F0D6] hover:text-[#A8F0D6] cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5 translate-x-[0.5px]" aria-hidden="true" />
              )}
            </button>
          )}

          {/* Animated 5.0s Timeline Bar */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[3px] bg-[#10182D]/70"
          >
            <div
              className={`cil-timeline-bar-active h-full w-full bg-gradient-to-r from-[#A8F0D6] via-[#8FEAFF] to-[#F2C16B] ${
                !isPlaying ? 'cil-timeline-bar-paused' : ''
              }`}
            />
          </div>
        </>
      )}
    </div>
  );
}
