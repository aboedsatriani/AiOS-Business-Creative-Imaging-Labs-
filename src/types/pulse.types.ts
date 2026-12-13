import type { SemanticTone } from './formula-ui.types';

export interface DrawerDetailRow {
  id: string;
  primary: string;
  secondary: string;
  metric: string;
  tone?: SemanticTone;
  thumbnailUrl?: string;
  thumbnailAlt?: string;
}

export interface ContextualDrawerPayload {
  id: string;
  eyebrow: string;
  title: string;
  summary: string;
  highlightMetric?: {
    label: string;
    value: string;
    tone: SemanticTone;
  };
  rows: DrawerDetailRow[];
  escalateFormula?: {
    formulaId: string;
    buttonLabel: string;
    helperText: string;
  };
  secondaryFormula?: {
    formulaId: string;
    buttonLabel: string;
  };
}

export interface InlineMetricData {
  id: string;
  label: string; // Teks yang tampil di dalam kalimat, mis. "28,4%" atau "3 produk mengendap"
  hoverPreview: string; // Pratinjau 1 baris saat hover
  tone: SemanticTone;
  drawer: ContextualDrawerPayload;
}

export type NarrativeSegment =
  | { type: 'text'; content: string }
  | { type: 'metric'; metric: InlineMetricData };

export interface NarrativeParagraph {
  id: string;
  pillarLabel: string; // mis. "Tim & Operasional", "Arus Kas & Profit"
  segments: NarrativeSegment[];
}

export interface EphemeralSignalItem {
  id: string;
  eventKey: string; // mis. "inventory.slow_moving_detected"
  pillarTag: string;
  tone: SemanticTone;
  headline: string;
  causeEffect: string;
  formulaId: string;
  actionLabel: string;
  detailDrawer?: ContextualDrawerPayload;
}

export interface GuidedMissionItem {
  id: string;
  title: string;
  impactNote: string;
  formulaId: string;
  estimatedSeconds: number;
  tone: SemanticTone;
}

export interface RevenueCompositionSegment {
  id: string;
  label: string;
  sharePct: number;
  nominalLabel: string;
  sublabel: string;
  color: string;
  glowColor: string;
  drawer: ContextualDrawerPayload;
}

export interface StudioShowcaseCard {
  id: string;
  title: string;
  subtitle: string;
  ratioLabel: '4:5' | '9:16' | '16:9';
  imageUrl: string;
  formulaId: string;
}

export interface PulseMarqueeFormulaItem {
  id: string;
  label: string;
  category: string;
  tone: 'mint' | 'cyan' | 'gold' | 'coral';
  formulaId: string;
}

export interface PulseStockPrioritySku {
  id: string;
  sku: string;
  name: string;
  stockUnits: number;
  daysIdle: number;
  status: 'Fast' | 'Stabil' | 'Mengendap';
  marginPct: number;
  tiedCapitalLabel: string;
  healthPct: number;
  thumbnailUrl?: string;
}

export interface PulseTeamSnapshot {
  totalStaff: number;
  presentCount: number;
  lateOrLeaveCount: number;
  attendancePct: number;
  avgProductivityScore: number;
  totalOvertimeHours: number;
  payrollPeriodLabel: string;
  payrollStatus: 'DRAFT' | 'APPROVED' | 'POSTED';
  daysUntilPayday: number;
  totalNetPayLabel: string;
  drawer: ContextualDrawerPayload;
}

export interface PulseSnapshot {
  workspaceName: string;
  sectorLabel: string;
  formattedDate: string;
  greeting: string;
  maturityStage: 'SETUP' | 'OPERATE' | 'OPTIMIZE' | 'SCALE';
  dnaCompletenessPct: number;
  monthlyRevenueLabel?: string;
  netMarginPctLabel?: string;
  paragraphs: NarrativeParagraph[];
  revenueComposition?: RevenueCompositionSegment[];
  cashflowTrend?: Array<{
    dateKey: string;
    label: string;
    inflow: number;
    outflow: number;
    net: number;
  }>;
  stockComposition?: RevenueCompositionSegment[];
  stockPrioritySkus?: PulseStockPrioritySku[];
  totalStockCapitalLabel?: string;
  teamPulse?: PulseTeamSnapshot;
  studioShowcase?: StudioShowcaseCard[];
  signals: EphemeralSignalItem[]; // Maksimal 3 sinyal aktif
  marqueeItems?: PulseMarqueeFormulaItem[];
  guidedMissions: GuidedMissionItem[];
}

