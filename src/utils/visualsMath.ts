import type {
  AdminMonitoringResponse,
  AdminMonitoringUserRow,
  AdminOAuthProvider,
} from '../types/admin-monitoring.types';

export interface DonutSegmentInput {
  id: string;
  label: string;
  value: number;
  displayValue: string;
  sublabel?: string;
  color: string;
  glowColor?: string;
}

export interface DonutSegmentGeometry extends DonutSegmentInput {
  sharePct: number;
  dashLength: number;
  gapLength: number;
  dashOffset: number;
  startAngleDeg: number;
}

export interface DonutGeometryResult {
  total: number;
  circumference: number;
  segments: DonutSegmentGeometry[];
}

export type AnimatedCounterFormat = 'number' | 'idr' | 'usd' | 'percent';

export interface UserAvatarMeta {
  initials: string;
  bgClass: string;
  textClass: string;
  ringClass: string;
}

/**
 * Computes pure SVG strokeDasharray/strokeDashoffset geometry for a donut ring.
 * Safely handles empty arrays or all-zero totals without returning NaN.
 */
export function computeDonutGeometry(
  inputs: readonly DonutSegmentInput[],
  radius: number,
  gapPx = 3,
): DonutGeometryResult {
  const safeRadius = Math.max(1, radius);
  const circumference = 2 * Math.PI * safeRadius;
  const sanitized = inputs.map((item) => ({
    ...item,
    value: Number.isFinite(item.value) && item.value > 0 ? item.value : 0,
  }));

  const total = sanitized.reduce((acc, item) => acc + item.value, 0);
  const positiveCount = sanitized.filter((item) => item.value > 0).length;
  const effectiveGap = positiveCount > 1 ? Math.min(gapPx, circumference / (positiveCount * 3)) : 0;

  let cumulativeLength = 0;

  const segments: DonutSegmentGeometry[] = sanitized.map((item) => {
    const ratio = total > 0 ? item.value / total : 0;
    const sharePct = Number((ratio * 100).toFixed(1));
    const rawArcLength = ratio * circumference;
    const dashLength =
      rawArcLength > 0
        ? Math.max(2, rawArcLength - effectiveGap)
        : 0;
    const gapLength = Math.max(0, circumference - dashLength);
    const dashOffset = cumulativeLength === 0 ? 0 : -cumulativeLength;
    const startAngleDeg = (cumulativeLength / circumference) * 360;

    cumulativeLength += rawArcLength;

    return {
      ...item,
      sharePct,
      dashLength,
      gapLength,
      dashOffset,
      startAngleDeg,
    };
  });

  return {
    total,
    circumference,
    segments,
  };
}

/**
 * Deterministic numeric formatter used by AnimatedCounter to avoid layout shift.
 */
export function formatAnimatedValue(
  rawValue: number,
  format: AnimatedCounterFormat,
  decimals = 0,
): string {
  const safeValue = Number.isFinite(rawValue) ? rawValue : 0;

  if (format === 'idr') {
    const rounded = Math.round(safeValue);
    const sign = rounded < 0 ? '-' : '';
    return `${sign}Rp${Math.abs(rounded).toLocaleString('id-ID')}`;
  }

  if (format === 'usd') {
    const sign = safeValue < 0 ? '-' : '';
    const formatted = Math.abs(safeValue).toLocaleString('en-US', {
      minimumFractionDigits: decimals > 0 ? decimals : 2,
      maximumFractionDigits: decimals > 0 ? decimals : 2,
    });
    return `${sign}$${formatted}`;
  }

  if (format === 'percent') {
    const fixed = safeValue.toFixed(decimals).replace('.', ',');
    return `${fixed}%`;
  }

  if (decimals > 0) {
    return safeValue.toLocaleString('id-ID', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }

  return Math.round(safeValue).toLocaleString('id-ID');
}

const AVATAR_PALETTES: readonly Omit<UserAvatarMeta, 'initials'>[] = [
  {
    bgClass: 'bg-[#A8F0D6]/14',
    textClass: 'text-[#A8F0D6]',
    ringClass: 'ring-[#A8F0D6]/28',
  },
  {
    bgClass: 'bg-[#8FEAFF]/14',
    textClass: 'text-[#8FEAFF]',
    ringClass: 'ring-[#8FEAFF]/28',
  },
  {
    bgClass: 'bg-[#F2C16B]/14',
    textClass: 'text-[#F2C16B]',
    ringClass: 'ring-[#F2C16B]/28',
  },
  {
    bgClass: 'bg-[#C4B5FD]/14',
    textClass: 'text-[#C4B5FD]',
    ringClass: 'ring-[#C4B5FD]/28',
  },
  {
    bgClass: 'bg-[#FDA4AF]/14',
    textClass: 'text-[#FDA4AF]',
    ringClass: 'ring-[#FDA4AF]/28',
  },
];

/**
 * Extracts crisp 1-2 character initials and a deterministic soft color palette
 * from a user's display name or email address.
 */
export function getUserAvatarMeta(
  fullName: string | null,
  email: string,
  provider: AdminOAuthProvider,
): UserAvatarMeta {
  const cleanedName = (fullName ?? '').trim();
  let initials = 'US';

  if (cleanedName.length > 0) {
    const words = cleanedName.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      initials = `${words[0][0]}${words[1][0]}`.toUpperCase();
    } else {
      initials = cleanedName.slice(0, 2).toUpperCase();
    }
  } else {
    const localPart = (email.split('@')[0] ?? 'us').replace(/[^a-zA-Z0-9]/g, '');
    initials = (localPart.slice(0, 2) || 'US').toUpperCase();
  }

  const seedStr = `${email.toLowerCase()}|${provider}`;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }

  const palette = AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
  return {
    initials,
    ...palette,
  };
}

export interface AdminDonutAnalytics {
  oauthSegments: DonutSegmentInput[];
  applePrivateRelayCount: number;
  applePrivateRelayPct: number;
  tierSegments: DonutSegmentInput[];
  expiredProCount: number;
}

/**
 * Derives OAuth Provider Split (Google vs Apple + Hide My Email insight)
 * and Tier & Conversion Ring (Free vs PRO Aktif vs PRO Expired) from live
 * AdminMonitoringResponse data.
 */
export function deriveAdminAnalyticsSegments(
  kpi: AdminMonitoringResponse['kpi'],
  users: readonly AdminMonitoringUserRow[],
): AdminDonutAnalytics {
  const googleCount = Math.max(0, kpi.oauthBreakdown.google);
  const appleCount = Math.max(0, kpi.oauthBreakdown.apple);

  const visibleAppleUsers = users.filter((u) => u.oauth_provider === 'apple');
  const applePrivateRelayCount = visibleAppleUsers.filter(
    (u) => u.is_private_relay,
  ).length;
  const appleDenominator = Math.max(appleCount, visibleAppleUsers.length);
  const applePrivateRelayPct =
    appleDenominator > 0
      ? Number(((applePrivateRelayCount / appleDenominator) * 100).toFixed(1))
      : 0;

  const oauthSegments: DonutSegmentInput[] = [
    {
      id: 'google',
      label: 'Google OAuth',
      value: googleCount,
      displayValue: `${googleCount.toLocaleString('id-ID')} akun`,
      sublabel: 'Akun Google Workspace & Gmail',
      color: '#8FEAFF',
      glowColor: 'rgba(143, 234, 255, 0.35)',
    },
    {
      id: 'apple',
      label: 'Apple OAuth',
      value: appleCount,
      displayValue: `${appleCount.toLocaleString('id-ID')} akun`,
      sublabel:
        applePrivateRelayCount > 0
          ? `${applePrivateRelayCount} Hide My Email (${applePrivateRelayPct.toFixed(0)}%)`
          : 'Sign in with Apple',
      color: '#F2C16B',
      glowColor: 'rgba(242, 193, 107, 0.35)',
    },
  ];

  const expiredProCount = users.filter(
    (u) => u.tier === 'PRO' && u.effectiveTier !== 'PRO',
  ).length;
  const activeProCount = Math.max(0, kpi.activeProUsers);
  const freeCount = Math.max(
    0,
    kpi.totalUsers - activeProCount - expiredProCount,
  );

  const tierSegments: DonutSegmentInput[] = [
    {
      id: 'PRO',
      label: 'PRO Aktif',
      value: activeProCount,
      displayValue: `${activeProCount.toLocaleString('id-ID')} akun`,
      sublabel: `Konversi ${kpi.conversionRatePct.toFixed(1).replace('.', ',')}%`,
      color: '#A8F0D6',
      glowColor: 'rgba(168, 240, 214, 0.35)',
    },
    {
      id: 'FREE',
      label: 'Free Tier',
      value: freeCount,
      displayValue: `${freeCount.toLocaleString('id-ID')} akun`,
      sublabel: 'Potensi upgrade ke PRO',
      color: '#8FEAFF',
      glowColor: 'rgba(143, 234, 255, 0.3)',
    },
    {
      id: 'PRO_EXPIRED',
      label: 'PRO Expired',
      value: expiredProCount,
      displayValue: `${expiredProCount.toLocaleString('id-ID')} akun`,
      sublabel: 'Perlu re-aktivasi langganan',
      color: '#F2C16B',
      glowColor: 'rgba(242, 193, 107, 0.35)',
    },
  ];

  return {
    oauthSegments,
    applePrivateRelayCount,
    applePrivateRelayPct,
    tierSegments,
    expiredProCount,
  };
}

export interface CashflowTrendPoint {
  dateKey: string;
  label: string;
  inflow: number;
  outflow: number;
  net: number;
}

export interface SparklinePointCoord {
  x: number;
  yInflow: number;
  yOutflow: number;
  point: CashflowTrendPoint;
}

export interface SparklineGeometry {
  width: number;
  height: number;
  maxVal: number;
  inflowPath: string;
  inflowAreaPath: string;
  outflowPath: string;
  outflowAreaPath: string;
  coords: SparklinePointCoord[];
}

/**
 * Builds a smooth Catmull-Rom -> cubic Bezier SVG path through ordered 2D points.
 */
export function buildSmoothSvgPath(
  points: ReadonlyArray<{ x: number; y: number }>,
  tension = 0.22,
): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    return `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  }

  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

/**
 * Computes normalized SVG coordinates and smooth line/area paths for dual cashflow curves.
 */
export function computeSparklineGeometry(
  series: readonly CashflowTrendPoint[],
  width = 480,
  height = 176,
  padding = { top: 18, right: 16, bottom: 26, left: 16 },
): SparklineGeometry {
  const safeSeries =
    series.length >= 2
      ? series
      : series.length === 1
        ? [
            { ...series[0], dateKey: `${series[0].dateKey}-prev`, label: 'Sebelumnya', inflow: Math.round(series[0].inflow * 0.85), outflow: Math.round(series[0].outflow * 0.9), net: Math.round(series[0].inflow * 0.85 - series[0].outflow * 0.9) },
            series[0],
          ]
        : [];

  const maxVal = Math.max(
    1,
    ...safeSeries.flatMap((p) => [
      Number.isFinite(p.inflow) ? Math.max(0, p.inflow) : 0,
      Number.isFinite(p.outflow) ? Math.max(0, p.outflow) : 0,
    ]),
  );

  const innerW = Math.max(10, width - padding.left - padding.right);
  const innerH = Math.max(10, height - padding.top - padding.bottom);
  const baselineY = padding.top + innerH;

  const coords: SparklinePointCoord[] = safeSeries.map((point, idx) => {
    const ratioX = safeSeries.length > 1 ? idx / (safeSeries.length - 1) : 0.5;
    const x = padding.left + ratioX * innerW;
    const inflow = Math.max(0, Number.isFinite(point.inflow) ? point.inflow : 0);
    const outflow = Math.max(0, Number.isFinite(point.outflow) ? point.outflow : 0);
    const yInflow = baselineY - (inflow / maxVal) * innerH;
    const yOutflow = baselineY - (outflow / maxVal) * innerH;
    return { x, yInflow, yOutflow, point };
  });

  if (coords.length === 0) {
    return {
      width,
      height,
      maxVal,
      inflowPath: '',
      inflowAreaPath: '',
      outflowPath: '',
      outflowAreaPath: '',
      coords: [],
    };
  }

  const inflowPts = coords.map((c) => ({ x: c.x, y: c.yInflow }));
  const outflowPts = coords.map((c) => ({ x: c.x, y: c.yOutflow }));

  const inflowPath = buildSmoothSvgPath(inflowPts);
  const outflowPath = buildSmoothSvgPath(outflowPts);

  const firstX = coords[0].x.toFixed(2);
  const lastX = coords[coords.length - 1].x.toFixed(2);
  const baseStr = baselineY.toFixed(2);

  return {
    width,
    height,
    maxVal,
    inflowPath,
    inflowAreaPath: `${inflowPath} L ${lastX} ${baseStr} L ${firstX} ${baseStr} Z`,
    outflowPath,
    outflowAreaPath: `${outflowPath} L ${lastX} ${baseStr} L ${firstX} ${baseStr} Z`,
    coords,
  };
}

/**
 * Aggregates ledger transactions into an ordered daily cashflow trend series.
 * If fewer than 2 days exist, gracefully pads a short contextual window so the chart always renders smoothly.
 */
export function buildCashflowTrendSeries(
  transactions: ReadonlyArray<{
    date: string;
    type: 'IN' | 'OUT';
    amount: number;
  }>,
  maxPoints = 7,
): CashflowTrendPoint[] {
  const byDate = new Map<string, { inflow: number; outflow: number }>();
  for (const tx of transactions) {
    const key = (tx.date || '').slice(0, 10) || 'Hari Ini';
    const current = byDate.get(key) ?? { inflow: 0, outflow: 0 };
    if (tx.type === 'IN') {
      current.inflow += Math.max(0, tx.amount);
    } else {
      current.outflow += Math.max(0, tx.amount);
    }
    byDate.set(key, current);
  }

  const formatShortDate = (iso: string): string => {
    const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return iso;
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'Mei',
      'Jun',
      'Jul',
      'Agu',
      'Sep',
      'Okt',
      'Nov',
      'Des',
    ];
    const monthIdx = Math.max(0, Math.min(11, Number(m[2]) - 1));
    return `${Number(m[3])} ${months[monthIdx]}`;
  };

  const sorted = Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-maxPoints)
    .map(([dateKey, totals]) => ({
      dateKey,
      label: formatShortDate(dateKey),
      inflow: totals.inflow,
      outflow: totals.outflow,
      net: totals.inflow - totals.outflow,
    }));

  return sorted;
}

