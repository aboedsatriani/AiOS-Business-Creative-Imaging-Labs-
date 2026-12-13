export type WorkspacePillar = 'pulse' | 'people' | 'vault' | 'studio';

export type FormulaPillar =
  | WorkspacePillar
  | 'FINANCE'
  | 'OPERATIONS'
  | 'GROWTH'
  | 'CREATIVE'
  | 'finance'
  | 'ops'
  | 'growth'
  | 'creative';

export type PackagePreset = 'SOLOPRENEUR' | 'GROWTH' | 'SCALE';

export type MaturityStage = 'SETUP' | 'RUNNING' | 'OPTIMIZING';

export type SemanticTone =
  | 'healthy'
  | 'ai'
  | 'growth'
  | 'alert'
  | 'neutral'
  | 'mint'
  | 'cyan'
  | 'gold'
  | 'coral';

export type StudioGoalCategory =
  | 'foto'
  | 'video'
  | 'audio'
  | 'ads'
  | 'calendar'
  | 'ops'
  | 'finance';

export type StudioAssetFormat =
  | 'Visual'
  | 'Video'
  | 'Audio'
  | 'Copy & Kalender';

export type FormulaInputType =
  | 'select'
  | 'segmented'
  | 'number'
  | 'text'
  | 'toggle';

export interface FormulaInputOption {
  label: string;
  value: string;
}

export interface FormulaUserInputSpec {
  id: string;
  label: string;
  type: FormulaInputType;
  defaultValue: string | number | boolean;
  options?: FormulaInputOption[];
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  helperText?: string;
}

export interface EntityPickerOption {
  id: string;
  title: string;
  meta: string;
}

export type FormulaInputField =
  | {
      key: string;
      label: string;
      type: 'select';
      options: Array<{ label: string; value: string | number }>;
      default?: string | number;
    }
  | {
      key: string;
      label: string;
      type: 'multi_select';
      options: Array<{ label: string; value: string }>;
      default?: string[];
    }
  | {
      key: string;
      label: string;
      type: 'entity_picker';
      entity: string;
      default?: string;
    }
  | {
      key: string;
      label: string;
      type: 'text';
      placeholder?: string;
      default?: string;
    }
  | {
      key: string;
      label: string;
      type: 'number';
      suffix?: string;
      min?: number;
      max?: number;
      step?: number;
      default?: number;
    }
  | {
      key: string;
      label: string;
      type: 'month';
      default?: string;
    }
  | {
      key: string;
      label: string;
      type: 'boolean';
      helper?: string;
      default?: boolean;
    };

export type FormulaEntityBindingType =
  | 'catalog_item'
  | 'slow_skus'
  | 'staff_member'
  | 'payroll_cycle'
  | 'cashflow_ledger';

export type FormulaOutputActionType =
  | 'APPLY_CATALOG_PRICE'
  | 'POST_PAYROLL_TO_VAULT'
  | 'SAVE_STUDIO_ASSET'
  | 'CREATE_PROMO_CAMPAIGN'
  | 'DOWNLOAD_REPORT'
  | 'CREATE_VARIATION';

export interface MasterFormulaContract {
  id: string;
  pillar: WorkspacePillar;
  title: string;
  actionLabel: string;
  outcomeSummary: string;
  estimatedDuration: string;
  dataSources: string[];
  presets: PackagePreset[];
  goalCategory: StudioGoalCategory;
  outputAspectRatio: '4:5' | '9:16' | '16:9' | '1:1' | 'audio' | 'document';
  contextBinding: {
    includeBrandDna: boolean;
    entityType?: FormulaEntityBindingType;
    entityLabel?: string;
  };
  userInputs: FormulaUserInputSpec[];
  aiStages: string[];
  outputActions: Array<{
    type: FormulaOutputActionType;
    label: string;
    primary?: boolean;
  }>;
  technicalDefaults: {
    modelSlug: string;
    promptStrategy: 'NATURAL_PROSE' | 'TAG_WEIGHTED' | 'UPSCALER';
    seed: number;
    denoising?: number;
  };
}

export interface DeterministicMetricItem {
  id: string;
  label: string;
  valueFormatted: string;
  tone: SemanticTone;
  benchmarkNote?: string;
}

export interface DeterministicAnomalyItem {
  id: string;
  title: string;
  detail: string;
  tone: SemanticTone;
}

export interface DeterministicMathResult {
  headline: string;
  summary: string;
  metrics: DeterministicMetricItem[];
  mathSteps: string[];
  anomalies?: DeterministicAnomalyItem[];
  payrollBreakdown?: Array<{
    staffId: string;
    name: string;
    role: string;
    baseSalary: number;
    overtimePay: number;
    commission: number;
    deductions: number;
    netPay: number;
  }>;
  recommendedCatalogPrice?: {
    itemId: string;
    itemName: string;
    currentPrice: number;
    recommendedPrice: number;
    projectedMarginPct: number;
  };
}

export type MissionJobStatus =
  | 'IDLE'
  | 'DETERMINISTIC_LOCKED'
  | 'COMPILING'
  | 'STREAMING'
  | 'COMPLETED'
  | 'FAILED';

export interface MissionOutputBlock {
  id: string;
  title: string;
  format: 'copy' | 'visual' | 'video' | 'audio' | 'table' | 'checklist';
  content: string;
  previewImageUrl?: string;
  aspectRatio?: string;
  metaLine?: string;
}

export interface ActiveMissionJob {
  jobId: string;
  idempotencyKey: string;
  formulaId: string;
  formulaTitle: string;
  pillar: WorkspacePillar;
  status: MissionJobStatus;
  stageIndex: number;
  stageLabel: string;
  progressPercent: number;
  deterministicResult: DeterministicMathResult;
  streamedText: string;
  outputBlocks: MissionOutputBlock[];
  inputs: Record<string, string | number | boolean>;
  boundEntityId?: string;
  startedAt: number;
  completedAt?: number;
  errorMessage?: string;
  backgrounded: boolean;
  actionAppliedMessage?: string;
}

export type MissionSSEEvent =
  | {
      type: 'stage';
      stageIndex: number;
      stageLabel: string;
      progressPercent: number;
    }
  | {
      type: 'chunk';
      text: string;
    }
  | {
      type: 'block';
      block: MissionOutputBlock;
      progressPercent: number;
    }
  | {
      type: 'completed';
      completedAt: number;
      blocks: MissionOutputBlock[];
    }
  | {
      type: 'error';
      code: string;
      message: string;
    };

// ============================================================================
// CANONICAL FORMULA RUN & SSE STREAM CONTRACTS (AsyncMissionProvider / BullMQ)
// ============================================================================

export type MissionRunPhase =
  | 'LOCKING_MATH'
  | 'COMPILING'
  | 'GENERATING'
  | 'RENDERING'
  | 'COMPLETED'
  | 'FAILED';

export interface DeterministicSnapshotMetric {
  id?: string;
  label: string;
  value: string;
  valueFormatted?: string;
  tone: SemanticTone;
  benchmarkNote?: string;
}

export interface DeterministicSnapshot {
  headline: string;
  summary?: string;
  metrics: DeterministicSnapshotMetric[];
  mathSteps?: string[];
  formulaExpressionAudit: string;
  anomalies?: DeterministicAnomalyItem[];
  payrollBreakdown?: DeterministicMathResult['payrollBreakdown'];
  recommendedCatalogPrice?: DeterministicMathResult['recommendedCatalogPrice'];
}

export interface MissionDeliverable {
  id: string;
  title: string;
  kind?: 'image' | 'video' | 'copy' | 'audio';
  format?: 'copy' | 'visual' | 'video' | 'audio' | 'table' | 'checklist';
  content?: string;
  textContent?: string;
  signedUrl?: string;
  previewImageUrl?: string;
  aspectRatio?: '1:1' | '4:5' | '9:16' | string;
  metaLine?: string;
}

export interface ActiveMissionRun {
  runId: string;
  formulaId: string;
  formulaLabel: string;
  pillar?: WorkspacePillar;
  phase: MissionRunPhase;
  narrativeStage: string;
  progressPct: number;
  deterministic: DeterministicSnapshot | null;
  deliverables: MissionDeliverable[];
  streamedPreview?: string;
  inputs?: Record<string, unknown>;
  boundEntityId?: string;
  isMinimized: boolean;
  startedAt: number;
  completedAt?: number;
  errorMessage?: string;
  autoRecovered?: boolean;
  actionAppliedMessage?: string;
}

export type MissionSseEvent =
  | {
      type: 'stage';
      phase: MissionRunPhase;
      narrativeStage: string;
      progressPct: number;
    }
  | {
      type: 'chunk';
      text: string;
      progressPct?: number;
    }
  | {
      type: 'deliverable';
      item: MissionDeliverable;
      progressPct: number;
    }
  | {
      type: 'completed';
      narrativeStage: string;
      completedAt?: number;
      deliverables?: MissionDeliverable[];
    }
  | {
      type: 'failed';
      code?: string;
      message: string;
      autoRecovered: boolean;
    };

export interface BoundContextPreviewItem {
  label: string;
  value: string;
  source: string;
  tone?: SemanticTone;
}

export interface ResolvedFormulaContract {
  formula_id: string;
  version: string;
  pillar: WorkspacePillar;
  trigger_button: {
    label: string;
    subtitle: string;
    category: string;
    estimated_seconds: number;
    user_inputs: FormulaInputField[];
  };
  bound_context_preview: BoundContextPreviewItem[];
  output_contract: {
    expected_media_slots?: number;
    expected_aspect_ratio?: '1:1' | '4:5' | '9:16';
  };
  outcome_summary: string;
  estimated_duration: string;
  output_aspect_ratio: MasterFormulaContract['outputAspectRatio'];
  data_sources: string[];
}

export interface StartMissionPayload {
  formula: ResolvedFormulaContract;
  inputs: Record<string, unknown>;
  boundEntityId?: string;
}

// ============================================================================
// OPERATIONAL ENTITIES ACROSS PULSE, PEOPLE, VAULT & STUDIO
// ============================================================================

export interface BrandDna {
  businessName: string;
  vertical: string;
  activeBranch: string;
  branches: string[];
  paletteHex: string[];
  toneOfVoice: string;
  targetAudience: string;
}

export interface HppBreakdown {
  materials: number;
  packaging: number;
  overhead: number;
  channelFee: number;
}

export type StockVelocityStatus = 'Fast' | 'Stabil' | 'Mengendap';

export interface CatalogItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  sellingPrice: number;
  hppBreakdown: HppBreakdown;
  stockUnits: number;
  daysIdle: number;
  stockStatus: StockVelocityStatus;
  bomNote: string;
  variants: string[];
  thumbnailUrl?: string;
}

export interface VaultTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  coa: string;
  type: 'IN' | 'OUT';
  amount: number;
  benchmarkLimit?: number;
  source?: 'MANUAL' | 'PAYROLL' | 'PROMO';
}

export interface StaffAttendanceDay {
  day: string;
  status: 'Hadir' | 'Terlambat' | 'Izin' | 'Off';
  hours: number;
}

export interface StaffMember {
  id: string;
  name: string;
  role: string;
  department: string;
  attendanceToday: 'Hadir' | 'Terlambat' | 'Izin';
  attendance7d: StaffAttendanceDay[];
  productivityScore: number;
  overtimeHours: number;
  baseSalary: number;
  commission: number;
  deductions: number;
  kpiNote: string;
  oneOnOneNote: string;
}

export type PayrollRunStatus = 'DRAFT' | 'APPROVED' | 'POSTED';

export interface PayrollRunRecord {
  id: string;
  periodLabel: string;
  daysUntilPayday: number;
  attendanceCompletenessPct: number;
  status: PayrollRunStatus;
  totalNetPay: number;
  totalOvertimePay: number;
  staffCount: number;
  postedAt?: string;
  vaultTxId?: string;
}

export interface StudioCampaignAsset {
  id: string;
  campaignName: string;
  title: string;
  format: StudioAssetFormat;
  aspectRatio: string;
  createdAt: string;
  summary: string;
  contentBody: string;
  imageUrl?: string;
  formulaId: string;
}

export interface PulseSignal {
  id: string;
  title: string;
  causeEffect: string;
  tone: SemanticTone;
  formulaId: string;
  actionLabel: string;
  boundEntityId?: string;
}

export type ContextualDrawerPayload =
  | { type: 'slow_skus' }
  | { type: 'catalog_item'; itemId: string }
  | { type: 'cashflow_health' }
  | { type: 'payroll_readiness' };

export interface WorkspaceOperationalState {
  preset: PackagePreset;
  maturityStage: MaturityStage;
  brandDna: BrandDna;
  cashBalance: number;
  monthlyNetMarginPct: number;
  benchmarkMarginPct: number;
  catalogItems: CatalogItem[];
  transactions: VaultTransaction[];
  staff: StaffMember[];
  payrollRun: PayrollRunRecord;
  studioAssets: StudioCampaignAsset[];
  snoozedSignals: Record<string, number>; // signalId -> epoch ms
}
