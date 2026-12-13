export type BusinessSector = 'fnb' | 'retail' | 'service' | 'creator';
export type TeamScale = 'solo' | 'micro_team' | 'shift_ops' | 'multi_branch';
export type CostTrackingMethod =
  | 'recipe_bom'
  | 'sku_unit_cost'
  | 'project_hourly'
  | 'simple_margin';

export interface DiagnosticOnboardingInput {
  businessName: string;
  sector: BusinessSector;
  teamScale: TeamScale;
  costMethod: CostTrackingMethod;
  minMarginPct: number;
  salesChannels: string[];
  toneOfVoice: string;
  goal90d: string;
  activeBranch?: string;
}

export interface ProvisionedWorkspaceBlueprint {
  businessName: string;
  sector: BusinessSector;
  sectorLabel: string;
  teamScale: TeamScale;
  costMethod: CostTrackingMethod;
  packagePreset: 'SOLOPRENEUR' | 'GROWTH' | 'SCALE';
  packageId: string;
  enabledModules: string[];
  minMarginPct: number;
  salesChannels: string[];
  toneOfVoice: string;
  goal90d: string;
  initialCoa: string[];
  starterMissions: string[];
  activeBranch: string;
  branches: string[];
}

export class OnboardingValidationError extends Error {
  public readonly statusCode = 400;
  public readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'OnboardingValidationError';
    this.code = code;
  }
}

const ALLOWED_SECTORS: ReadonlySet<BusinessSector> = new Set([
  'fnb',
  'retail',
  'service',
  'creator',
]);

const ALLOWED_SCALES: ReadonlySet<TeamScale> = new Set([
  'solo',
  'micro_team',
  'shift_ops',
  'multi_branch',
]);

const ALLOWED_COST_METHODS: ReadonlySet<CostTrackingMethod> = new Set([
  'recipe_bom',
  'sku_unit_cost',
  'project_hourly',
  'simple_margin',
]);

const SECTOR_DEFAULTS: Record<
  BusinessSector,
  {
    label: string;
    baseCoa: string[];
    defaultPackageId: string;
    starterMissions: string[];
    defaultBranch: string;
  }
> = {
  fnb: {
    label: 'F&B & Kuliner',
    baseCoa: [
      'Pendapatan Outlet & Delivery',
      'Bahan Baku & Resep (COGS)',
      'Kemasan & Pengiriman',
      'Gaji, Shift & Lembur',
      'Sewa, Listrik & Utilitas',
      'Promosi & Diskon Kanal',
    ],
    defaultPackageId: 'pkg.fnb_cafe_growth',
    starterMissions: [
      'fin.hpp_margin_pricing',
      'growth.clearance_promo_campaign',
      'studio.commercial_image_pack',
    ],
    defaultBranch: 'Outlet Utama',
  },
  retail: {
    label: 'Retail & Produk UMKM',
    baseCoa: [
      'Penjualan Katalog & Marketplace',
      'Pembelian Stok & HPP SKU',
      'Kemasan & Fulfilment',
      'Biaya Admin Marketplace & Iklan',
      'Gaji Tim & Operasional',
      'Retur & Penyusutan Stok',
    ],
    defaultPackageId: 'pkg.retail_umkm_growth',
    starterMissions: [
      'growth.clearance_promo_campaign',
      'fin.cashflow_leak_radar',
      'studio.commercial_image_pack',
    ],
    defaultBranch: 'Gudang & Toko Utama',
  },
  service: {
    label: 'Jasa, Agensi & Klinik',
    baseCoa: [
      'Pendapatan Layanan & Retainer',
      'Biaya Tenaga Ahli & Subkontrak',
      'Alat Kerja & Lisensi Operasional',
      'Pemasaran & Akuisisi Klien',
      'Gaji Tim & Komisi',
      'Operasional Kantor',
    ],
    defaultPackageId: 'pkg.service_agency_ops',
    starterMissions: [
      'fin.cashflow_leak_radar',
      'ops.role_sop_onboarding_kit',
      'studio.paid_ads_kit',
    ],
    defaultBranch: 'Studio Pusat',
  },
  creator: {
    label: 'Solopreneur & Personal Brand',
    baseCoa: [
      'Pendapatan Produk Digital & Jasa',
      'Pendapatan Endorsement & Sponsor',
      'Produksi Konten & Peralatan',
      'Iklan Berbayar & Distribusi',
      'Langganan Tools & Operasional',
    ],
    defaultPackageId: 'pkg.solo_creator',
    starterMissions: [
      'studio.content_calendar_30d',
      'studio.short_promo_video',
      'fin.hpp_margin_pricing',
    ],
    defaultBranch: 'Studio Mandiri',
  },
};

export function validateAndBuildBlueprint(
  raw: Record<string, unknown>,
): ProvisionedWorkspaceBlueprint {
  const businessName =
    typeof raw.businessName === 'string'
      ? raw.businessName.replace(/\0/g, '').trim().slice(0, 100)
      : '';
  if (businessName.length < 2) {
    throw new OnboardingValidationError(
      'INVALID_BUSINESS_NAME',
      'Nama bisnis wajib diisi minimal 2 karakter.',
    );
  }

  const sector = raw.sector as BusinessSector;
  if (!ALLOWED_SECTORS.has(sector)) {
    throw new OnboardingValidationError(
      'INVALID_SECTOR',
      'Pilih bidang usaha yang valid (F&B, Retail, Jasa, atau Kreator).',
    );
  }

  const teamScale = raw.teamScale as TeamScale;
  if (!ALLOWED_SCALES.has(teamScale)) {
    throw new OnboardingValidationError(
      'INVALID_TEAM_SCALE',
      'Pilih skala tim yang valid.',
    );
  }

  const costMethod = (
    ALLOWED_COST_METHODS.has(raw.costMethod as CostTrackingMethod)
      ? raw.costMethod
      : sector === 'fnb'
        ? 'recipe_bom'
        : sector === 'retail'
          ? 'sku_unit_cost'
          : sector === 'service'
            ? 'project_hourly'
            : 'simple_margin'
  ) as CostTrackingMethod;

  const rawMargin = Number(raw.minMarginPct ?? 25);
  if (!Number.isFinite(rawMargin) || rawMargin < 5 || rawMargin > 85) {
    throw new OnboardingValidationError(
      'INVALID_MARGIN',
      'Target margin minimum harus berada di rentang 5% hingga 85%.',
    );
  }
  const minMarginPct = Math.round(rawMargin);

  const salesChannels = Array.isArray(raw.salesChannels)
    ? raw.salesChannels
        .filter((item): item is string => typeof item === 'string')
        .map((s) => s.trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 8)
    : [];

  if (salesChannels.length === 0) {
    throw new OnboardingValidationError(
      'MISSING_SALES_CHANNELS',
      'Pilih minimal satu kanal penjualan utama.',
    );
  }

  const toneOfVoice =
    typeof raw.toneOfVoice === 'string' && raw.toneOfVoice.trim().length >= 3
      ? raw.toneOfVoice.trim().slice(0, 140)
      : 'Tenang, editorial, terpercaya, dan hangat';

  const goal90d =
    typeof raw.goal90d === 'string' && raw.goal90d.trim().length >= 3
      ? raw.goal90d.trim().slice(0, 180)
      : 'Menstabilkan arus kas & meningkatkan margin bersih';

  const sectorSpec = SECTOR_DEFAULTS[sector];
  const packagePreset: 'SOLOPRENEUR' | 'GROWTH' | 'SCALE' =
    teamScale === 'solo'
      ? 'SOLOPRENEUR'
      : teamScale === 'multi_branch'
        ? 'SCALE'
        : 'GROWTH';

  const packageId =
    packagePreset === 'SOLOPRENEUR'
      ? 'pkg.solo_creator'
      : packagePreset === 'SCALE'
        ? 'pkg.multi_branch_scale'
        : sectorSpec.defaultPackageId;

  const enabledModules: string[] = [
    'fin_cashflow',
    costMethod === 'recipe_bom' ? 'inv_recipe_bom' : 'inv_sku',
    'studio_visual',
    'studio_video',
    'studio_audio',
    'growth_promo',
  ];

  if (packagePreset !== 'SOLOPRENEUR') {
    enabledModules.push('hr_attendance', 'hr_payroll', 'hr_kpi');
  }
  if (packagePreset === 'SCALE') {
    enabledModules.push('multi_branch_sync');
  }

  const starterMissions = [...sectorSpec.starterMissions];
  if (
    packagePreset !== 'SOLOPRENEUR' &&
    !starterMissions.includes('ops.payroll_auto_run') &&
    /tim|staf|shift|payroll|gaji|cabang/i.test(goal90d)
  ) {
    starterMissions[2] = 'ops.payroll_auto_run';
  }

  const activeBranch =
    typeof raw.activeBranch === 'string' && raw.activeBranch.trim()
      ? raw.activeBranch.trim().slice(0, 80)
      : sectorSpec.defaultBranch;

  const branches =
    packagePreset === 'SCALE'
      ? [activeBranch, `${activeBranch} · Cabang 2`]
      : [activeBranch];

  return {
    businessName,
    sector,
    sectorLabel: sectorSpec.label,
    teamScale,
    costMethod,
    packagePreset,
    packageId,
    enabledModules,
    minMarginPct,
    salesChannels,
    toneOfVoice,
    goal90d,
    initialCoa: sectorSpec.baseCoa,
    starterMissions,
    activeBranch,
    branches,
  };
}
