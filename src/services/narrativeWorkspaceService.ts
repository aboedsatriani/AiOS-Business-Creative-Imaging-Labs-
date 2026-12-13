import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  MaturityStage,
  PackagePreset,
  PayrollRunRecord,
  StudioCampaignAsset,
  VaultTransaction,
} from '../types/formula-ui.types';

export interface NarrativeWorkspaceOverlay {
  preset?: PackagePreset;
  maturityStage?: MaturityStage;
  activeBranch?: string;
  snoozedSignals?: Record<string, number>;
  transactions: VaultTransaction[];
  catalogPriceOverrides: Record<string, number>;
  payrollRun?: Partial<PayrollRunRecord>;
  studioAssets: StudioCampaignAsset[];
}

function isValidPreset(value: unknown): value is PackagePreset {
  return value === 'SOLOPRENEUR' || value === 'GROWTH' || value === 'SCALE';
}

function isValidMaturity(value: unknown): value is MaturityStage {
  return value === 'SETUP' || value === 'RUNNING' || value === 'OPTIMIZING';
}

export async function loadNarrativeWorkspaceOverlay(
  uid: string,
): Promise<NarrativeWorkspaceOverlay> {
  const result: NarrativeWorkspaceOverlay = {
    transactions: [],
    catalogPriceOverrides: {},
    studioAssets: [],
  };

  // 1. Workspace preferences document
  try {
    const wsSnap = await getDoc(doc(db, 'narrative_workspaces', uid));
    if (wsSnap.exists()) {
      const data = wsSnap.data();
      if (isValidPreset(data.preset)) result.preset = data.preset;
      if (isValidMaturity(data.maturity_stage)) {
        result.maturityStage = data.maturity_stage;
      }
      if (typeof data.active_branch === 'string' && data.active_branch.trim()) {
        result.activeBranch = data.active_branch.trim();
      }
      if (data.snoozed_signals && typeof data.snoozed_signals === 'object') {
        const cleanSnooze: Record<string, number> = {};
        for (const [k, v] of Object.entries(
          data.snoozed_signals as Record<string, unknown>,
        )) {
          if (typeof v === 'number' && Number.isFinite(v)) {
            cleanSnooze[k] = v;
          }
        }
        result.snoozedSignals = cleanSnooze;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `narrative_workspaces/${uid}`);
  }

  // 2. User-recorded Vault ledger transactions (bounded limit 50)
  try {
    const ledgerQuery = query(
      collection(db, 'narrative_ledger'),
      where('user_id', '==', uid),
      limit(50),
    );
    const ledgerSnap = await getDocs(ledgerQuery);
    ledgerSnap.forEach((docSnap) => {
      const d = docSnap.data();
      if (
        typeof d.title === 'string' &&
        typeof d.coa === 'string' &&
        (d.type === 'IN' || d.type === 'OUT') &&
        typeof d.amount === 'number'
      ) {
        result.transactions.push({
          id: docSnap.id,
          date: typeof d.date === 'string' ? d.date : new Date().toISOString().slice(0, 10),
          title: d.title,
          coa: d.coa,
          type: d.type,
          amount: d.amount,
          benchmarkLimit:
            typeof d.benchmark_limit === 'number' ? d.benchmark_limit : undefined,
          source:
            d.source === 'PAYROLL' || d.source === 'PROMO' || d.source === 'MANUAL'
              ? d.source
              : 'MANUAL',
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'narrative_ledger');
  }

  // 3. Catalog price overrides (bounded limit 50)
  try {
    const catalogQuery = query(
      collection(db, 'narrative_catalog'),
      where('user_id', '==', uid),
      limit(50),
    );
    const catalogSnap = await getDocs(catalogQuery);
    catalogSnap.forEach((docSnap) => {
      const d = docSnap.data();
      if (typeof d.item_id === 'string' && typeof d.selling_price === 'number') {
        result.catalogPriceOverrides[d.item_id] = d.selling_price;
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'narrative_catalog');
  }

  // 4. Payroll run state (bounded limit 10)
  try {
    const payrollQuery = query(
      collection(db, 'narrative_payroll'),
      where('user_id', '==', uid),
      limit(10),
    );
    const payrollSnap = await getDocs(payrollQuery);
    payrollSnap.forEach((docSnap) => {
      const d = docSnap.data();
      if (
        d.status === 'DRAFT' ||
        d.status === 'APPROVED' ||
        d.status === 'POSTED'
      ) {
        result.payrollRun = {
          status: d.status,
          totalNetPay: typeof d.total_net_pay === 'number' ? d.total_net_pay : undefined,
          totalOvertimePay:
            typeof d.total_overtime_pay === 'number' ? d.total_overtime_pay : undefined,
          postedAt: typeof d.posted_at === 'string' ? d.posted_at : undefined,
          vaultTxId: typeof d.vault_tx_id === 'string' ? d.vault_tx_id : undefined,
        };
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'narrative_payroll');
  }

  // 5. Studio saved campaign assets (bounded limit 50)
  try {
    const assetQuery = query(
      collection(db, 'narrative_assets'),
      where('user_id', '==', uid),
      limit(50),
    );
    const assetSnap = await getDocs(assetQuery);
    assetSnap.forEach((docSnap) => {
      const d = docSnap.data();
      if (
        typeof d.title === 'string' &&
        typeof d.campaign_name === 'string' &&
        typeof d.content_body === 'string'
      ) {
        const format =
          d.format === 'Visual' ||
          d.format === 'Video' ||
          d.format === 'Audio' ||
          d.format === 'Copy & Kalender'
            ? d.format
            : 'Copy & Kalender';
        result.studioAssets.push({
          id: docSnap.id,
          campaignName: d.campaign_name,
          title: d.title,
          format,
          aspectRatio: typeof d.aspect_ratio === 'string' ? d.aspect_ratio : 'Dokumen',
          createdAt: typeof d.created_label === 'string' ? d.created_label : 'Baru saja',
          summary: typeof d.summary === 'string' ? d.summary : d.title,
          contentBody: d.content_body,
          imageUrl: typeof d.image_url === 'string' && d.image_url ? d.image_url : undefined,
          formulaId: typeof d.formula_id === 'string' ? d.formula_id : 'studio.paid_ads_kit',
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'narrative_assets');
  }

  return result;
}

export async function persistWorkspacePreferences(
  uid: string,
  prefs: {
    preset: PackagePreset;
    maturityStage: MaturityStage;
    activeBranch: string;
    snoozedSignals: Record<string, number>;
  },
): Promise<void> {
  const path = `narrative_workspaces/${uid}`;
  try {
    await setDoc(
      doc(db, 'narrative_workspaces', uid),
      {
        user_id: uid,
        preset: prefs.preset,
        maturity_stage: prefs.maturityStage,
        active_branch: prefs.activeBranch.slice(0, 80),
        snoozed_signals: prefs.snoozedSignals,
        updated_at: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function persistVaultTransaction(
  uid: string,
  tx: VaultTransaction,
): Promise<void> {
  const safeId = tx.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const path = `narrative_ledger/${safeId}`;
  try {
    await setDoc(doc(db, 'narrative_ledger', safeId), {
      user_id: uid,
      date: tx.date.slice(0, 16),
      title: tx.title.slice(0, 160),
      coa: tx.coa.slice(0, 80),
      type: tx.type,
      amount: Math.max(0, Math.round(tx.amount)),
      benchmark_limit:
        typeof tx.benchmarkLimit === 'number'
          ? Math.max(0, Math.round(tx.benchmarkLimit))
          : 0,
      source: tx.source ?? 'MANUAL',
      created_at: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistCatalogPriceOverride(
  uid: string,
  itemId: string,
  itemName: string,
  sellingPrice: number,
): Promise<void> {
  const docId = `${uid}_${itemId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  const path = `narrative_catalog/${docId}`;
  try {
    await setDoc(
      doc(db, 'narrative_catalog', docId),
      {
        user_id: uid,
        item_id: itemId.slice(0, 64),
        item_name: itemName.slice(0, 120),
        selling_price: Math.max(1_000, Math.round(sellingPrice)),
        updated_at: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function persistPayrollRunState(
  uid: string,
  payroll: PayrollRunRecord,
): Promise<void> {
  const docId = `${uid}_${payroll.id}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  const path = `narrative_payroll/${docId}`;
  try {
    await setDoc(
      doc(db, 'narrative_payroll', docId),
      {
        user_id: uid,
        period_label: payroll.periodLabel.slice(0, 64),
        status: payroll.status,
        total_net_pay: Math.max(0, Math.round(payroll.totalNetPay)),
        total_overtime_pay: Math.max(0, Math.round(payroll.totalOvertimePay)),
        staff_count: Math.max(1, Math.round(payroll.staffCount)),
        posted_at: (payroll.postedAt ?? '').slice(0, 48),
        vault_tx_id: (payroll.vaultTxId ?? '').slice(0, 64),
        updated_at: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function persistStudioCampaignAsset(
  uid: string,
  asset: StudioCampaignAsset,
): Promise<void> {
  const safeId = asset.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const path = `narrative_assets/${safeId}`;
  try {
    await setDoc(doc(db, 'narrative_assets', safeId), {
      user_id: uid,
      campaign_name: asset.campaignName.slice(0, 120),
      title: asset.title.slice(0, 160),
      format: asset.format,
      aspect_ratio: asset.aspectRatio.slice(0, 24),
      created_label: asset.createdAt.slice(0, 48),
      summary: asset.summary.slice(0, 320),
      content_body: asset.contentBody.slice(0, 4000),
      image_url: (asset.imageUrl ?? '').slice(0, 300),
      formula_id: asset.formulaId.slice(0, 80),
      created_at: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
