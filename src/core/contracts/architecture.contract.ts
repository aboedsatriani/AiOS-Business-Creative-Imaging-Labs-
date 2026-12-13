// ============================================================================
// Creative Imaging Labs™ — Locked Core Architecture Contracts
// Single Source of Truth shared between AI Studio UI & Antigravity Backend/VPS
// ============================================================================

export type SubscriptionTier = 'SOLO' | 'TEAM' | 'SCALE';
export type WorkspaceRole = 'OWNER' | 'FINANCE' | 'CREATIVE' | 'STAFF';
export type BusinessSector = 'fnb' | 'retail' | 'service' | 'creator';

// ----------------------------------------------------------------------------
// 1. Kontrak Double-Entry Accounting (Wajib Seimbang: Sum Debit == Sum Credit)
// ----------------------------------------------------------------------------
export type JournalTaxCode = 'NON_TAX' | 'PPN_11' | 'PPH_FINAL_05' | 'PPH_21';

export type JournalSourceModule =
  | 'MANUAL'
  | 'POS_SALE'
  | 'INVENTORY_PO'
  | 'PAYROLL'
  | 'SETTLEMENT_SYNC'
  | 'REVERSAL';

export interface JournalLineInput {
  accountCode: string;
  debitIdr: number;
  creditIdr: number;
  taxCode?: JournalTaxCode;
  memo?: string;
}

export interface BalancedJournalDraft {
  workspaceId: string;
  branchId?: string;
  entryDate: string; // YYYY-MM-DD
  sourceModule: JournalSourceModule;
  sourceId?: string;
  description: string;
  lines: JournalLineInput[];
}

export interface JournalBalanceValidationResult {
  valid: boolean;
  totalDebitIdr: number;
  totalCreditIdr: number;
  imbalanceIdr: number;
  reason?: string;
}

/**
 * Pure deterministic validator enforcing Double-Entry Accounting balance:
 * - Minimum 2 journal lines
 * - Every line has non-negative finite debit/credit and cannot have both > 0
 * - Sum(debitIdr) === Sum(creditIdr) and > 0
 */
export function validateBalancedJournalDraft(
  draft: BalancedJournalDraft,
): JournalBalanceValidationResult {
  if (!draft.workspaceId || !draft.workspaceId.trim()) {
    return {
      valid: false,
      totalDebitIdr: 0,
      totalCreditIdr: 0,
      imbalanceIdr: 0,
      reason: 'workspaceId wajib diisi.',
    };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.entryDate)) {
    return {
      valid: false,
      totalDebitIdr: 0,
      totalCreditIdr: 0,
      imbalanceIdr: 0,
      reason: 'entryDate harus berformat YYYY-MM-DD.',
    };
  }

  if (!Array.isArray(draft.lines) || draft.lines.length < 2) {
    return {
      valid: false,
      totalDebitIdr: 0,
      totalCreditIdr: 0,
      imbalanceIdr: 0,
      reason: 'Jurnal double-entry wajib memiliki minimal 2 baris (Debit & Kredit).',
    };
  }

  let totalDebitIdr = 0;
  let totalCreditIdr = 0;

  for (let i = 0; i < draft.lines.length; i += 1) {
    const line = draft.lines[i];
    if (!line.accountCode || !line.accountCode.trim()) {
      return {
        valid: false,
        totalDebitIdr,
        totalCreditIdr,
        imbalanceIdr: totalDebitIdr - totalCreditIdr,
        reason: `Baris #${i + 1} tidak memiliki accountCode.`,
      };
    }
    if (
      !Number.isFinite(line.debitIdr) ||
      !Number.isFinite(line.creditIdr) ||
      line.debitIdr < 0 ||
      line.creditIdr < 0
    ) {
      return {
        valid: false,
        totalDebitIdr,
        totalCreditIdr,
        imbalanceIdr: totalDebitIdr - totalCreditIdr,
        reason: `Baris #${i + 1} memiliki nominal negatif atau tidak valid.`,
      };
    }
    if (line.debitIdr > 0 && line.creditIdr > 0) {
      return {
        valid: false,
        totalDebitIdr,
        totalCreditIdr,
        imbalanceIdr: totalDebitIdr - totalCreditIdr,
        reason: `Baris #${i + 1} tidak boleh mengisi Debit dan Kredit secara bersamaan.`,
      };
    }
    if (line.debitIdr === 0 && line.creditIdr === 0) {
      return {
        valid: false,
        totalDebitIdr,
        totalCreditIdr,
        imbalanceIdr: totalDebitIdr - totalCreditIdr,
        reason: `Baris #${i + 1} harus memiliki nilai Debit atau Kredit lebih dari 0.`,
      };
    }
    totalDebitIdr += Math.round(line.debitIdr);
    totalCreditIdr += Math.round(line.creditIdr);
  }

  const imbalanceIdr = totalDebitIdr - totalCreditIdr;
  if (totalDebitIdr <= 0 || imbalanceIdr !== 0) {
    return {
      valid: false,
      totalDebitIdr,
      totalCreditIdr,
      imbalanceIdr,
      reason: `Jurnal tidak seimbang: Total Debit (${totalDebitIdr}) != Total Kredit (${totalCreditIdr}).`,
    };
  }

  return {
    valid: true,
    totalDebitIdr,
    totalCreditIdr,
    imbalanceIdr: 0,
  };
}

// ----------------------------------------------------------------------------
// 2. Kontrak Cross-Pillar Event Bus
// ----------------------------------------------------------------------------
export type CrossPillarEventName =
  | 'INVENTORY_SLOW_MOVING_DETECTED'
  | 'INVENTORY_LOW_STOCK_ALERT'
  | 'PAYROLL_PERIOD_POSTED'
  | 'ATTENDANCE_ANOMALY_FLAGGED'
  | 'CASHFLOW_BENCHMARK_EXCEEDED'
  | 'STUDIO_ASSET_PUBLISHED';

export interface CrossPillarEvent<TPayload = Record<string, unknown>> {
  eventId: string;
  workspaceId: string;
  branchId?: string;
  name: CrossPillarEventName;
  occurredAt: string;
  payload: TPayload;
}

export type CrossPillarEventHandler<TPayload = Record<string, unknown>> = (
  event: CrossPillarEvent<TPayload>,
) => Promise<void> | void;

// ----------------------------------------------------------------------------
// 3. Kontrak Multi-Modal Provider Plugin (Image, Video, Audio, LLM)
// ----------------------------------------------------------------------------
export type ModalityKind = 'llm_json' | 'image' | 'video' | 'audio';

export interface MediaPluginResult {
  modality: ModalityKind;
  providerSlug: string;
  buffer?: Buffer;
  mimeType?: string;
  extension?: string;
  structuredData?: Record<string, unknown>;
  latencyMs: number;
}

export interface MultiModalPluginAdapter {
  readonly providerSlug: string;
  readonly modality: ModalityKind;
  execute(params: Record<string, unknown>): Promise<MediaPluginResult>;
}

// ----------------------------------------------------------------------------
// 4. Kontrak Queue Lane (BullMQ + Redis Worker Routing)
// ----------------------------------------------------------------------------
export type WorkerQueueLane = 'fast-text' | 'studio-image' | 'heavy-media';

export interface FormulaWorkerJobPayload {
  runId: string;
  workspaceId: string;
  userId: string;
  formulaId: string;
  lane: WorkerQueueLane;
  inputs: Record<string, unknown>;
  requestedAt: string;
}
