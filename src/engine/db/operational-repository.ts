import crypto from 'node:crypto';
import type {
  CatalogItem,
  PayrollRunRecord,
  PayrollRunStatus,
  StaffAttendanceDay,
  StaffMember,
  StockVelocityStatus,
  VaultTransaction,
} from '../../types/formula-ui.types.ts';

export interface DbFinancialAccountRow {
  id: string;
  workspace_id: string;
  code: string;
  name: string;
  account_type: 'REVENUE' | 'COGS' | 'OPEX' | 'PAYROLL' | 'ASSET';
  benchmark_max_pct_of_revenue: number | null;
  monthly_budget_idr: number | null;
}

export interface DbInventoryMovementRow {
  id: string;
  workspace_id: string;
  catalog_item_id: string;
  movement_type: 'IN' | 'OUT' | 'ADJUSTMENT';
  quantity_delta: number;
  stock_after: number;
  unit_cost_idr: number;
  reason: string;
  reference_id: string | null;
  created_at: string;
}

export interface DbAttendanceLogRow {
  id: string;
  workspace_id: string;
  employee_id: string;
  work_date: string;
  status: 'Hadir' | 'Terlambat' | 'Izin' | 'Off';
  worked_hours: number;
  overtime_hours: number;
  correction_note: string | null;
}

export interface CashflowSummaryResult {
  financialAccounts: DbFinancialAccountRow[];
  transactions: VaultTransaction[];
  cashBalance: number;
  totalIn: number;
  totalOut: number;
  monthlyNetMarginPct: number;
  benchmarkMarginPct: number;
}

export interface PeopleStateResult {
  staff: StaffMember[];
  payrollRun: PayrollRunRecord;
  attendanceLogs: DbAttendanceLogRow[];
}

export interface CatalogStateResult {
  catalogItems: CatalogItem[];
  inventoryMovements: DbInventoryMovementRow[];
}

export interface OperationalFormulaContextData {
  workspaceId: string;
  minProfitMarginPct: number;
  employees: Array<{
    id: string;
    name: string;
    role: string;
    department: string;
    baseSalary: number;
    overtimeHours: number;
    commission: number;
    deductions: number;
    attendanceToday: 'Hadir' | 'Terlambat' | 'Izin';
    productivityScore: number;
  }>;
  attendanceLogs: DbAttendanceLogRow[];
  cashflowLedger: Array<{
    id: string;
    date: string;
    title: string;
    coa: string;
    type: 'IN' | 'OUT';
    amount: number;
    benchmarkLimit?: number;
  }>;
  financialAccounts: DbFinancialAccountRow[];
  catalogItems: Array<{
    id: string;
    sku: string;
    name: string;
    category: string;
    priceIdr: number;
    unitHpp: number;
    packagingCostIdr: number;
    overheadCostIdr: number;
    channelFeeIdr: number;
    stockQty: number;
    daysIdle: number;
    stockStatus: StockVelocityStatus;
  }>;
}

interface WorkspaceOperationalBucket {
  workspaceId: string;
  sector: string;
  minMarginPct: number;
  seededDefaults: boolean;
  financialAccounts: DbFinancialAccountRow[];
  employees: StaffMember[];
  attendanceLogs: DbAttendanceLogRow[];
  payrollRun: PayrollRunRecord;
  transactions: VaultTransaction[];
  catalogItems: CatalogItem[];
  inventoryMovements: DbInventoryMovementRow[];
}

declare global {
  // eslint-disable-next-line no-var
  var __cilOperationalStore:
    | Map<string, WorkspaceOperationalBucket>
    | undefined;
}

function getLocalStore(): Map<string, WorkspaceOperationalBucket> {
  if (!globalThis.__cilOperationalStore) {
    globalThis.__cilOperationalStore = new Map();
  }
  return globalThis.__cilOperationalStore;
}

function currentPeriodLabel(): string {
  const now = new Date();
  return now.toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function buildDefaultCoaAccounts(
  workspaceId: string,
  sector: string,
): DbFinancialAccountRow[] {
  const normalized = (sector || 'retail').toLowerCase();
  const caps =
    normalized === 'fnb'
      ? { cogs: 35, marketing: 10, payroll: 24, ops: 14 }
      : normalized === 'fashion'
        ? { cogs: 32, marketing: 18, payroll: 20, ops: 12 }
        : normalized === 'beauty'
          ? { cogs: 28, marketing: 20, payroll: 22, ops: 12 }
          : normalized === 'services'
            ? { cogs: 15, marketing: 14, payroll: 35, ops: 14 }
            : { cogs: 40, marketing: 15, payroll: 20, ops: 12 };

  return [
    {
      id: crypto.randomUUID(),
      workspace_id: workspaceId,
      code: '4000',
      name: 'Pendapatan Produk',
      account_type: 'REVENUE',
      benchmark_max_pct_of_revenue: null,
      monthly_budget_idr: null,
    },
    {
      id: crypto.randomUUID(),
      workspace_id: workspaceId,
      code: '4100',
      name: 'Pendapatan B2B',
      account_type: 'REVENUE',
      benchmark_max_pct_of_revenue: null,
      monthly_budget_idr: null,
    },
    {
      id: crypto.randomUUID(),
      workspace_id: workspaceId,
      code: '5000',
      name: 'Bahan Baku & Kemasan',
      account_type: 'COGS',
      benchmark_max_pct_of_revenue: caps.cogs,
      monthly_budget_idr: 25_000_000,
    },
    {
      id: crypto.randomUUID(),
      workspace_id: workspaceId,
      code: '6100',
      name: 'Pemasaran & Iklan',
      account_type: 'OPEX',
      benchmark_max_pct_of_revenue: caps.marketing,
      monthly_budget_idr: 12_000_000,
    },
    {
      id: crypto.randomUUID(),
      workspace_id: workspaceId,
      code: '6200',
      name: 'Beban Gaji & Lembur',
      account_type: 'PAYROLL',
      benchmark_max_pct_of_revenue: caps.payroll,
      monthly_budget_idr: 45_000_000,
    },
    {
      id: crypto.randomUUID(),
      workspace_id: workspaceId,
      code: '6300',
      name: 'Logistik & Fulfilment',
      account_type: 'OPEX',
      benchmark_max_pct_of_revenue: 8,
      monthly_budget_idr: 8_000_000,
    },
    {
      id: crypto.randomUUID(),
      workspace_id: workspaceId,
      code: '6400',
      name: 'Operasional & Utilitas',
      account_type: 'OPEX',
      benchmark_max_pct_of_revenue: caps.ops,
      monthly_budget_idr: 10_000_000,
    },
  ];
}

export function calcStaffOvertimePay(staff: {
  baseSalary: number;
  overtimeHours: number;
}): number {
  const hourly = Math.round(staff.baseSalary / 173);
  return Math.round(staff.overtimeHours * hourly * 1.5);
}

export function calcStaffNetPay(staff: {
  baseSalary: number;
  overtimeHours: number;
  commission: number;
  deductions: number;
}): number {
  return Math.max(
    0,
    staff.baseSalary +
      calcStaffOvertimePay(staff) +
      staff.commission -
      staff.deductions,
  );
}

function build7dAttendance(
  todayStatus: 'Hadir' | 'Terlambat' | 'Izin',
  workedHours = 8,
): StaffAttendanceDay[] {
  return [
    { day: 'Sen', status: 'Hadir', hours: 8 },
    { day: 'Sel', status: 'Hadir', hours: 8 },
    { day: 'Rab', status: 'Hadir', hours: 8 },
    { day: 'Kam', status: 'Hadir', hours: 8 },
    { day: 'Jum', status: 'Hadir', hours: 8 },
    { day: 'Sab', status: 'Off', hours: 0 },
    {
      day: 'Hari Ini',
      status: todayStatus,
      hours: todayStatus === 'Izin' ? 0 : workedHours,
    },
  ];
}

function computeCashflowMetrics(
  transactions: VaultTransaction[],
  benchmarkMarginPct: number,
): {
  cashBalance: number;
  totalIn: number;
  totalOut: number;
  monthlyNetMarginPct: number;
} {
  let totalIn = 0;
  let totalOut = 0;
  for (const tx of transactions) {
    if (tx.type === 'IN') {
      totalIn += tx.amount;
    } else {
      totalOut += tx.amount;
    }
  }
  const cashBalance = totalIn - totalOut;
  const monthlyNetMarginPct =
    totalIn > 0
      ? Number((((totalIn - totalOut) / totalIn) * 100).toFixed(1))
      : 0;
  return {
    cashBalance,
    totalIn,
    totalOut,
    monthlyNetMarginPct:
      transactions.length === 0 ? 0 : monthlyNetMarginPct,
  };
}

function deriveStockStatus(
  stockUnits: number,
  daysIdle: number,
): StockVelocityStatus {
  if (daysIdle > 21 && stockUnits > 0) return 'Mengendap';
  if (daysIdle <= 5 && stockUnits > 0) return 'Fast';
  return 'Stabil';
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

/**
 * OperationalSupabaseRepository
 * Single Source of Truth untuk data operasional /people & /vault:
 * - Ketika SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY tersedia (dan workspaceId valid UUID),
 *   membaca & menulis langsung ke PostgreSQL Supabase via PostgREST + RPC atomik.
 * - Pada environment sandbox preview tanpa kredensial Supabase eksternal, memakai
 *   isolated server-side store per workspaceId yang persisten di proses Express lintas reload (F5).
 */
export class OperationalSupabaseRepository {
  private readonly supabaseUrl: string;
  private readonly serviceRoleKey: string;

  constructor(config?: { supabaseUrl?: string; serviceRoleKey?: string }) {
    this.supabaseUrl = (
      config?.supabaseUrl ??
      process.env.SUPABASE_URL ??
      process.env.NEXT_PUBLIC_SUPABASE_URL ??
      ''
    )
      .trim()
      .replace(/\/+$/, '');
    this.serviceRoleKey = (
      config?.serviceRoleKey ??
      process.env.SUPABASE_SERVICE_ROLE_KEY ??
      ''
    ).trim();
  }

  public isRemoteConfiguredFor(workspaceId: string): boolean {
    return (
      Boolean(this.supabaseUrl && this.serviceRoleKey) && isUuid(workspaceId)
    );
  }

  private async restRequest<T>(
    path: string,
    init?: RequestInit & { prefer?: string },
  ): Promise<T> {
    const headers = new Headers(init?.headers);
    headers.set('apikey', this.serviceRoleKey);
    headers.set('Authorization', `Bearer ${this.serviceRoleKey}`);
    headers.set('Content-Type', 'application/json');
    if (init?.prefer) {
      headers.set('Prefer', init.prefer);
    }

    const res = await fetch(`${this.supabaseUrl}/rest/v1/${path}`, {
      ...init,
      headers,
      signal: init?.signal ?? AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(
        `Supabase operational query gagal (${res.status}): ${errText.slice(0, 260)}`,
      );
    }

    if (res.status === 204) {
      return undefined as unknown as T;
    }

    const raw = await res.text();
    if (!raw) return undefined as unknown as T;
    return JSON.parse(raw) as T;
  }

  private getOrCreateBucket(
    workspaceId: string,
    sector = 'retail',
    minMarginPct = 25,
  ): WorkspaceOperationalBucket {
    const store = getLocalStore();
    const existing = store.get(workspaceId);
    if (existing) {
      return existing;
    }

    const bucket: WorkspaceOperationalBucket = {
      workspaceId,
      sector,
      minMarginPct,
      seededDefaults: true,
      financialAccounts: buildDefaultCoaAccounts(workspaceId, sector),
      employees: [],
      attendanceLogs: [],
      payrollRun: {
        id: crypto.randomUUID(),
        periodLabel: currentPeriodLabel(),
        daysUntilPayday: 5,
        attendanceCompletenessPct: 100,
        status: 'DRAFT',
        totalNetPay: 0,
        totalOvertimePay: 0,
        staffCount: 0,
      },
      transactions: [],
      catalogItems: [],
      inventoryMovements: [],
    };
    store.set(workspaceId, bucket);
    return bucket;
  }

  public async seedWorkspaceOperationalDefaults(
    workspaceId: string,
    sector = 'retail',
    minMarginPct = 25,
  ): Promise<{ seededAccounts: number }> {
    if (this.isRemoteConfiguredFor(workspaceId)) {
      const inserted = await this.restRequest<number>(
        'rpc/seed_workspace_operational_defaults',
        {
          method: 'POST',
          body: JSON.stringify({
            p_workspace_id: workspaceId,
            p_sector: sector,
          }),
        },
      );
      return { seededAccounts: Number(inserted ?? 0) };
    }

    const bucket = this.getOrCreateBucket(workspaceId, sector, minMarginPct);
    bucket.sector = sector;
    bucket.minMarginPct = minMarginPct;
    if (bucket.financialAccounts.length === 0) {
      bucket.financialAccounts = buildDefaultCoaAccounts(workspaceId, sector);
    }
    return { seededAccounts: bucket.financialAccounts.length };
  }

  // ==========================================================================
  // PEOPLE: STAFF, ATTENDANCE & PAYROLL COMMIT
  // ==========================================================================

  public async listPeopleState(
    workspaceId: string,
    sector = 'retail',
  ): Promise<PeopleStateResult> {
    if (this.isRemoteConfiguredFor(workspaceId)) {
      const encWs = encodeURIComponent(workspaceId);
      const [empRows, attRows, payrollRows] = await Promise.all([
        this.restRequest<
          Array<{
            id: string;
            full_name: string;
            role_title: string;
            department: string;
            base_salary: number;
            default_commission: number;
            default_deductions: number;
            overtime_hours: number;
            productivity_score: number;
            kpi_note: string;
            one_on_one_note: string;
          }>
        >(
          `employees?workspace_id=eq.${encWs}&is_active=eq.true&order=created_at.asc`,
        ),
        this.restRequest<DbAttendanceLogRow[]>(
          `attendance_logs?workspace_id=eq.${encWs}&order=work_date.desc&limit=200`,
        ),
        this.restRequest<
          Array<{
            id: string;
            period_label: string;
            status: PayrollRunStatus;
            staff_count: number;
            attendance_completeness_pct: number;
            days_until_payday: number;
            total_net_pay: number;
            total_overtime_pay: number;
            vault_tx_id: string | null;
            posted_at: string | null;
          }>
        >(
          `payroll_runs?workspace_id=eq.${encWs}&order=updated_at.desc&limit=1`,
        ),
      ]);

      const today = todayIsoDate();
      const staff: StaffMember[] = empRows.map((emp) => {
        const empAtt = attRows.filter((a) => a.employee_id === emp.id);
        const todayAtt = empAtt.find((a) => a.work_date === today);
        const todayStatus: 'Hadir' | 'Terlambat' | 'Izin' =
          todayAtt && todayAtt.status !== 'Off' ? todayAtt.status : 'Hadir';
        const worked = todayAtt ? Number(todayAtt.worked_hours) : 8;

        return {
          id: emp.id,
          name: emp.full_name,
          role: emp.role_title,
          department: emp.department,
          attendanceToday: todayStatus,
          attendance7d: build7dAttendance(todayStatus, worked),
          productivityScore: Number(emp.productivity_score),
          overtimeHours: Number(emp.overtime_hours),
          baseSalary: Number(emp.base_salary),
          commission: Number(emp.default_commission),
          deductions: Number(emp.default_deductions),
          kpiNote: emp.kpi_note || 'Target operasional harian terjaga.',
          oneOnOneNote:
            emp.one_on_one_note || 'Belum ada catatan 1-on-1 pekan ini.',
        };
      });

      const computedNet = staff.reduce(
        (sum, m) => sum + calcStaffNetPay(m),
        0,
      );
      const computedOt = staff.reduce(
        (sum, m) => sum + calcStaffOvertimePay(m),
        0,
      );
      const latestRun = payrollRows[0];

      const payrollRun: PayrollRunRecord = latestRun
        ? {
            id: latestRun.id,
            periodLabel: latestRun.period_label,
            daysUntilPayday: Number(latestRun.days_until_payday ?? 5),
            attendanceCompletenessPct: Number(
              latestRun.attendance_completeness_pct ?? 100,
            ),
            status: latestRun.status,
            totalNetPay:
              latestRun.status === 'POSTED'
                ? Number(latestRun.total_net_pay)
                : computedNet,
            totalOvertimePay:
              latestRun.status === 'POSTED'
                ? Number(latestRun.total_overtime_pay)
                : computedOt,
            staffCount: staff.length,
            postedAt: latestRun.posted_at ?? undefined,
            vaultTxId: latestRun.vault_tx_id ?? undefined,
          }
        : {
            id: crypto.randomUUID(),
            periodLabel: currentPeriodLabel(),
            daysUntilPayday: 5,
            attendanceCompletenessPct: staff.length > 0 ? 100 : 0,
            status: 'DRAFT',
            totalNetPay: computedNet,
            totalOvertimePay: computedOt,
            staffCount: staff.length,
          };

      return { staff, payrollRun, attendanceLogs: attRows };
    }

    const bucket = this.getOrCreateBucket(workspaceId, sector);
    if (bucket.payrollRun.status !== 'POSTED') {
      bucket.payrollRun = {
        ...bucket.payrollRun,
        staffCount: bucket.employees.length,
        totalNetPay: bucket.employees.reduce(
          (sum, m) => sum + calcStaffNetPay(m),
          0,
        ),
        totalOvertimePay: bucket.employees.reduce(
          (sum, m) => sum + calcStaffOvertimePay(m),
          0,
        ),
      };
    }

    return {
      staff: bucket.employees.map((e) => ({
        ...e,
        attendance7d: e.attendance7d.map((d) => ({ ...d })),
      })),
      payrollRun: { ...bucket.payrollRun },
      attendanceLogs: bucket.attendanceLogs.map((a) => ({ ...a })),
    };
  }

  public async upsertStaffMember(
    workspaceId: string,
    input: {
      id?: string;
      name: string;
      role: string;
      department: string;
      baseSalary: number;
      commission?: number;
      deductions?: number;
      overtimeHours?: number;
      attendanceToday?: 'Hadir' | 'Terlambat' | 'Izin';
      productivityScore?: number;
      kpiNote?: string;
      oneOnOneNote?: string;
    },
  ): Promise<{ staff: StaffMember; payrollRun: PayrollRunRecord }> {
    const cleanName = input.name.trim().slice(0, 120);
    const cleanRole = input.role.trim().slice(0, 100);
    const cleanDept = (input.department || 'Operasional').trim().slice(0, 80);
    const baseSalary = Math.max(0, Math.round(input.baseSalary));
    const commission = Math.max(0, Math.round(input.commission ?? 0));
    const deductions = Math.max(0, Math.round(input.deductions ?? 0));
    const overtimeHours = Math.max(0, Number((input.overtimeHours ?? 0).toFixed(2)));
    const attendanceToday = input.attendanceToday ?? 'Hadir';
    const productivityScore = Math.min(
      100,
      Math.max(0, Math.round(input.productivityScore ?? 86)),
    );
    const kpiNote =
      input.kpiNote?.trim().slice(0, 280) ||
      `KPI aktif untuk peran ${cleanRole} (${cleanDept}).`;
    const oneOnOneNote =
      input.oneOnOneNote?.trim().slice(0, 280) ||
      'Terdaftar di workspace operasional Supabase.';

    if (this.isRemoteConfiguredFor(workspaceId)) {
      const payload: Record<string, unknown> = {
        workspace_id: workspaceId,
        full_name: cleanName,
        role_title: cleanRole,
        department: cleanDept,
        base_salary: baseSalary,
        default_commission: commission,
        default_deductions: deductions,
        overtime_hours: overtimeHours,
        productivity_score: productivityScore,
        kpi_note: kpiNote,
        one_on_one_note: oneOnOneNote,
        updated_at: new Date().toISOString(),
      };
      if (input.id && isUuid(input.id)) {
        payload.id = input.id;
      }

      const rows = await this.restRequest<Array<{ id: string }>>('employees', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=representation',
        body: JSON.stringify(payload),
      });
      const employeeId = rows[0]?.id ?? crypto.randomUUID();

      await this.restRequest('attendance_logs?on_conflict=employee_id,work_date', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=minimal',
        body: JSON.stringify({
          workspace_id: workspaceId,
          employee_id: employeeId,
          work_date: todayIsoDate(),
          status: attendanceToday,
          worked_hours: attendanceToday === 'Izin' ? 0 : 8,
          overtime_hours: overtimeHours,
          updated_at: new Date().toISOString(),
        }),
      });

      const refreshed = await this.listPeopleState(workspaceId);
      const found = refreshed.staff.find((s) => s.id === employeeId);
      if (!found) {
        throw new Error('Staf baru gagal dibaca ulang dari database.');
      }
      return { staff: found, payrollRun: refreshed.payrollRun };
    }

    const bucket = this.getOrCreateBucket(workspaceId);
    const existingIdx = input.id
      ? bucket.employees.findIndex((m) => m.id === input.id)
      : -1;

    const staffId =
      existingIdx >= 0 ? bucket.employees[existingIdx].id : crypto.randomUUID();

    const record: StaffMember = {
      id: staffId,
      name: cleanName,
      role: cleanRole,
      department: cleanDept,
      attendanceToday,
      attendance7d: build7dAttendance(attendanceToday, 8),
      productivityScore,
      overtimeHours,
      baseSalary,
      commission,
      deductions,
      kpiNote,
      oneOnOneNote,
    };

    if (existingIdx >= 0) {
      bucket.employees[existingIdx] = record;
    } else {
      bucket.employees.push(record);
    }

    const today = todayIsoDate();
    const attIdx = bucket.attendanceLogs.findIndex(
      (a) => a.employee_id === staffId && a.work_date === today,
    );
    const attRow: DbAttendanceLogRow = {
      id: attIdx >= 0 ? bucket.attendanceLogs[attIdx].id : crypto.randomUUID(),
      workspace_id: workspaceId,
      employee_id: staffId,
      work_date: today,
      status: attendanceToday,
      worked_hours: attendanceToday === 'Izin' ? 0 : 8,
      overtime_hours: overtimeHours,
      correction_note: null,
    };
    if (attIdx >= 0) {
      bucket.attendanceLogs[attIdx] = attRow;
    } else {
      bucket.attendanceLogs.unshift(attRow);
    }

    if (bucket.payrollRun.status !== 'POSTED') {
      bucket.payrollRun = {
        ...bucket.payrollRun,
        staffCount: bucket.employees.length,
        totalNetPay: bucket.employees.reduce(
          (sum, m) => sum + calcStaffNetPay(m),
          0,
        ),
        totalOvertimePay: bucket.employees.reduce(
          (sum, m) => sum + calcStaffOvertimePay(m),
          0,
        ),
      };
    }

    return { staff: { ...record }, payrollRun: { ...bucket.payrollRun } };
  }

  public async correctAttendanceAndShift(
    workspaceId: string,
    actorUserId: string,
    input: {
      employeeId: string;
      status?: 'Hadir' | 'Terlambat' | 'Izin';
      workedHours?: number;
      overtimeHours?: number;
      correctionNote?: string;
      workDate?: string;
    },
  ): Promise<{ staff: StaffMember; payrollRun: PayrollRunRecord }> {
    const nextStatus = input.status ?? 'Hadir';
    const workDate = input.workDate?.trim() || todayIsoDate();
    const workedHours = Math.min(24, Math.max(0, input.workedHours ?? 8));
    const note =
      input.correctionNote?.trim().slice(0, 240) ||
      'Koreksi shift disetujui hari ini.';

    if (this.isRemoteConfiguredFor(workspaceId)) {
      const encWs = encodeURIComponent(workspaceId);
      const encEmp = encodeURIComponent(input.employeeId);
      const existing = await this.restRequest<
        Array<{
          id: string;
          default_deductions: number;
          productivity_score: number;
          overtime_hours: number;
          one_on_one_note: string;
        }>
      >(`employees?workspace_id=eq.${encWs}&id=eq.${encEmp}&limit=1`);

      const emp = existing[0];
      if (!emp) {
        throw new Error('Anggota staf tidak ditemukan di workspace ini.');
      }

      const nextDeductions = Math.max(0, Number(emp.default_deductions) - 90_000);
      const nextScore = Math.min(98, Number(emp.productivity_score) + 3);
      const nextOvertime =
        typeof input.overtimeHours === 'number'
          ? Math.max(0, input.overtimeHours)
          : Number(emp.overtime_hours);

      await Promise.all([
        this.restRequest(`employees?workspace_id=eq.${encWs}&id=eq.${encEmp}`, {
          method: 'PATCH',
          prefer: 'return=minimal',
          body: JSON.stringify({
            default_deductions: nextDeductions,
            productivity_score: nextScore,
            overtime_hours: nextOvertime,
            one_on_one_note: `${emp.one_on_one_note} (${note})`.slice(0, 480),
            updated_at: new Date().toISOString(),
          }),
        }),
        this.restRequest(
          'attendance_logs?on_conflict=employee_id,work_date',
          {
            method: 'POST',
            prefer: 'resolution=merge-duplicates,return=minimal',
            body: JSON.stringify({
              workspace_id: workspaceId,
              employee_id: input.employeeId,
              work_date: workDate,
              status: nextStatus,
              worked_hours: workedHours,
              overtime_hours: nextOvertime,
              correction_note: note,
              corrected_by: isUuid(actorUserId) ? actorUserId : null,
              updated_at: new Date().toISOString(),
            }),
          },
        ),
      ]);

      const refreshed = await this.listPeopleState(workspaceId);
      const updated = refreshed.staff.find((s) => s.id === input.employeeId);
      if (!updated) {
        throw new Error('Gagal memuat ulang status absensi staf.');
      }
      return { staff: updated, payrollRun: refreshed.payrollRun };
    }

    const bucket = this.getOrCreateBucket(workspaceId);
    const member = bucket.employees.find((m) => m.id === input.employeeId);
    if (!member) {
      throw new Error('Anggota staf tidak ditemukan di workspace ini.');
    }

    member.attendanceToday = nextStatus;
    member.deductions = Math.max(0, member.deductions - 90_000);
    member.productivityScore = Math.min(98, member.productivityScore + 3);
    if (typeof input.overtimeHours === 'number') {
      member.overtimeHours = Math.max(0, input.overtimeHours);
    }
    member.attendance7d = build7dAttendance(nextStatus, workedHours);
    if (!member.oneOnOneNote.includes(note)) {
      member.oneOnOneNote = `${member.oneOnOneNote} (${note})`.trim();
    }

    const attIdx = bucket.attendanceLogs.findIndex(
      (a) => a.employee_id === member.id && a.work_date === workDate,
    );
    const attRow: DbAttendanceLogRow = {
      id: attIdx >= 0 ? bucket.attendanceLogs[attIdx].id : crypto.randomUUID(),
      workspace_id: workspaceId,
      employee_id: member.id,
      work_date: workDate,
      status: nextStatus,
      worked_hours: workedHours,
      overtime_hours: member.overtimeHours,
      correction_note: note,
    };
    if (attIdx >= 0) {
      bucket.attendanceLogs[attIdx] = attRow;
    } else {
      bucket.attendanceLogs.unshift(attRow);
    }

    if (bucket.payrollRun.status !== 'POSTED') {
      bucket.payrollRun = {
        ...bucket.payrollRun,
        totalNetPay: bucket.employees.reduce(
          (sum, m) => sum + calcStaffNetPay(m),
          0,
        ),
        totalOvertimePay: bucket.employees.reduce(
          (sum, m) => sum + calcStaffOvertimePay(m),
          0,
        ),
      };
    }

    return { staff: { ...member }, payrollRun: { ...bucket.payrollRun } };
  }

  public async commitPayrollRun(
    workspaceId: string,
    actorUserId: string,
    input: {
      nextStatus: PayrollRunStatus;
      periodLabel?: string;
      totalNetPay?: number;
      totalOvertimePay?: number;
    },
  ): Promise<{
    payrollRun: PayrollRunRecord;
    postedTransaction: VaultTransaction | null;
    alreadyPosted: boolean;
  }> {
    const people = await this.listPeopleState(workspaceId);
    const periodLabel =
      input.periodLabel?.trim() || people.payrollRun.periodLabel;
    const computedNet =
      typeof input.totalNetPay === 'number' && input.totalNetPay >= 0
        ? Math.round(input.totalNetPay)
        : people.payrollRun.totalNetPay;
    const computedOt =
      typeof input.totalOvertimePay === 'number' && input.totalOvertimePay >= 0
        ? Math.round(input.totalOvertimePay)
        : people.payrollRun.totalOvertimePay;
    const staffCount = people.staff.length;

    if (this.isRemoteConfiguredFor(workspaceId)) {
      const rpcRows = await this.restRequest<
        Array<{
          payroll_run_id: string;
          status: PayrollRunStatus;
          vault_tx_id: string | null;
          posted_at: string | null;
          already_posted: boolean;
        }>
      >('rpc/commit_payroll_run_to_cashflow', {
        method: 'POST',
        body: JSON.stringify({
          p_workspace_id: workspaceId,
          p_period_label: periodLabel,
          p_next_status: input.nextStatus,
          p_staff_count: staffCount,
          p_attendance_completeness_pct:
            people.payrollRun.attendanceCompletenessPct || 100,
          p_total_net_pay: computedNet,
          p_total_overtime_pay: computedOt,
          p_actor_user_id: isUuid(actorUserId) ? actorUserId : null,
        }),
      });

      const res = rpcRows[0];
      const payrollRun: PayrollRunRecord = {
        id: res?.payroll_run_id ?? people.payrollRun.id,
        periodLabel,
        daysUntilPayday: people.payrollRun.daysUntilPayday,
        attendanceCompletenessPct:
          people.payrollRun.attendanceCompletenessPct || 100,
        status: res?.status ?? input.nextStatus,
        totalNetPay: computedNet,
        totalOvertimePay: computedOt,
        staffCount,
        postedAt: res?.posted_at ?? undefined,
        vaultTxId: res?.vault_tx_id ?? undefined,
      };

      let postedTransaction: VaultTransaction | null = null;
      if (
        !res?.already_posted &&
        input.nextStatus === 'POSTED' &&
        res?.vault_tx_id
      ) {
        postedTransaction = {
          id: res.vault_tx_id,
          date: todayIsoDate(),
          title: `Payroll ${periodLabel} (${staffCount} Staf)`,
          coa: 'Beban Gaji & Lembur',
          type: 'OUT',
          amount: computedNet,
          source: 'PAYROLL',
        };
      }

      return {
        payrollRun,
        postedTransaction,
        alreadyPosted: Boolean(res?.already_posted),
      };
    }

    const bucket = this.getOrCreateBucket(workspaceId);
    if (bucket.payrollRun.status === 'POSTED') {
      return {
        payrollRun: { ...bucket.payrollRun },
        postedTransaction: null,
        alreadyPosted: true,
      };
    }

    let postedTransaction: VaultTransaction | null = null;
    let vaultTxId = bucket.payrollRun.vaultTxId;
    let postedAt = bucket.payrollRun.postedAt;

    if (input.nextStatus === 'POSTED') {
      postedAt = new Date().toISOString();
      if (computedNet > 0) {
        vaultTxId = crypto.randomUUID();
        postedTransaction = {
          id: vaultTxId,
          date: todayIsoDate(),
          title: `Payroll ${periodLabel} (${staffCount} Staf)`,
          coa: 'Beban Gaji & Lembur',
          type: 'OUT',
          amount: computedNet,
          source: 'PAYROLL',
        };
        bucket.transactions.unshift(postedTransaction);
      }
    }

    bucket.payrollRun = {
      ...bucket.payrollRun,
      periodLabel,
      status: input.nextStatus,
      staffCount,
      totalNetPay: computedNet,
      totalOvertimePay: computedOt,
      postedAt,
      vaultTxId,
    };

    return {
      payrollRun: { ...bucket.payrollRun },
      postedTransaction,
      alreadyPosted: false,
    };
  }

  // ==========================================================================
  // VAULT: CASHFLOW LEDGER & COA
  // ==========================================================================

  public async getCashflowSummary(
    workspaceId: string,
    sector = 'retail',
    minMarginPct = 25,
  ): Promise<CashflowSummaryResult> {
    if (this.isRemoteConfiguredFor(workspaceId)) {
      const encWs = encodeURIComponent(workspaceId);
      const [accounts, ledgerRows] = await Promise.all([
        this.restRequest<DbFinancialAccountRow[]>(
          `financial_accounts?workspace_id=eq.${encWs}&is_active=eq.true&order=code.asc`,
        ),
        this.restRequest<
          Array<{
            id: string;
            tx_date: string;
            title: string;
            coa_name: string;
            direction: 'IN' | 'OUT';
            amount_idr: number;
            benchmark_limit_idr: number | null;
            source: 'MANUAL' | 'PAYROLL' | 'PROMO' | 'INVENTORY';
          }>
        >(
          `cashflow_ledger?workspace_id=eq.${encWs}&order=tx_date.desc,created_at.desc&limit=500`,
        ),
      ]);

      const transactions: VaultTransaction[] = ledgerRows.map((row) => ({
        id: row.id,
        date: row.tx_date,
        title: row.title,
        coa: row.coa_name,
        type: row.direction,
        amount: Number(row.amount_idr),
        benchmarkLimit:
          row.benchmark_limit_idr != null
            ? Number(row.benchmark_limit_idr)
            : undefined,
        source: row.source === 'INVENTORY' ? 'MANUAL' : row.source,
      }));

      const metrics = computeCashflowMetrics(transactions, minMarginPct);
      return {
        financialAccounts: accounts,
        transactions,
        ...metrics,
        benchmarkMarginPct: minMarginPct,
      };
    }

    const bucket = this.getOrCreateBucket(workspaceId, sector, minMarginPct);
    const metrics = computeCashflowMetrics(
      bucket.transactions,
      bucket.minMarginPct,
    );

    return {
      financialAccounts: bucket.financialAccounts.map((a) => ({ ...a })),
      transactions: bucket.transactions.map((t) => ({ ...t })),
      ...metrics,
      benchmarkMarginPct: bucket.minMarginPct,
    };
  }

  public async addCashflowEntry(
    workspaceId: string,
    actorUserId: string,
    input: {
      title: string;
      coa: string;
      type: 'IN' | 'OUT';
      amount: number;
      date?: string;
      source?: 'MANUAL' | 'PAYROLL' | 'PROMO';
    },
    sector = 'retail',
    minMarginPct = 25,
  ): Promise<{
    transaction: VaultTransaction;
    summary: CashflowSummaryResult;
  }> {
    const cleanTitle = input.title.trim().slice(0, 180);
    const cleanCoa = input.coa.trim().slice(0, 100);
    const amount = Math.max(1, Math.round(input.amount));
    const txDate = input.date?.trim() || todayIsoDate();
    const source = input.source ?? 'MANUAL';

    if (this.isRemoteConfiguredFor(workspaceId)) {
      const encWs = encodeURIComponent(workspaceId);
      const accounts = await this.restRequest<DbFinancialAccountRow[]>(
        `financial_accounts?workspace_id=eq.${encWs}&name=eq.${encodeURIComponent(cleanCoa)}&limit=1`,
      );
      const matchedAccount = accounts[0];
      const benchmarkLimit = matchedAccount?.monthly_budget_idr ?? null;

      const inserted = await this.restRequest<
        Array<{
          id: string;
          tx_date: string;
          title: string;
          coa_name: string;
          direction: 'IN' | 'OUT';
          amount_idr: number;
          benchmark_limit_idr: number | null;
          source: 'MANUAL' | 'PAYROLL' | 'PROMO';
        }>
      >('cashflow_ledger', {
        method: 'POST',
        prefer: 'return=representation',
        body: JSON.stringify({
          workspace_id: workspaceId,
          account_id: matchedAccount?.id ?? null,
          coa_name: cleanCoa,
          tx_date: txDate,
          title: cleanTitle,
          direction: input.type,
          amount_idr: amount,
          benchmark_limit_idr: benchmarkLimit,
          source,
          created_by: isUuid(actorUserId) ? actorUserId : null,
        }),
      });

      const row = inserted[0];
      const transaction: VaultTransaction = {
        id: row?.id ?? crypto.randomUUID(),
        date: row?.tx_date ?? txDate,
        title: row?.title ?? cleanTitle,
        coa: row?.coa_name ?? cleanCoa,
        type: row?.direction ?? input.type,
        amount: Number(row?.amount_idr ?? amount),
        benchmarkLimit:
          row?.benchmark_limit_idr != null
            ? Number(row.benchmark_limit_idr)
            : undefined,
        source: row?.source ?? source,
      };
      const summary = await this.getCashflowSummary(
        workspaceId,
        sector,
        minMarginPct,
      );
      return { transaction, summary };
    }

    const bucket = this.getOrCreateBucket(workspaceId, sector, minMarginPct);
    const matchedAccount = bucket.financialAccounts.find(
      (a) => a.name.toLowerCase() === cleanCoa.toLowerCase(),
    );

    const transaction: VaultTransaction = {
      id: crypto.randomUUID(),
      date: txDate,
      title: cleanTitle,
      coa: cleanCoa,
      type: input.type,
      amount,
      benchmarkLimit: matchedAccount?.monthly_budget_idr ?? undefined,
      source,
    };

    bucket.transactions.unshift(transaction);
    bucket.transactions.sort((a, b) => b.date.localeCompare(a.date));

    const summary = await this.getCashflowSummary(
      workspaceId,
      sector,
      minMarginPct,
    );
    return { transaction, summary };
  }

  // ==========================================================================
  // VAULT: CATALOG ITEMS & INVENTORY MOVEMENTS
  // ==========================================================================

  public async listCatalogState(
    workspaceId: string,
  ): Promise<CatalogStateResult> {
    if (this.isRemoteConfiguredFor(workspaceId)) {
      const encWs = encodeURIComponent(workspaceId);
      const [rows, movements] = await Promise.all([
        this.restRequest<
          Array<{
            id: string;
            sku: string;
            name: string;
            category: string;
            selling_price_idr: number;
            materials_cost_idr: number;
            packaging_cost_idr: number;
            overhead_cost_idr: number;
            channel_fee_idr: number;
            stock_units: number;
            days_idle: number;
            stock_status: StockVelocityStatus;
            bom_note: string;
            variants: string[] | null;
            thumbnail_url: string | null;
          }>
        >(
          `catalog_items?workspace_id=eq.${encWs}&is_active=eq.true&order=created_at.desc`,
        ),
        this.restRequest<DbInventoryMovementRow[]>(
          `inventory_movements?workspace_id=eq.${encWs}&order=created_at.desc&limit=100`,
        ),
      ]);

      const catalogItems: CatalogItem[] = rows.map((row) => ({
        id: row.id,
        sku: row.sku,
        name: row.name,
        category: row.category,
        sellingPrice: Number(row.selling_price_idr),
        hppBreakdown: {
          materials: Number(row.materials_cost_idr),
          packaging: Number(row.packaging_cost_idr),
          overhead: Number(row.overhead_cost_idr),
          channelFee: Number(row.channel_fee_idr),
        },
        stockUnits: Number(row.stock_units),
        daysIdle: Number(row.days_idle),
        stockStatus: row.stock_status,
        bomNote: row.bom_note,
        variants:
          Array.isArray(row.variants) && row.variants.length > 0
            ? row.variants
            : ['Standar'],
        thumbnailUrl: row.thumbnail_url ?? undefined,
      }));

      return { catalogItems, inventoryMovements: movements };
    }

    const bucket = this.getOrCreateBucket(workspaceId);
    return {
      catalogItems: bucket.catalogItems.map((i) => ({
        ...i,
        hppBreakdown: { ...i.hppBreakdown },
        variants: [...i.variants],
      })),
      inventoryMovements: bucket.inventoryMovements.map((m) => ({ ...m })),
    };
  }

  public async createCatalogItem(
    workspaceId: string,
    actorUserId: string,
    input: {
      name: string;
      sku?: string;
      category?: string;
      sellingPrice: number;
      materialsCost: number;
      packagingCost?: number;
      overheadCost?: number;
      channelFee?: number;
      stockUnits: number;
      daysIdle?: number;
      bomNote?: string;
    },
  ): Promise<{ item: CatalogItem; movement: DbInventoryMovementRow | null }> {
    const cleanName = input.name.trim().slice(0, 140);
    const cleanSku =
      input.sku?.trim().toUpperCase().slice(0, 48) ||
      `SKU-${Date.now().toString().slice(-5)}`;
    const cleanCategory =
      input.category?.trim().slice(0, 80) || 'Produk Utama';
    const sellingPrice = Math.max(1_000, Math.round(input.sellingPrice));
    const materials = Math.max(0, Math.round(input.materialsCost));
    const packaging = Math.max(
      0,
      Math.round(input.packagingCost ?? Math.round(materials * 0.12)),
    );
    const overhead = Math.max(
      0,
      Math.round(input.overheadCost ?? Math.round(materials * 0.08)),
    );
    const channelFee = Math.max(
      0,
      Math.round(input.channelFee ?? Math.round(sellingPrice * 0.05)),
    );
    const stockUnits = Math.max(0, Math.round(input.stockUnits));
    const daysIdle = Math.max(0, Math.round(input.daysIdle ?? 1));
    const stockStatus = deriveStockStatus(stockUnits, daysIdle);
    const bomNote =
      input.bomNote?.trim().slice(0, 280) ||
      `Ditambahkan melalui Vault Katalog (${cleanCategory}).`;

    if (this.isRemoteConfiguredFor(workspaceId)) {
      const inserted = await this.restRequest<Array<{ id: string }>>(
        'catalog_items',
        {
          method: 'POST',
          prefer: 'return=representation',
          body: JSON.stringify({
            workspace_id: workspaceId,
            sku: cleanSku,
            name: cleanName,
            category: cleanCategory,
            selling_price_idr: sellingPrice,
            materials_cost_idr: materials,
            packaging_cost_idr: packaging,
            overhead_cost_idr: overhead,
            channel_fee_idr: channelFee,
            stock_units: stockUnits,
            days_idle: daysIdle,
            stock_status: stockStatus,
            bom_note: bomNote,
            variants: ['Standar'],
          }),
        },
      );

      const itemId = inserted[0]?.id ?? crypto.randomUUID();
      let movement: DbInventoryMovementRow | null = null;

      if (stockUnits > 0) {
        const movRows = await this.restRequest<DbInventoryMovementRow[]>(
          'inventory_movements',
          {
            method: 'POST',
            prefer: 'return=representation',
            body: JSON.stringify({
              workspace_id: workspaceId,
              catalog_item_id: itemId,
              movement_type: 'IN',
              quantity_delta: stockUnits,
              stock_after: stockUnits,
              unit_cost_idr: materials + packaging + overhead,
              reason: 'Stok awal SKU baru',
              created_by: isUuid(actorUserId) ? actorUserId : null,
            }),
          },
        );
        movement = movRows[0] ?? null;
      }

      const item: CatalogItem = {
        id: itemId,
        sku: cleanSku,
        name: cleanName,
        category: cleanCategory,
        sellingPrice,
        hppBreakdown: { materials, packaging, overhead, channelFee },
        stockUnits,
        daysIdle,
        stockStatus,
        bomNote,
        variants: ['Standar'],
      };
      return { item, movement };
    }

    const bucket = this.getOrCreateBucket(workspaceId);
    if (
      bucket.catalogItems.some(
        (existing) => existing.sku.toLowerCase() === cleanSku.toLowerCase(),
      )
    ) {
      throw new Error(`Kode SKU "${cleanSku}" sudah terdaftar di katalog.`);
    }

    const item: CatalogItem = {
      id: crypto.randomUUID(),
      sku: cleanSku,
      name: cleanName,
      category: cleanCategory,
      sellingPrice,
      hppBreakdown: { materials, packaging, overhead, channelFee },
      stockUnits,
      daysIdle,
      stockStatus,
      bomNote,
      variants: ['Standar'],
    };
    bucket.catalogItems.unshift(item);

    let movement: DbInventoryMovementRow | null = null;
    if (stockUnits > 0) {
      movement = {
        id: crypto.randomUUID(),
        workspace_id: workspaceId,
        catalog_item_id: item.id,
        movement_type: 'IN',
        quantity_delta: stockUnits,
        stock_after: stockUnits,
        unit_cost_idr: materials + packaging + overhead,
        reason: 'Stok awal SKU baru',
        reference_id: null,
        created_at: new Date().toISOString(),
      };
      bucket.inventoryMovements.unshift(movement);
    }

    return { item: { ...item }, movement };
  }

  public async updateCatalogItem(
    workspaceId: string,
    actorUserId: string,
    input: {
      itemId: string;
      sellingPrice?: number;
      materialsCost?: number;
      packagingCost?: number;
      overheadCost?: number;
      channelFee?: number;
      daysIdle?: number;
      stockMovement?: {
        type: 'IN' | 'OUT' | 'ADJUSTMENT';
        quantity: number;
        reason?: string;
      };
    },
  ): Promise<{ item: CatalogItem; movement: DbInventoryMovementRow | null }> {
    if (this.isRemoteConfiguredFor(workspaceId)) {
      const encWs = encodeURIComponent(workspaceId);
      const encId = encodeURIComponent(input.itemId);
      const existingRows = await this.restRequest<
        Array<{
          id: string;
          sku: string;
          name: string;
          category: string;
          selling_price_idr: number;
          materials_cost_idr: number;
          packaging_cost_idr: number;
          overhead_cost_idr: number;
          channel_fee_idr: number;
          stock_units: number;
          days_idle: number;
          bom_note: string;
          variants: string[] | null;
          thumbnail_url: string | null;
        }>
      >(`catalog_items?workspace_id=eq.${encWs}&id=eq.${encId}&limit=1`);

      const current = existingRows[0];
      if (!current) {
        throw new Error('Produk katalog tidak ditemukan di workspace ini.');
      }

      const nextPrice =
        typeof input.sellingPrice === 'number'
          ? Math.max(1_000, Math.round(input.sellingPrice))
          : Number(current.selling_price_idr);
      const nextMaterials =
        typeof input.materialsCost === 'number'
          ? Math.max(0, Math.round(input.materialsCost))
          : Number(current.materials_cost_idr);
      const nextPackaging =
        typeof input.packagingCost === 'number'
          ? Math.max(0, Math.round(input.packagingCost))
          : Number(current.packaging_cost_idr);
      const nextOverhead =
        typeof input.overheadCost === 'number'
          ? Math.max(0, Math.round(input.overheadCost))
          : Number(current.overhead_cost_idr);
      const nextChannelFee =
        typeof input.channelFee === 'number'
          ? Math.max(0, Math.round(input.channelFee))
          : Number(current.channel_fee_idr);

      let nextStock = Number(current.stock_units);
      let nextDaysIdle =
        typeof input.daysIdle === 'number'
          ? Math.max(0, Math.round(input.daysIdle))
          : Number(current.days_idle);
      let movement: DbInventoryMovementRow | null = null;

      if (input.stockMovement) {
        const qty = Math.round(input.stockMovement.quantity);
        const delta =
          input.stockMovement.type === 'OUT'
            ? -Math.abs(qty)
            : input.stockMovement.type === 'IN'
              ? Math.abs(qty)
              : qty;
        nextStock = Math.max(0, nextStock + delta);
        if (input.stockMovement.type === 'OUT' && Math.abs(qty) > 0) {
          nextDaysIdle = 0;
        }

        const movRows = await this.restRequest<DbInventoryMovementRow[]>(
          'inventory_movements',
          {
            method: 'POST',
            prefer: 'return=representation',
            body: JSON.stringify({
              workspace_id: workspaceId,
              catalog_item_id: current.id,
              movement_type: input.stockMovement.type,
              quantity_delta: delta,
              stock_after: nextStock,
              unit_cost_idr: nextMaterials + nextPackaging + nextOverhead,
              reason:
                input.stockMovement.reason?.trim().slice(0, 200) ||
                `Mutasi stok ${input.stockMovement.type}`,
              created_by: isUuid(actorUserId) ? actorUserId : null,
            }),
          },
        );
        movement = movRows[0] ?? null;
      }

      const nextStatus = deriveStockStatus(nextStock, nextDaysIdle);

      await this.restRequest(
        `catalog_items?workspace_id=eq.${encWs}&id=eq.${encId}`,
        {
          method: 'PATCH',
          prefer: 'return=minimal',
          body: JSON.stringify({
            selling_price_idr: nextPrice,
            materials_cost_idr: nextMaterials,
            packaging_cost_idr: nextPackaging,
            overhead_cost_idr: nextOverhead,
            channel_fee_idr: nextChannelFee,
            stock_units: nextStock,
            days_idle: nextDaysIdle,
            stock_status: nextStatus,
            updated_at: new Date().toISOString(),
          }),
        },
      );

      const item: CatalogItem = {
        id: current.id,
        sku: current.sku,
        name: current.name,
        category: current.category,
        sellingPrice: nextPrice,
        hppBreakdown: {
          materials: nextMaterials,
          packaging: nextPackaging,
          overhead: nextOverhead,
          channelFee: nextChannelFee,
        },
        stockUnits: nextStock,
        daysIdle: nextDaysIdle,
        stockStatus: nextStatus,
        bomNote: current.bom_note,
        variants:
          Array.isArray(current.variants) && current.variants.length > 0
            ? current.variants
            : ['Standar'],
        thumbnailUrl: current.thumbnail_url ?? undefined,
      };
      return { item, movement };
    }

    const bucket = this.getOrCreateBucket(workspaceId);
    const target = bucket.catalogItems.find((i) => i.id === input.itemId);
    if (!target) {
      throw new Error('Produk katalog tidak ditemukan di workspace ini.');
    }

    if (typeof input.sellingPrice === 'number') {
      target.sellingPrice = Math.max(1_000, Math.round(input.sellingPrice));
    }
    if (typeof input.materialsCost === 'number') {
      target.hppBreakdown.materials = Math.max(
        0,
        Math.round(input.materialsCost),
      );
    }
    if (typeof input.packagingCost === 'number') {
      target.hppBreakdown.packaging = Math.max(
        0,
        Math.round(input.packagingCost),
      );
    }
    if (typeof input.overheadCost === 'number') {
      target.hppBreakdown.overhead = Math.max(
        0,
        Math.round(input.overheadCost),
      );
    }
    if (typeof input.channelFee === 'number') {
      target.hppBreakdown.channelFee = Math.max(
        0,
        Math.round(input.channelFee),
      );
    }
    if (typeof input.daysIdle === 'number') {
      target.daysIdle = Math.max(0, Math.round(input.daysIdle));
    }

    let movement: DbInventoryMovementRow | null = null;
    if (input.stockMovement) {
      const qty = Math.round(input.stockMovement.quantity);
      const delta =
        input.stockMovement.type === 'OUT'
          ? -Math.abs(qty)
          : input.stockMovement.type === 'IN'
            ? Math.abs(qty)
            : qty;
      target.stockUnits = Math.max(0, target.stockUnits + delta);
      if (input.stockMovement.type === 'OUT' && Math.abs(qty) > 0) {
        target.daysIdle = 0;
      }

      movement = {
        id: crypto.randomUUID(),
        workspace_id: workspaceId,
        catalog_item_id: target.id,
        movement_type: input.stockMovement.type,
        quantity_delta: delta,
        stock_after: target.stockUnits,
        unit_cost_idr:
          target.hppBreakdown.materials +
          target.hppBreakdown.packaging +
          target.hppBreakdown.overhead,
        reason:
          input.stockMovement.reason?.trim().slice(0, 200) ||
          `Mutasi stok ${input.stockMovement.type}`,
        reference_id: null,
        created_at: new Date().toISOString(),
      };
      bucket.inventoryMovements.unshift(movement);
    }

    target.stockStatus = deriveStockStatus(target.stockUnits, target.daysIdle);

    return {
      item: {
        ...target,
        hppBreakdown: { ...target.hppBreakdown },
        variants: [...target.variants],
      },
      movement,
    };
  }

  // ==========================================================================
  // FORMULA ENGINE REAL CONTEXT LOADER (NO HARDCODED MOCK PRODUCTS)
  // ==========================================================================

  public async loadOperationalFormulaContext(
    workspaceId: string,
    minMarginPct = 25,
  ): Promise<OperationalFormulaContextData> {
    const [people, cashflow, catalog] = await Promise.all([
      this.listPeopleState(workspaceId),
      this.getCashflowSummary(workspaceId, 'retail', minMarginPct),
      this.listCatalogState(workspaceId),
    ]);

    return {
      workspaceId,
      minProfitMarginPct: cashflow.benchmarkMarginPct,
      employees: people.staff.map((s) => ({
        id: s.id,
        name: s.name,
        role: s.role,
        department: s.department,
        baseSalary: s.baseSalary,
        overtimeHours: s.overtimeHours,
        commission: s.commission,
        deductions: s.deductions,
        attendanceToday: s.attendanceToday,
        productivityScore: s.productivityScore,
      })),
      attendanceLogs: people.attendanceLogs,
      cashflowLedger: cashflow.transactions.map((t) => ({
        id: t.id,
        date: t.date,
        title: t.title,
        coa: t.coa,
        type: t.type,
        amount: t.amount,
        benchmarkLimit: t.benchmarkLimit,
      })),
      financialAccounts: cashflow.financialAccounts,
      catalogItems: catalog.catalogItems.map((c) => ({
        id: c.id,
        sku: c.sku,
        name: c.name,
        category: c.category,
        priceIdr: c.sellingPrice,
        unitHpp: c.hppBreakdown.materials,
        packagingCostIdr: c.hppBreakdown.packaging,
        overheadCostIdr: c.hppBreakdown.overhead,
        channelFeeIdr: c.hppBreakdown.channelFee,
        stockQty: c.stockUnits,
        daysIdle: c.daysIdle,
        stockStatus: c.stockStatus,
      })),
    };
  }
}
