'use client';

import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  AudioWaveform,
  Calculator,
  CalendarDays,
  Camera,
  Clapperboard,
  Download,
  Eye,
  Image as ImageIcon,
  Layers,
  Megaphone,
  Play,
  Sparkles,
  TrendingUp,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  MASTER_FORMULAS,
  STUDIO_GENERATED_IMAGES,
} from '../../data/masterFormulaRegistry';
import { useAsyncMission } from '../../providers/AsyncMissionProvider';
import { useWorkspaceData } from '../../providers/WorkspaceDataProvider';
import type {
  MasterFormulaContract,
  StudioAssetFormat,
  StudioCampaignAsset,
} from '../../types/formula-ui.types';
import { LiveStatusBeacon, SemanticIconTile } from '../ui/commercial';
import { AmbientAuroraBackdrop } from '../visuals/AmbientAuroraBackdrop';
import {
  AmbientMarqueeTicker,
  type AmbientMarqueeItem,
  type MarqueeTone,
} from '../visuals/AmbientMarqueeTicker';

interface StudioSpaceProps {
  onOpenClassicShowcase: () => void;
}

type StudioFilterId =
  | 'ALL'
  | 'foto'
  | 'video'
  | 'audio'
  | 'ads_calendar'
  | 'finance'
  | 'ops';

const GOAL_TABS: Array<{
  id: StudioFilterId;
  label: string;
  icon: LucideIcon;
}> = [
  { id: 'ALL', label: 'Semua', icon: Sparkles },
  { id: 'foto', label: 'Foto Produk', icon: Camera },
  { id: 'video', label: 'Video Reels', icon: Clapperboard },
  { id: 'audio', label: 'Audio & Jingle', icon: AudioWaveform },
  { id: 'ads_calendar', label: 'Iklan & Kalender', icon: Megaphone },
  { id: 'finance', label: 'HPP & Margin', icon: Calculator },
  { id: 'ops', label: 'Tim & Payroll', icon: Users },
];

const ASSET_FORMATS: Array<'Semua' | StudioAssetFormat> = [
  'Semua',
  'Visual',
  'Video',
  'Audio',
  'Copy & Kalender',
];

const FORMULA_PREVIEW_IMAGE: Record<string, string> = {
  'studio.commercial_image_pack': STUDIO_GENERATED_IMAGES.amberSerum,
  'growth.clearance_promo_campaign': STUDIO_GENERATED_IMAGES.kaolinMask,
  'growth.ad_creative_pack': STUDIO_GENERATED_IMAGES.artisanCoffret,
  'studio.short_video_reel': STUDIO_GENERATED_IMAGES.botanicalMist,
};

const WAVEFORM_BARS = [
  26, 48, 72, 54, 88, 62, 96, 74, 50, 84, 94, 68, 52, 80, 90, 58, 42, 72, 48,
  32,
];

function FormulaVisualPreview({
  formula,
  isCardHovered,
}: {
  formula: MasterFormulaContract;
  isCardHovered: boolean;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [imgError, setImgError] = useState(false);

  const previewImg =
    FORMULA_PREVIEW_IMAGE[formula.id] ?? STUDIO_GENERATED_IMAGES.amberSerum;

  // 1. Foto Produk & Iklan -> 4:5 studio frame with hover zoom + Camera icon badge
  if (formula.goalCategory === 'foto' || formula.goalCategory === 'ads') {
    return (
      <div className="relative flex h-52 w-full items-center justify-center overflow-hidden bg-gradient-to-b from-[#0C1324] via-[#10182D] to-[#16203A]/90 px-6 py-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(168,240,214,0.16),transparent_68%)]"
        />

        <div className="absolute left-3.5 top-3.5 z-10">
          <SemanticIconTile
            icon={formula.goalCategory === 'ads' ? Megaphone : Camera}
            tone={formula.goalCategory === 'ads' ? 'gold' : 'mint'}
            size="sm"
            interactive={false}
          />
        </div>

        <div className="relative aspect-[4/5] h-full overflow-hidden rounded-xl border border-white/15 bg-[#10182D] shadow-xl">
          {!imgError ? (
            <img
              src={previewImg}
              alt={`Pratinjau ${formula.title}`}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.09]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1B294A] to-[#10182D] text-[#A8F0D6]">
              <ImageIcon className="h-6 w-6" />
            </div>
          )}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#10182D]/85 to-transparent" />
        </div>

        <span className="absolute bottom-3 right-3 z-10 rounded-lg border border-[#A8F0D6]/25 bg-[#10182D]/85 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] tabular-nums text-[#A8F0D6]">
          {formula.outputAspectRatio} · Foto Produk
        </span>
      </div>
    );
  }

  // 2. Video Reels -> 9:16 vertical preview with animated play button + Clapperboard badge
  if (formula.goalCategory === 'video') {
    return (
      <div className="relative flex h-52 w-full items-center justify-center overflow-hidden bg-gradient-to-b from-[#0C1324] via-[#10182D] to-[#16203A]/90 py-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(143,234,255,0.18),transparent_65%)]"
        />

        <div className="absolute left-3.5 top-3.5 z-10">
          <SemanticIconTile
            icon={Clapperboard}
            tone="cyan"
            size="sm"
            interactive={false}
          />
        </div>

        <div className="relative aspect-[9/16] h-full overflow-hidden rounded-xl border border-[#8FEAFF]/25 bg-[#10182D] shadow-xl">
          {!imgError ? (
            <img
              src={previewImg}
              alt={`Pratinjau video ${formula.title}`}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover opacity-85 transition-transform duration-500 ease-out group-hover:scale-[1.08]"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-b from-[#16203A] to-[#10182D]" />
          )}
          <div className="absolute inset-0 flex items-center justify-center bg-[#10182D]/30">
            <span className="relative flex h-11 w-11 items-center justify-center">
              {!prefersReducedMotion && (
                <motion.span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full border border-[#8FEAFF]/55 bg-[#8FEAFF]/15"
                  animate={
                    isCardHovered
                      ? { scale: [1, 1.38], opacity: [0.75, 0] }
                      : { scale: [1, 1.2], opacity: [0.45, 0] }
                  }
                  transition={{
                    duration: isCardHovered ? 1.1 : 2.1,
                    repeat: Infinity,
                    ease: 'easeOut',
                  }}
                />
              )}
              <span className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/35 bg-[#10182D]/75 text-[#8FEAFF] transition-transform duration-300 group-hover:scale-110">
                <Play className="ml-0.5 h-4 w-4 fill-current" />
              </span>
            </span>
          </div>
          <div className="absolute inset-x-2 bottom-2 h-1 overflow-hidden rounded-full bg-white/20">
            <motion.div
              className="h-full rounded-full bg-[#8FEAFF]"
              animate={
                prefersReducedMotion
                  ? { width: '44%' }
                  : { width: isCardHovered ? ['30%', '88%', '48%'] : '44%' }
              }
              transition={{ duration: 1.6, repeat: isCardHovered ? Infinity : 0 }}
            />
          </div>
        </div>

        <span className="absolute bottom-3 right-3 z-10 rounded-lg border border-[#8FEAFF]/25 bg-[#10182D]/85 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] tabular-nums text-[#8FEAFF]">
          9:16 · Video Reels
        </span>
      </div>
    );
  }

  // 3. Audio & Jingle -> Interactive hover-reactive equalizer bars + AudioWaveform icon
  if (formula.goalCategory === 'audio') {
    return (
      <div className="relative flex h-52 w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#0E182F] via-[#121F3B] to-[#16203A] px-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(242,193,107,0.14),transparent_68%)]"
        />

        <div className="absolute left-3.5 top-3.5 z-10">
          <SemanticIconTile
            icon={AudioWaveform}
            tone="gold"
            size="sm"
            interactive={false}
          />
        </div>

        <div className="relative z-10 flex items-center gap-2 text-[11px] font-medium text-[#F2C16B]">
          <Volume2 className="h-4 w-4" />
          <span>Master Audio · 48kHz</span>
        </div>

        <svg
          viewBox="0 0 240 68"
          aria-hidden="true"
          className="relative z-10 mt-4 h-16 w-full max-w-[240px]"
        >
          <defs>
            <linearGradient
              id={`cil-wave-${formula.id}`}
              x1="0"
              y1="0"
              x2="1"
              y2="0"
            >
              <stop offset="0%" stopColor="#A8F0D6" />
              <stop offset="52%" stopColor="#8FEAFF" />
              <stop offset="100%" stopColor="#F2C16B" />
            </linearGradient>
          </defs>
          {WAVEFORM_BARS.map((heightPct, idx) => {
            const barH = Math.max(8, (heightPct / 100) * 56);
            const x = 6 + idx * 11.6;
            const y = (68 - barH) / 2;
            const minScale = isCardHovered ? 0.35 : 0.72;
            const maxScale = isCardHovered ? 1.12 : 1.0;
            return (
              <motion.rect
                key={idx}
                x={x}
                y={y}
                width={5.5}
                height={barH}
                rx={2.75}
                fill={`url(#cil-wave-${formula.id})`}
                opacity={idx % 3 === 0 ? 0.96 : 0.76}
                animate={
                  prefersReducedMotion
                    ? undefined
                    : {
                        scaleY: [
                          minScale + ((idx * 13) % 4) * 0.1,
                          maxScale,
                          minScale + ((idx * 7) % 5) * 0.08,
                        ],
                      }
                }
                transition={{
                  duration: isCardHovered
                    ? 0.65 + (idx % 4) * 0.12
                    : 2.0 + (idx % 4) * 0.3,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
                style={{ transformOrigin: `${x + 2.75}px 34px` }}
              />
            );
          })}
        </svg>

        <span className="absolute bottom-3 right-3 rounded-lg border border-[#F2C16B]/25 bg-[#10182D]/85 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#F2C16B]">
          Audio · Jingle / VO
        </span>
      </div>
    );
  }

  // 4. Calendar / Finance / Ops -> Clean commercial graphic preview
  const isFinance = formula.goalCategory === 'finance';
  const isOps = formula.goalCategory === 'ops';
  const accentHex = isFinance ? '#F2C16B' : isOps ? '#8FEAFF' : '#A8F0D6';
  const tileTone = isFinance ? 'gold' : isOps ? 'cyan' : 'mint';
  const IconComp = isFinance
    ? TrendingUp
    : isOps
      ? Users
      : CalendarDays;
  const tagText = isFinance
    ? 'Kalkulasi HPP'
    : isOps
      ? 'Tim & Shift'
      : 'Kalender 30 Hari';

  return (
    <div className="relative flex h-52 w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0E182F] via-[#131F3A] to-[#16203A] p-4">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full blur-2xl"
        style={{ backgroundColor: `${accentHex}1F` }}
      />
      <div className="relative z-10 flex items-center justify-between">
        <SemanticIconTile
          icon={IconComp}
          tone={tileTone}
          size="sm"
          interactive={false}
        />
        <span
          className="rounded-lg border border-white/10 bg-[#10182D]/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em]"
          style={{ color: accentHex }}
        >
          {tagText}
        </span>
      </div>

      <svg
        viewBox="0 0 240 60"
        aria-hidden="true"
        className="relative z-10 h-14 w-full"
      >
        <line
          x1="0"
          y1="52"
          x2="240"
          y2="52"
          stroke="rgba(255,255,255,0.08)"
          strokeDasharray="3 4"
        />
        {isFinance ? (
          <path
            d="M 6 44 C 46 38, 68 20, 108 26 C 148 32, 184 12, 234 10"
            fill="none"
            stroke={accentHex}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        ) : isOps ? (
          <g>
            {[46, 32, 40, 24, 36, 18, 28].map((y, idx) => (
              <rect
                key={idx}
                x={12 + idx * 32}
                y={y}
                width={18}
                height={52 - y}
                rx={4}
                fill={accentHex}
                opacity={0.35 + idx * 0.09}
              />
            ))}
          </g>
        ) : (
          <g>
            {[0, 1, 2, 3, 4].map((col) => (
              <rect
                key={col}
                x={6 + col * 46}
                y={16 + (col % 2) * 10}
                width={38}
                height={24}
                rx={6}
                fill={col === 2 ? `${accentHex}33` : 'rgba(255,255,255,0.05)'}
                stroke={col === 2 ? accentHex : 'rgba(255,255,255,0.1)'}
              />
            ))}
          </g>
        )}
      </svg>

      <p className="relative z-10 truncate text-[11px] text-[#9DB0CE]">
        {formula.aiStages[0] ?? 'Sinkron otomatis dengan Brand DNA'}
      </p>
    </div>
  );
}

function StudioFormulaCard({
  formula,
  onLaunch,
}: {
  formula: MasterFormulaContract;
  onLaunch: (formulaId: string) => void;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <button
      type="button"
      onClick={() => onLaunch(formula.id)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#16203A]/80 text-left backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-[#A8F0D6]/45 hover:bg-[#1B2848] hover:shadow-xl hover:shadow-[#0A1020]/50"
    >
      <div className="w-full">
        <FormulaVisualPreview formula={formula} isCardHovered={hovered} />

        <div className="px-5 pt-4">
          <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums text-[#8DA0C1]">
            <span className="uppercase tracking-[0.12em]">
              {formula.pillar}
            </span>
            <span className="rounded-md border border-white/10 bg-[#10182D]/70 px-2 py-0.5 text-[10px] font-medium text-[#C4D0E6]">
              {formula.estimatedDuration}
            </span>
          </div>
          <h3 className="mt-2 font-display text-2xl font-medium leading-snug text-[#F4F7FC] transition-colors group-hover:text-[#A8F0D6]">
            {formula.title}
          </h3>
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#9DB0CE]">
            {formula.outcomeSummary}
          </p>
        </div>
      </div>

      <div className="mt-4 flex w-full items-center justify-between border-t border-white/[0.08] px-5 py-3.5 text-xs">
        <span className="truncate pr-2 text-[11px] text-[#8FEAFF]/85">
          {formula.dataSources[0] ?? 'Katalog & Brand DNA'}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#A8F0D6] transition-colors group-hover:text-[#8FEAFF]">
          <span>Jalankan</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}

function AssetCardMedia({
  asset,
  onPreview,
  onDownload,
  onUseInPromo,
}: {
  asset: StudioCampaignAsset;
  onPreview: () => void;
  onDownload: (e: React.MouseEvent) => void;
  onUseInPromo: (e: React.MouseEvent) => void;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#10182D]">
      {asset.imageUrl && !failed ? (
        <>
          <img
            src={asset.imageUrl}
            alt={asset.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
          />
          {asset.format === 'Video' && (
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#10182D]/25 transition-opacity group-hover:opacity-0">
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-[#10182D]/75 text-[#8FEAFF]">
                <Play className="ml-0.5 h-4 w-4 fill-current" />
              </span>
            </span>
          )}
        </>
      ) : asset.format === 'Audio' ? (
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#121D37] to-[#10182D] p-5">
          <SemanticIconTile icon={Volume2} tone="gold" size="md" interactive={false} />
          <div className="mt-3 flex h-9 items-center gap-1">
            {[35, 70, 50, 95, 65, 80, 45, 75, 55, 40].map((h, i) => (
              <span
                key={i}
                className="w-1.5 rounded-full bg-[#8FEAFF]/80"
                style={{ height: `${h}%` }}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#14203C] to-[#10182D] p-5">
          <SemanticIconTile icon={Sparkles} tone="gold" size="sm" interactive={false} />
          <p className="line-clamp-4 text-xs leading-relaxed text-[#A5B4CF]">
            {asset.contentBody}
          </p>
        </div>
      )}

      {/* Commercial Hover Overlay Action Bar */}
      <div className="absolute inset-0 flex items-center justify-center gap-2 bg-[#0B1224]/75 opacity-0 backdrop-blur-[2px] transition-opacity duration-200 group-hover:opacity-100">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPreview();
          }}
          title="Pratinjau"
          aria-label={`Pratinjau ${asset.title}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-[#16203A]/95 px-3 py-2 text-[11px] font-semibold text-white transition-colors hover:border-[#8FEAFF]/60 hover:text-[#8FEAFF]"
        >
          <Eye className="h-3.5 w-3.5" />
          <span>Pratinjau</span>
        </button>

        <button
          type="button"
          onClick={onDownload}
          title="Unduh"
          aria-label={`Unduh ${asset.title}`}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-[#16203A]/95 text-[#A8F0D6] transition-colors hover:border-[#A8F0D6]/60 hover:bg-[#A8F0D6] hover:text-[#10182D]"
        >
          <Download className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onUseInPromo}
          title="Gunakan di Promo"
          aria-label={`Gunakan ${asset.title} di promo`}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#F2C16B]/40 bg-[#F2C16B]/20 text-[#F2C16B] transition-colors hover:bg-[#F2C16B] hover:text-[#10182D]"
        >
          <Megaphone className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export const StudioSpace: React.FC<StudioSpaceProps> = ({
  onOpenClassicShowcase,
}) => {
  const { state } = useWorkspaceData();
  const { openMission } = useAsyncMission();
  const prefersReducedMotion = useReducedMotion();

  const [selectedGoal, setSelectedGoal] = useState<StudioFilterId>('ALL');
  const [assetFilter, setAssetFilter] = useState<'Semua' | StudioAssetFormat>(
    'Semua',
  );
  const [inspectAsset, setInspectAsset] = useState<StudioCampaignAsset | null>(
    null,
  );

  const availableFormulas = useMemo(() => {
    return MASTER_FORMULAS.filter((f) => {
      if (
        state.preset === 'SOLOPRENEUR' &&
        !f.presets.includes('SOLOPRENEUR')
      ) {
        return false;
      }
      return true;
    });
  }, [state.preset]);

  const curatedFormulas = useMemo(() => {
    return availableFormulas.filter((f) => {
      if (selectedGoal === 'ALL') return true;
      if (selectedGoal === 'ads_calendar') {
        return f.goalCategory === 'ads' || f.goalCategory === 'calendar';
      }
      return f.goalCategory === selectedGoal;
    });
  }, [availableFormulas, selectedGoal]);

  const marqueeItems = useMemo<AmbientMarqueeItem[]>(() => {
    const toneForGoal = (
      goal: MasterFormulaContract['goalCategory'],
    ): MarqueeTone => {
      if (goal === 'foto' || goal === 'calendar') return 'mint';
      if (goal === 'video' || goal === 'ops') return 'cyan';
      if (goal === 'finance' || goal === 'audio') return 'gold';
      return 'coral';
    };

    return availableFormulas.map((formula) => ({
      id: `studio-marquee-${formula.id}`,
      category: `${formula.estimatedDuration}`,
      label: formula.title,
      tone: toneForGoal(formula.goalCategory),
      targetId: formula.id,
    }));
  }, [availableFormulas]);

  const groupedAssets = useMemo(() => {
    const filtered = state.studioAssets.filter(
      (a) => assetFilter === 'Semua' || a.format === assetFilter,
    );
    const groups: Record<string, StudioCampaignAsset[]> = {};
    for (const asset of filtered) {
      if (!groups[asset.campaignName]) groups[asset.campaignName] = [];
      groups[asset.campaignName].push(asset);
    }
    return Object.entries(groups);
  }, [state.studioAssets, assetFilter]);

  const handleDownloadAsset = (
    asset: StudioCampaignAsset,
    e?: React.MouseEvent,
  ) => {
    e?.stopPropagation();
    const safeSlug = asset.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    if (asset.imageUrl) {
      const link = document.createElement('a');
      link.href = asset.imageUrl;
      link.download = `${safeSlug || 'studio-asset'}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    const blob = new Blob(
      [
        `# ${asset.title}\nKampanye: ${asset.campaignName}\nFormat: ${asset.format} (${asset.aspectRatio})\n\n${asset.contentBody}`,
      ],
      { type: 'text/markdown;charset=utf-8' },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeSlug || 'studio-brief'}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="relative overflow-x-clip">
      <AmbientAuroraBackdrop accent="cyan-mint" />
      <main className="relative z-10 mx-auto w-full max-w-[1240px] space-y-8 px-4 pb-24 pt-6 sm:px-6 md:px-8 md:pt-8">
        {/* ================================================================ */}
        {/* 1. COMPACT COMMERCIAL STUDIO HEADER & ICON MODALITY TABS        */}
        {/* ================================================================ */}
        <section className="space-y-4">
          <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#16203A]/75 px-5 py-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <LiveStatusBeacon
                  label="Studio AI Multi-Modal"
                  tone="cyan"
                  compact
                />
                <span className="text-[11px] font-medium text-[#8DA0C1]">
                  {availableFormulas.length} Formula · {state.brandDna.businessName}
                </span>
              </div>
              <h1 className="font-display text-2xl font-medium text-[#F4F7FC] sm:text-3xl">
                Produksi Visual, Video &amp; Audio
              </h1>
            </div>

            <button
              type="button"
              onClick={onOpenClassicShowcase}
              className="inline-flex items-center gap-2 self-start rounded-xl border border-[#8FEAFF]/30 bg-[#10182D]/75 px-3.5 py-2 text-xs font-semibold text-[#8FEAFF] transition-colors hover:border-[#A8F0D6]/50 hover:bg-[#1B2848] hover:text-[#A8F0D6] sm:self-auto"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Prompt Workbench</span>
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Filter tujuan formula studio"
            className="flex flex-wrap items-center gap-1.5"
          >
            {GOAL_TABS.map((tab) => {
              if (state.preset === 'SOLOPRENEUR' && tab.id === 'ops') {
                return null;
              }
              const active = selectedGoal === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedGoal(tab.id)}
                  className={`relative inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#A8F0D6]/50 text-[#10182D]'
                      : 'border-white/10 bg-[#16203A]/65 text-[#A5B4CF] hover:border-white/20 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="studio-goal-tab"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 420, damping: 32 }
                      }
                      className="absolute inset-0 rounded-xl bg-[#A8F0D6]"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* ================================================================ */}
        {/* 2. AMBIENT MARQUEE TICKER — POPULAR FORMULAS                    */}
        {/* ================================================================ */}
        <section>
          <AmbientMarqueeTicker
            items={marqueeItems}
            onSelect={(item) => openMission(item.targetId)}
            ariaLabel="Formula populer dan estimasi durasi eksekusi"
          />
        </section>

        {/* ================================================================ */}
        {/* 3. VISUAL FORMULA SHOWCASE CARDS                                */}
        {/* ================================================================ */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#A9B7D0]">
              Galeri Formula ({curatedFormulas.length})
            </h2>
            <span className="text-[11px] tabular-nums text-[#8DA0C1]">
              Tersinkron dengan Katalog &amp; Brand DNA
            </span>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {curatedFormulas.map((formula) => (
              <StudioFormulaCard
                key={formula.id}
                formula={formula}
                onLaunch={(id) => openMission(id)}
              />
            ))}
          </div>
        </section>

        {/* ================================================================ */}
        {/* 4. SAVED STUDIO ASSETS GALLERY WITH HOVER OVERLAY ACTIONS       */}
        {/* ================================================================ */}
        <section className="space-y-6 border-t border-white/10 pt-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <SemanticIconTile icon={ImageIcon} tone="mint" size="sm" interactive={false} />
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F4F7FC]">
                  Galeri Aset Tersimpan ({state.studioAssets.length})
                </h2>
                <p className="text-[11px] text-[#8DA0C1]">
                  Pratinjau cepat, unduh, atau pakai langsung di promo
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {ASSET_FORMATS.map((fmt) => {
                const active = assetFilter === fmt;
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setAssetFilter(fmt)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#A8F0D6]/45 bg-[#A8F0D6]/12 text-[#A8F0D6]'
                        : 'border-white/10 bg-[#16203A]/60 text-[#8DA0C1] hover:text-white'
                    }`}
                  >
                    {fmt}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-8">
            {groupedAssets.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#16203A]/55 py-10 text-center">
                <p className="text-sm font-medium text-[#D6E1F5]">
                  Belum ada aset pada kategori {assetFilter}.
                </p>
                <p className="mt-1 text-xs text-[#8DA0C1]">
                  Jalankan formula di atas untuk menyimpan kreasi otomatis.
                </p>
              </div>
            ) : (
              groupedAssets.map(([campaignName, assets]) => (
                <div key={campaignName} className="space-y-3.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#D6E1F5]">
                    <span>{campaignName}</span>
                    <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] tabular-nums text-[#8DA0C1]">
                      {assets.length} aset
                    </span>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {assets.map((asset) => (
                      <div
                        key={asset.id}
                        onClick={() => setInspectAsset(asset)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setInspectAsset(asset);
                          }
                        }}
                        className="group cursor-pointer overflow-hidden rounded-2xl border border-white/10 bg-[#16203A]/80 text-left backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:border-[#A8F0D6]/40"
                      >
                        <AssetCardMedia
                          asset={asset}
                          onPreview={() => setInspectAsset(asset)}
                          onDownload={(e) => handleDownloadAsset(asset, e)}
                          onUseInPromo={(e) => {
                            e.stopPropagation();
                            openMission('growth.clearance_promo_campaign');
                          }}
                        />

                        <div className="p-4 pb-3">
                          <div className="flex items-center justify-between gap-2 text-[10px] font-medium uppercase tracking-[0.1em] tabular-nums text-[#8DA0C1]">
                            <span>
                              {asset.format} · {asset.aspectRatio}
                            </span>
                            <span>{asset.createdAt}</span>
                          </div>
                          <p className="mt-1.5 line-clamp-1 text-sm font-semibold text-[#F4F7FC] group-hover:text-[#A8F0D6]">
                            {asset.title}
                          </p>
                          <p className="mt-1 line-clamp-1 text-xs text-[#9DB0CE]">
                            {asset.summary}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] px-4 py-2.5 text-[11px]">
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setInspectAsset(asset);
                              }}
                              className="inline-flex items-center gap-1 font-medium text-[#8FEAFF] transition-colors hover:text-[#A8F0D6]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Pratinjau</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleDownloadAsset(asset, e)}
                              className="inline-flex items-center gap-1 font-medium text-[#D6E1F5] transition-colors hover:text-[#A8F0D6]"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>Unduh</span>
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openMission('growth.clearance_promo_campaign');
                            }}
                            className="inline-flex items-center gap-1 font-semibold text-[#F2C16B] transition-colors hover:text-[#A8F0D6]"
                          >
                            <Megaphone className="h-3.5 w-3.5" />
                            <span>Promo</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Asset Inspect Modal */}
        {inspectAsset && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#080D1A]/75 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-label={inspectAsset.title}
          >
            <div className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#A8F0D6]/20 bg-[#16203A] p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <p className="text-xs text-[#8DA0C1]">
                    {inspectAsset.campaignName} · {inspectAsset.format} ·{' '}
                    {inspectAsset.aspectRatio}
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-medium text-[#F4F7FC]">
                    {inspectAsset.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectAsset(null)}
                  aria-label="Tutup pratinjau aset"
                  className="rounded-lg p-1.5 text-[#A5B4CF] hover:bg-[#10182D] hover:text-[#F4F7FC]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {inspectAsset.imageUrl && (
                <div className="mt-5 overflow-hidden rounded-xl border border-white/10 bg-[#10182D]">
                  <img
                    src={inspectAsset.imageUrl}
                    alt={inspectAsset.title}
                    referrerPolicy="no-referrer"
                    className="max-h-80 w-full object-cover"
                  />
                </div>
              )}

              <p className="mt-5 whitespace-pre-wrap text-sm leading-relaxed text-[#D6E1F5]">
                {inspectAsset.contentBody}
              </p>

              <div className="mt-6 flex flex-wrap justify-end gap-2.5 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={(e) => handleDownloadAsset(inspectAsset, e)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#8FEAFF]/30 px-4 py-2 text-xs font-medium text-[#8FEAFF] hover:border-[#A8F0D6] hover:text-[#A8F0D6]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Unduh Aset</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInspectAsset(null);
                    openMission('growth.clearance_promo_campaign');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#F2C16B]/35 bg-[#F2C16B]/12 px-4 py-2 text-xs font-semibold text-[#F2C16B] hover:bg-[#F2C16B] hover:text-[#10182D]"
                >
                  <Megaphone className="h-3.5 w-3.5" />
                  <span>Gunakan di Promo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetFormula = inspectAsset.formulaId;
                    setInspectAsset(null);
                    openMission(targetFormula);
                  }}
                  className="rounded-xl bg-[#A8F0D6] px-4 py-2 text-xs font-semibold text-[#10182D] hover:bg-[#8FEAFF]"
                >
                  Buat Variasi
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
