import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  calculateStaffNetPay,
  calculateStaffOvertimePay,
  createInitialWorkspaceState,
  derivePulseSignals,
  getCatalogItemMarginPct,
} from '../data/masterFormulaRegistry';
import type {
  CatalogItem,
  ContextualDrawerPayload,
  MaturityStage,
  PackagePreset,
  PayrollRunRecord,
  PayrollRunStatus,
  PulseSignal,
  StaffMember,
  StudioCampaignAsset,
  VaultTransaction,
  WorkspaceOperationalState,
} from '../types/formula-ui.types';

export interface ProvisionedWorkspaceUpdate {
  businessName: string;
  sectorLabel: string;
  packagePreset: PackagePreset;
  minMarginPct: number;
  toneOfVoice: string;
  activeBranch: string;
  branches: string[];
  salesChannels?: string[];
}

export interface FinancialAccountOption {
  id: string;
  code: string;
  name: string;
  account_type: 'REVENUE' | 'COGS' | 'OPEX' | 'PAYROLL' | 'ASSET';
  benchmark_max_pct_of_revenue: number | null;
  monthly_budget_idr: number | null;
}

interface WorkspaceDataContextValue {
  state: WorkspaceOperationalState;
  financialAccounts: FinancialAccountOption[];
  isHydrating: boolean;
  isDemoMode: boolean;
  pulseSignals: PulseSignal[];
  drawerPayload: ContextualDrawerPayload | null;
  syncStatusMessage: string | null;
  refreshWorkspaceData: () => Promise<void>;
  openDrawer: (payload: ContextualDrawerPayload) => void;
  closeDrawer: () => void;
  setPackagePreset: (preset: PackagePreset) => void;
  setActiveBranch: (branch: string) => void;
  setMaturityStage: (stage: MaturityStage) => void;
  applyProvisionedWorkspace: (update: ProvisionedWorkspaceUpdate) => void;
  snoozeSignal: (signalId: string) => void;
  restoreSnoozedSignals: () => void;
  addCashTransaction: (input: {
    title: string;
    coa: string;
    type: 'IN' | 'OUT';
    amount: number;
    date?: string;
    source?: 'MANUAL' | 'PAYROLL' | 'PROMO';
  }) => VaultTransaction;
  addCatalogItem: (input: {
    name: string;
    sku: string;
    category: string;
    sellingPrice: number;
    materialsCost: number;
    packagingCost?: number;
    stockUnits: number;
  }) => CatalogItem;
  updateCatalogPrice: (itemId: string, newPrice: number) => void;
  recordStockMovement: (input: {
    itemId: string;
    type: 'IN' | 'OUT' | 'ADJUSTMENT';
    quantity: number;
    reason?: string;
  }) => void;
  addStaffMember: (input: {
    name: string;
    role: string;
    department: string;
    baseSalary: number;
    overtimeHours?: number;
    attendanceToday?: 'Hadir' | 'Terlambat' | 'Izin';
    commission?: number;
    deductions?: number;
  }) => void;
  correctStaffShift: (staffId: string) => void;
  updatePayrollStatus: (
    nextStatus: PayrollRunStatus,
    totals?: { totalNetPay: number; totalOvertimePay: number },
  ) => void;
  saveStudioAsset: (
    asset: Omit<StudioCampaignAsset, 'id' | 'createdAt'>,
  ) => StudioCampaignAsset;
}

const WorkspaceDataContext = createContext<WorkspaceDataContextValue | null>(
  null,
);

function detectExplicitDemoMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('demo') === '1' || params.get('mode') === 'demo';
  } catch {
    return false;
  }
}

function createCleanLiveWorkspaceState(): WorkspaceOperationalState {
  const nowPeriod = new Date().toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });
  return {
    preset: 'GROWTH',
    maturityStage: 'RUNNING',
    brandDna: {
      businessName: 'Workspace Bisnis Anda',
      vertical: 'Operasional UMKM & Brand',
      activeBranch: 'Cabang Pusat',
      branches: ['Cabang Pusat'],
      paletteHex: ['#10182D', '#A8F0D6', '#F2C16B'],
      toneOfVoice: 'Tenang, editorial, terpercaya',
      targetAudience: 'Pelanggan setia dan pembeli berulang',
    },
    cashBalance: 0,
    monthlyNetMarginPct: 0,
    benchmarkMarginPct: 25,
    catalogItems: [],
    transactions: [],
    staff: [],
    payrollRun: {
      id: 'payroll_active',
      periodLabel: nowPeriod,
      daysUntilPayday: 5,
      attendanceCompletenessPct: 100,
      status: 'DRAFT',
      totalNetPay: 0,
      totalOvertimePay: 0,
      staffCount: 0,
    },
    studioAssets: [],
    snoozedSignals: {},
  };
}

function recalculateWeightedMargin(
  items: WorkspaceOperationalState['catalogItems'],
): number {
  if (items.length === 0) return 0;
  const avg =
    items.reduce((sum, item) => sum + getCatalogItemMarginPct(item), 0) /
    items.length;
  return Number(avg.toFixed(1));
}

export const WorkspaceDataProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const isDemoMode = useMemo(() => detectExplicitDemoMode(), []);
  const [state, setState] = useState<WorkspaceOperationalState>(() =>
    isDemoMode
      ? createInitialWorkspaceState()
      : createCleanLiveWorkspaceState(),
  );
  const [financialAccounts, setFinancialAccounts] = useState<
    FinancialAccountOption[]
  >([]);
  const [isHydrating, setIsHydrating] = useState<boolean>(() => !isDemoMode);
  const [drawerPayload, setDrawerPayload] =
    useState<ContextualDrawerPayload | null>(null);
  const [syncStatusMessage, setSyncStatusMessage] = useState<string | null>(
    null,
  );

  const refreshWorkspaceData = useCallback(async () => {
    if (isDemoMode) {
      setIsHydrating(false);
      return;
    }

    setIsHydrating(true);
    try {
      const [staffRes, cashflowRes, catalogRes, sessionRes] = await Promise.all(
        [
          fetch('/api/people/staff', {
            credentials: 'same-origin',
            cache: 'no-store',
          }),
          fetch('/api/vault/cashflow', {
            credentials: 'same-origin',
            cache: 'no-store',
          }),
          fetch('/api/vault/catalog', {
            credentials: 'same-origin',
            cache: 'no-store',
          }),
          fetch('/api/auth/session', {
            credentials: 'same-origin',
            cache: 'no-store',
          }).catch(() => null),
        ],
      );

      const staffJson = staffRes.ok
        ? ((await staffRes.json()) as {
            staff?: StaffMember[];
            payrollRun?: PayrollRunRecord;
          })
        : null;
      const cashflowJson = cashflowRes.ok
        ? ((await cashflowRes.json()) as {
            financialAccounts?: FinancialAccountOption[];
            transactions?: VaultTransaction[];
            cashBalance?: number;
            monthlyNetMarginPct?: number;
            benchmarkMarginPct?: number;
          })
        : null;
      const catalogJson = catalogRes.ok
        ? ((await catalogRes.json()) as {
            catalogItems?: CatalogItem[];
          })
        : null;
      const sessionJson =
        sessionRes && sessionRes.ok
          ? ((await sessionRes.json()) as {
              workspace?: {
                name?: string;
                sector_label?: string;
                package_preset?: PackagePreset;
                active_branch?: string;
                branches?: string[];
              } | null;
              dnaProfile?: {
                min_margin_pct?: number;
                tone_of_voice?: string;
              } | null;
            })
          : null;

      if (Array.isArray(cashflowJson?.financialAccounts)) {
        setFinancialAccounts(cashflowJson.financialAccounts);
      }

      setState((prev) => {
        const nextCatalog = Array.isArray(catalogJson?.catalogItems)
          ? catalogJson.catalogItems
          : prev.catalogItems;
        const nextTransactions = Array.isArray(cashflowJson?.transactions)
          ? cashflowJson.transactions
          : prev.transactions;
        const nextStaff = Array.isArray(staffJson?.staff)
          ? staffJson.staff
          : prev.staff;
        const nextPayroll = staffJson?.payrollRun ?? prev.payrollRun;

        const ws = sessionJson?.workspace;
        const dna = sessionJson?.dnaProfile;

        const nextMarginPct =
          typeof cashflowJson?.monthlyNetMarginPct === 'number' &&
          nextTransactions.length > 0
            ? cashflowJson.monthlyNetMarginPct
            : nextCatalog.length > 0
              ? recalculateWeightedMargin(nextCatalog)
              : 0;

        return {
          ...prev,
          preset: ws?.package_preset ?? prev.preset,
          brandDna: {
            ...prev.brandDna,
            businessName: ws?.name || prev.brandDna.businessName,
            vertical: ws?.sector_label || prev.brandDna.vertical,
            toneOfVoice: dna?.tone_of_voice || prev.brandDna.toneOfVoice,
            activeBranch: ws?.active_branch || prev.brandDna.activeBranch,
            branches:
              Array.isArray(ws?.branches) && ws.branches.length > 0
                ? ws.branches
                : prev.brandDna.branches,
          },
          cashBalance:
            typeof cashflowJson?.cashBalance === 'number'
              ? cashflowJson.cashBalance
              : prev.cashBalance,
          monthlyNetMarginPct: nextMarginPct,
          benchmarkMarginPct:
            typeof dna?.min_margin_pct === 'number'
              ? dna.min_margin_pct
              : typeof cashflowJson?.benchmarkMarginPct === 'number'
                ? cashflowJson.benchmarkMarginPct
                : prev.benchmarkMarginPct,
          catalogItems: nextCatalog,
          transactions: nextTransactions,
          staff: nextStaff,
          payrollRun: nextPayroll,
        };
      });
      setSyncStatusMessage(null);
    } catch {
      setSyncStatusMessage(
        'Koneksi sinkronisasi database tertunda. Silakan muat ulang sebentar lagi.',
      );
    } finally {
      setIsHydrating(false);
    }
  }, [isDemoMode]);

  useEffect(() => {
    void refreshWorkspaceData();
  }, [refreshWorkspaceData]);

  const pulseSignals = useMemo(() => derivePulseSignals(state), [state]);

  const openDrawer = useCallback((payload: ContextualDrawerPayload) => {
    setDrawerPayload(payload);
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawerPayload(null);
  }, []);

  const setPackagePreset = useCallback((preset: PackagePreset) => {
    setState((prev) => ({ ...prev, preset }));
  }, []);

  const setActiveBranch = useCallback((branch: string) => {
    setState((prev) => ({
      ...prev,
      brandDna: { ...prev.brandDna, activeBranch: branch },
    }));
  }, []);

  const setMaturityStage = useCallback((maturityStage: MaturityStage) => {
    setState((prev) => ({ ...prev, maturityStage }));
  }, []);

  const applyProvisionedWorkspace = useCallback(
    (update: ProvisionedWorkspaceUpdate) => {
      setState((prev) => ({
        ...prev,
        preset: update.packagePreset,
        benchmarkMarginPct: update.minMarginPct,
        brandDna: {
          ...prev.brandDna,
          businessName: update.businessName,
          vertical: update.sectorLabel,
          toneOfVoice: update.toneOfVoice,
          activeBranch: update.activeBranch,
          branches:
            update.branches.length > 0
              ? update.branches
              : [update.activeBranch],
        },
      }));
      void refreshWorkspaceData();
    },
    [refreshWorkspaceData],
  );

  const snoozeSignal = useCallback((signalId: string) => {
    const snoozeUntil = Date.now() + 24 * 60 * 60 * 1000;
    setState((prev) => ({
      ...prev,
      snoozedSignals: { ...prev.snoozedSignals, [signalId]: snoozeUntil },
    }));
  }, []);

  const restoreSnoozedSignals = useCallback(() => {
    setState((prev) => ({
      ...prev,
      snoozedSignals: {},
    }));
  }, []);

  const addCashTransaction = useCallback(
    (input: {
      title: string;
      coa: string;
      type: 'IN' | 'OUT';
      amount: number;
      date?: string;
      source?: 'MANUAL' | 'PAYROLL' | 'PROMO';
    }): VaultTransaction => {
      const optimisticTx: VaultTransaction = {
        id: `tx_pending_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        date: input.date ?? new Date().toISOString().slice(0, 10),
        title: input.title.trim(),
        coa: input.coa.trim(),
        type: input.type,
        amount: Math.max(0, Math.round(input.amount)),
        source: input.source ?? 'MANUAL',
      };

      setState((prev) => ({
        ...prev,
        cashBalance:
          prev.cashBalance +
          (optimisticTx.type === 'IN'
            ? optimisticTx.amount
            : -optimisticTx.amount),
        transactions: [optimisticTx, ...prev.transactions],
      }));

      if (!isDemoMode) {
        void fetch('/api/vault/cashflow', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: optimisticTx.title,
            coa: optimisticTx.coa,
            type: optimisticTx.type,
            amount: optimisticTx.amount,
            date: optimisticTx.date,
            source: optimisticTx.source,
          }),
        })
          .then(async (res) => {
            if (!res.ok) throw new Error('Gagal mencatat arus kas');
            const data = (await res.json()) as {
              transactions?: VaultTransaction[];
              cashBalance?: number;
              monthlyNetMarginPct?: number;
            };
            setState((prev) => ({
              ...prev,
              transactions: Array.isArray(data.transactions)
                ? data.transactions
                : prev.transactions,
              cashBalance:
                typeof data.cashBalance === 'number'
                  ? data.cashBalance
                  : prev.cashBalance,
              monthlyNetMarginPct:
                typeof data.monthlyNetMarginPct === 'number'
                  ? data.monthlyNetMarginPct
                  : prev.monthlyNetMarginPct,
            }));
            setSyncStatusMessage(null);
          })
          .catch(() => {
            setSyncStatusMessage(
              'Gagal menyimpan transaksi kas ke database. Silakan coba lagi.',
            );
          });
      }

      return optimisticTx;
    },
    [isDemoMode],
  );

  const addCatalogItem = useCallback(
    (input: {
      name: string;
      sku: string;
      category: string;
      sellingPrice: number;
      materialsCost: number;
      packagingCost?: number;
      stockUnits: number;
    }): CatalogItem => {
      const sellingPrice = Math.max(1_000, Math.round(input.sellingPrice));
      const materials = Math.max(0, Math.round(input.materialsCost));
      const packaging = Math.max(
        0,
        Math.round(input.packagingCost ?? Math.round(materials * 0.12)),
      );
      const overhead = Math.round(materials * 0.08);
      const channelFee = Math.round(sellingPrice * 0.05);

      const optimisticId = `sku_pending_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const optimisticItem: CatalogItem = {
        id: optimisticId,
        sku:
          input.sku.trim().toUpperCase() ||
          `SKU-${Date.now().toString().slice(-4)}`,
        name: input.name.trim(),
        category: input.category.trim() || 'Produk Utama',
        sellingPrice,
        hppBreakdown: {
          materials,
          packaging,
          overhead,
          channelFee,
        },
        stockUnits: Math.max(0, Math.round(input.stockUnits)),
        daysIdle: 1,
        stockStatus: 'Stabil',
        variants: ['Standar'],
        bomNote: `Ditambahkan melalui Vault Katalog (${input.category || 'Produk Utama'}).`,
      };

      setState((prev) => {
        const nextCatalog = [optimisticItem, ...prev.catalogItems];
        return {
          ...prev,
          catalogItems: nextCatalog,
          monthlyNetMarginPct:
            prev.transactions.length > 0
              ? prev.monthlyNetMarginPct
              : recalculateWeightedMargin(nextCatalog),
        };
      });

      if (!isDemoMode) {
        void fetch('/api/vault/catalog', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: optimisticItem.name,
            sku: optimisticItem.sku,
            category: optimisticItem.category,
            sellingPrice,
            materialsCost: materials,
            packagingCost: packaging,
            overheadCost: overhead,
            channelFee,
            stockUnits: optimisticItem.stockUnits,
          }),
        })
          .then(async (res) => {
            if (!res.ok) throw new Error('Gagal menyimpan SKU');
            const data = (await res.json()) as { item?: CatalogItem };
            if (data.item) {
              setState((prev) => {
                const nextCatalog = prev.catalogItems.map((it) =>
                  it.id === optimisticId ? data.item! : it,
                );
                return {
                  ...prev,
                  catalogItems: nextCatalog,
                  monthlyNetMarginPct:
                    prev.transactions.length > 0
                      ? prev.monthlyNetMarginPct
                      : recalculateWeightedMargin(nextCatalog),
                };
              });
            }
            setSyncStatusMessage(null);
          })
          .catch(() => {
            setSyncStatusMessage(
              'Gagal menyimpan SKU baru ke database. Periksa kode SKU tidak duplikat.',
            );
          });
      }

      return optimisticItem;
    },
    [isDemoMode],
  );

  const updateCatalogPrice = useCallback(
    (itemId: string, newPrice: number) => {
      const roundedPrice = Math.max(1_000, Math.round(newPrice));

      setState((prev) => {
        const nextCatalog = prev.catalogItems.map((item) =>
          item.id === itemId ? { ...item, sellingPrice: roundedPrice } : item,
        );
        return {
          ...prev,
          catalogItems: nextCatalog,
          monthlyNetMarginPct:
            prev.transactions.length > 0
              ? prev.monthlyNetMarginPct
              : recalculateWeightedMargin(nextCatalog),
        };
      });

      if (!isDemoMode) {
        void fetch('/api/vault/catalog', {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            itemId,
            sellingPrice: roundedPrice,
          }),
        })
          .then(async (res) => {
            if (!res.ok) throw new Error('Gagal memperbarui harga SKU');
            const data = (await res.json()) as { item?: CatalogItem };
            if (data.item) {
              setState((prev) => ({
                ...prev,
                catalogItems: prev.catalogItems.map((it) =>
                  it.id === itemId ? data.item! : it,
                ),
              }));
            }
            setSyncStatusMessage(null);
          })
          .catch(() => {
            setSyncStatusMessage(
              'Gagal memperbarui harga katalog di database.',
            );
          });
      }
    },
    [isDemoMode],
  );

  const recordStockMovement = useCallback(
    (input: {
      itemId: string;
      type: 'IN' | 'OUT' | 'ADJUSTMENT';
      quantity: number;
      reason?: string;
    }) => {
      const qty = Math.round(input.quantity);
      if (!Number.isFinite(qty) || qty === 0) return;

      const delta =
        input.type === 'OUT'
          ? -Math.abs(qty)
          : input.type === 'IN'
            ? Math.abs(qty)
            : qty;

      setState((prev) => ({
        ...prev,
        catalogItems: prev.catalogItems.map((item) =>
          item.id === input.itemId
            ? { ...item, stockUnits: Math.max(0, item.stockUnits + delta) }
            : item,
        ),
      }));

      if (!isDemoMode) {
        void fetch('/api/vault/catalog', {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            itemId: input.itemId,
            stockMovement: {
              type: input.type,
              quantity: qty,
              reason: input.reason,
            },
          }),
        })
          .then(async (res) => {
            if (!res.ok) throw new Error('Gagal mencatat mutasi stok');
            const data = (await res.json()) as { item?: CatalogItem };
            if (data.item) {
              setState((prev) => ({
                ...prev,
                catalogItems: prev.catalogItems.map((it) =>
                  it.id === input.itemId ? data.item! : it,
                ),
              }));
            }
            setSyncStatusMessage(null);
          })
          .catch(() => {
            setSyncStatusMessage('Gagal mencatat mutasi stok ke database.');
          });
      }
    },
    [isDemoMode],
  );

  const addStaffMember = useCallback(
    (input: {
      name: string;
      role: string;
      department: string;
      baseSalary: number;
      overtimeHours?: number;
      attendanceToday?: 'Hadir' | 'Terlambat' | 'Izin';
      commission?: number;
      deductions?: number;
    }) => {
      const optimisticId = `emp_pending_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const attendanceToday = input.attendanceToday ?? 'Hadir';
      const optimisticStaff: StaffMember = {
        id: optimisticId,
        name: input.name.trim(),
        role: input.role.trim(),
        department: input.department.trim() || 'Operasional',
        attendanceToday,
        attendance7d: [
          { day: 'Sen', status: 'Hadir', hours: 8 },
          { day: 'Sel', status: 'Hadir', hours: 8 },
          { day: 'Rab', status: 'Hadir', hours: 8 },
          { day: 'Kam', status: 'Hadir', hours: 8 },
          { day: 'Jum', status: 'Hadir', hours: 8 },
          { day: 'Sab', status: 'Off', hours: 0 },
          {
            day: 'Hari Ini',
            status: attendanceToday,
            hours: attendanceToday === 'Izin' ? 0 : 8,
          },
        ],
        productivityScore: 86,
        overtimeHours: Math.max(0, input.overtimeHours ?? 0),
        baseSalary: Math.max(0, Math.round(input.baseSalary)),
        commission: Math.max(0, Math.round(input.commission ?? 0)),
        deductions: Math.max(0, Math.round(input.deductions ?? 0)),
        kpiNote: `KPI aktif untuk peran ${input.role.trim()} (${input.department.trim() || 'Operasional'}).`,
        oneOnOneNote: 'Terdaftar di workspace operasional.',
      };

      setState((prev) => {
        const nextStaff = [...prev.staff, optimisticStaff];
        const nextTotalNet = nextStaff.reduce(
          (sum, m) => sum + calculateStaffNetPay(m),
          0,
        );
        const nextTotalOt = nextStaff.reduce(
          (sum, m) => sum + calculateStaffOvertimePay(m),
          0,
        );
        return {
          ...prev,
          staff: nextStaff,
          payrollRun: {
            ...prev.payrollRun,
            staffCount: nextStaff.length,
            totalNetPay:
              prev.payrollRun.status === 'POSTED'
                ? prev.payrollRun.totalNetPay
                : nextTotalNet,
            totalOvertimePay:
              prev.payrollRun.status === 'POSTED'
                ? prev.payrollRun.totalOvertimePay
                : nextTotalOt,
          },
        };
      });

      if (!isDemoMode) {
        void fetch('/api/people/staff', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        })
          .then(async (res) => {
            if (!res.ok) throw new Error('Gagal menyimpan staf baru');
            const data = (await res.json()) as {
              staff?: StaffMember;
              payrollRun?: PayrollRunRecord;
            };
            if (data.staff) {
              setState((prev) => ({
                ...prev,
                staff: prev.staff.map((m) =>
                  m.id === optimisticId ? data.staff! : m,
                ),
                payrollRun: data.payrollRun ?? prev.payrollRun,
              }));
            }
            setSyncStatusMessage(null);
          })
          .catch(() => {
            setSyncStatusMessage('Gagal menyimpan data staf ke database.');
          });
      }
    },
    [isDemoMode],
  );

  const correctStaffShift = useCallback(
    (staffId: string) => {
      setState((prev) => {
        const nextStaff = prev.staff.map((member) => {
          if (member.id !== staffId) return member;
          return {
            ...member,
            attendanceToday: 'Hadir' as const,
            deductions: Math.max(0, member.deductions - 90_000),
            productivityScore: Math.min(98, member.productivityScore + 3),
            oneOnOneNote: `${member.oneOnOneNote} (Koreksi shift disetujui hari ini.)`,
          };
        });

        const nextTotalNet = nextStaff.reduce(
          (sum, member) => sum + calculateStaffNetPay(member),
          0,
        );
        const nextTotalOt = nextStaff.reduce(
          (sum, member) => sum + calculateStaffOvertimePay(member),
          0,
        );

        return {
          ...prev,
          staff: nextStaff,
          payrollRun: {
            ...prev.payrollRun,
            totalNetPay:
              prev.payrollRun.status === 'POSTED'
                ? prev.payrollRun.totalNetPay
                : nextTotalNet,
            totalOvertimePay:
              prev.payrollRun.status === 'POSTED'
                ? prev.payrollRun.totalOvertimePay
                : nextTotalOt,
          },
        };
      });

      if (!isDemoMode) {
        void fetch('/api/people/attendance', {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            employeeId: staffId,
            status: 'Hadir',
            workedHours: 8,
            correctionNote: 'Koreksi shift disetujui hari ini.',
          }),
        })
          .then(async (res) => {
            if (!res.ok) throw new Error('Gagal menyimpan koreksi shift');
            const data = (await res.json()) as {
              staff?: StaffMember;
              payrollRun?: PayrollRunRecord;
            };
            if (data.staff) {
              setState((prev) => ({
                ...prev,
                staff: prev.staff.map((m) =>
                  m.id === staffId ? data.staff! : m,
                ),
                payrollRun: data.payrollRun ?? prev.payrollRun,
              }));
            }
            setSyncStatusMessage(null);
          })
          .catch(() => {
            setSyncStatusMessage('Gagal menyimpan koreksi absensi ke database.');
          });
      }
    },
    [isDemoMode],
  );

  const updatePayrollStatus = useCallback(
    (
      nextStatus: PayrollRunStatus,
      totals?: { totalNetPay: number; totalOvertimePay: number },
    ) => {
      setState((prev) => {
        if (prev.payrollRun.status === 'POSTED') {
          return prev;
        }

        const totalNetPay = totals?.totalNetPay ?? prev.payrollRun.totalNetPay;
        const totalOvertimePay =
          totals?.totalOvertimePay ?? prev.payrollRun.totalOvertimePay;

        const nowLabel = new Date().toLocaleString('id-ID', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        });

        let nextTransactions = prev.transactions;
        let nextCashBalance = prev.cashBalance;
        let vaultTxId = prev.payrollRun.vaultTxId;

        if (nextStatus === 'POSTED' && totalNetPay > 0) {
          vaultTxId = `tx_payroll_pending_${Date.now()}`;
          const postedTx: VaultTransaction = {
            id: vaultTxId,
            date: new Date().toISOString().slice(0, 10),
            title: `Payroll ${prev.payrollRun.periodLabel} (${prev.payrollRun.staffCount} Staf)`,
            coa: 'Beban Gaji & Lembur',
            type: 'OUT',
            amount: totalNetPay,
            source: 'PAYROLL',
          };
          nextTransactions = [postedTx, ...prev.transactions];
          nextCashBalance = prev.cashBalance - totalNetPay;
        }

        return {
          ...prev,
          cashBalance: nextCashBalance,
          transactions: nextTransactions,
          payrollRun: {
            ...prev.payrollRun,
            status: nextStatus,
            totalNetPay,
            totalOvertimePay,
            postedAt:
              nextStatus === 'POSTED' ? nowLabel : prev.payrollRun.postedAt,
            vaultTxId,
          },
        };
      });

      if (!isDemoMode) {
        void fetch('/api/people/payroll/commit', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: nextStatus,
            totalNetPay: totals?.totalNetPay,
            totalOvertimePay: totals?.totalOvertimePay,
          }),
        })
          .then(async (res) => {
            if (!res.ok) throw new Error('Gagal commit payroll');
            const data = (await res.json()) as {
              payrollRun?: PayrollRunRecord;
              postedTransaction?: VaultTransaction | null;
              cashBalance?: number;
              monthlyNetMarginPct?: number;
            };
            setState((prev) => {
              let nextTxs = prev.transactions;
              if (data.postedTransaction) {
                const withoutPending = prev.transactions.filter(
                  (t) =>
                    !t.id.startsWith('tx_payroll_pending_') &&
                    t.id !== data.postedTransaction!.id,
                );
                nextTxs = [data.postedTransaction, ...withoutPending];
              }
              return {
                ...prev,
                payrollRun: data.payrollRun ?? prev.payrollRun,
                transactions: nextTxs,
                cashBalance:
                  typeof data.cashBalance === 'number'
                    ? data.cashBalance
                    : prev.cashBalance,
                monthlyNetMarginPct:
                  typeof data.monthlyNetMarginPct === 'number'
                    ? data.monthlyNetMarginPct
                    : prev.monthlyNetMarginPct,
              };
            });
            setSyncStatusMessage(null);
          })
          .catch(() => {
            setSyncStatusMessage(
              'Gagal mengunci & memposting payroll ke buku kas.',
            );
          });
      }
    },
    [isDemoMode],
  );

  const saveStudioAsset = useCallback(
    (
      input: Omit<StudioCampaignAsset, 'id' | 'createdAt'>,
    ): StudioCampaignAsset => {
      const asset: StudioCampaignAsset = {
        ...input,
        id: `ast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: `Baru saja · ${new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        })}`,
      };

      setState((prev) => ({
        ...prev,
        studioAssets: [asset, ...prev.studioAssets],
      }));

      return asset;
    },
    [],
  );

  const value = useMemo<WorkspaceDataContextValue>(
    () => ({
      state,
      financialAccounts,
      isHydrating,
      isDemoMode,
      pulseSignals,
      drawerPayload,
      syncStatusMessage,
      refreshWorkspaceData,
      openDrawer,
      closeDrawer,
      setPackagePreset,
      setActiveBranch,
      setMaturityStage,
      applyProvisionedWorkspace,
      snoozeSignal,
      restoreSnoozedSignals,
      addCashTransaction,
      addCatalogItem,
      updateCatalogPrice,
      recordStockMovement,
      addStaffMember,
      correctStaffShift,
      updatePayrollStatus,
      saveStudioAsset,
    }),
    [
      state,
      financialAccounts,
      isHydrating,
      isDemoMode,
      pulseSignals,
      drawerPayload,
      syncStatusMessage,
      refreshWorkspaceData,
      openDrawer,
      closeDrawer,
      setPackagePreset,
      setActiveBranch,
      setMaturityStage,
      applyProvisionedWorkspace,
      snoozeSignal,
      restoreSnoozedSignals,
      addCashTransaction,
      addCatalogItem,
      updateCatalogPrice,
      recordStockMovement,
      addStaffMember,
      correctStaffShift,
      updatePayrollStatus,
      saveStudioAsset,
    ],
  );

  return (
    <WorkspaceDataContext.Provider value={value}>
      {children}
    </WorkspaceDataContext.Provider>
  );
};

export function useWorkspaceData(): WorkspaceDataContextValue {
  const ctx = useContext(WorkspaceDataContext);
  if (!ctx) {
    throw new Error(
      'useWorkspaceData must be used inside WorkspaceDataProvider',
    );
  }
  return ctx;
}
