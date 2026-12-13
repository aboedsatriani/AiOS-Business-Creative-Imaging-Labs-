import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  GET as getStaff,
  POST as postStaff,
} from '../../app/api/people/staff/route.ts';
import { PATCH as patchAttendance } from '../../app/api/people/attendance/route.ts';
import { POST as postPayrollCommit } from '../../app/api/people/payroll/commit/route.ts';
import {
  GET as getCashflow,
  POST as postCashflow,
} from '../../app/api/vault/cashflow/route.ts';
import {
  GET as getCatalog,
  PATCH as patchCatalog,
  POST as postCatalog,
} from '../../app/api/vault/catalog/route.ts';
import { POST as postFormulaRun } from '../../app/api/formulas/run/route.ts';

function extractCookiePair(res: Response): string {
  const raw = res.headers.get('set-cookie') ?? '';
  return raw.split(';')[0] ?? '';
}

function makeReq(
  url: string,
  options?: { method?: string; cookie?: string; body?: unknown },
): Request {
  const headers = new Headers({
    host: 'localhost:3000',
    origin: 'http://localhost:3000',
  });
  if (options?.cookie) {
    headers.set('cookie', options.cookie);
  }
  if (options?.body !== undefined) {
    headers.set('content-type', 'application/json');
  }
  return new Request(url, {
    method: options?.method ?? 'GET',
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

test('SQL migrations 001, 002, and 003 exist with required operational tables, RLS, and automatic COA seeder', () => {
  const dir = path.resolve(process.cwd(), 'supabase/migrations');
  const sql001 = fs.readFileSync(
    path.join(dir, '001_core_identity_and_workspaces.sql'),
    'utf8',
  );
  const sql002 = fs.readFileSync(
    path.join(dir, '002_operational_hr_finance_stock.sql'),
    'utf8',
  );
  const sql003 = fs.readFileSync(
    path.join(dir, '003_billing_email_idempotency.sql'),
    'utf8',
  );

  for (const tbl of [
    'public.users',
    'public.workspaces',
    'public.workspace_members',
    'public.business_dna_profiles',
    'public.package_presets',
    'public.payment_transactions',
    'public.credit_ledger',
  ]) {
    assert.match(sql001, new RegExp(`CREATE TABLE IF NOT EXISTS ${tbl.replace('.', '\\.')}`));
  }
  assert.match(sql001, /auth\.uid\(\)/);
  assert.match(sql001, /ENABLE ROW LEVEL SECURITY/);

  for (const tbl of [
    'public.employees',
    'public.attendance_logs',
    'public.payroll_runs',
    'public.financial_accounts',
    'public.cashflow_ledger',
    'public.catalog_items',
    'public.inventory_movements',
    'public.formula_runs',
    'public.creative_assets',
  ]) {
    assert.match(sql002, new RegExp(`CREATE TABLE IF NOT EXISTS ${tbl.replace('.', '\\.')}`));
    assert.match(sql002, new RegExp(`ALTER TABLE ${tbl.replace('.', '\\.')} ENABLE ROW LEVEL SECURITY`));
  }
  assert.match(sql002, /benchmark_max_pct_of_revenue/);
  assert.match(sql002, /seed_workspace_operational_defaults/);
  assert.match(sql002, /commit_payroll_run_to_cashflow/);
  assert.match(sql003, /fulfill_subscription_payment/);
});

test('Operational CRUD APIs persist SKU, stock movements, cashflow, staff, shift correction, and atomic payroll commit with strict tenant isolation', async () => {
  // 1. Bootstrap Tenant A session cookie via GET /api/vault/cashflow
  const bootA = await getCashflow(makeReq('http://localhost:3000/api/vault/cashflow'));
  assert.equal(bootA.status, 200);
  const cookieA = extractCookiePair(bootA);
  assert.ok(cookieA.startsWith('cil_ws_sid='), 'Expected signed session cookie for Tenant A');
  const bootABody = (await bootA.json()) as {
    workspaceId: string;
    financialAccounts: Array<{ name: string; benchmark_max_pct_of_revenue: number | null }>;
    cashBalance: number;
  };
  assert.ok(bootABody.financialAccounts.length >= 5, 'Expected automatic seeded COA accounts');
  assert.equal(bootABody.cashBalance, 0);

  // 2. Create SKU + update price & record stock movement
  const createSkuRes = await postCatalog(
    makeReq('http://localhost:3000/api/vault/catalog', {
      method: 'POST',
      cookie: cookieA,
      body: {
        name: 'Matcha Ceremonial Tin 100g',
        sku: 'MCT-100',
        category: 'Minuman Specialty',
        sellingPrice: 120000,
        materialsCost: 48000,
        packagingCost: 7000,
        stockUnits: 40,
        daysIdle: 28,
      },
    }),
  );
  assert.equal(createSkuRes.status, 201);
  const createdSkuJson = (await createSkuRes.json()) as {
    item: { id: string; sku: string; stockUnits: number; sellingPrice: number };
    movement: { movement_type: string; quantity_delta: number };
  };
  assert.equal(createdSkuJson.item.sku, 'MCT-100');
  assert.equal(createdSkuJson.item.stockUnits, 40);
  assert.equal(createdSkuJson.movement.movement_type, 'IN');

  const patchSkuRes = await patchCatalog(
    makeReq('http://localhost:3000/api/vault/catalog', {
      method: 'PATCH',
      cookie: cookieA,
      body: {
        itemId: createdSkuJson.item.id,
        sellingPrice: 135000,
        stockMovement: { type: 'OUT', quantity: 5, reason: 'Penjualan offline' },
      },
    }),
  );
  assert.equal(patchSkuRes.status, 200);
  const patchedSkuJson = (await patchSkuRes.json()) as {
    item: { sellingPrice: number; stockUnits: number };
    movement: { movement_type: string; quantity_delta: number; stock_after: number };
  };
  assert.equal(patchedSkuJson.item.sellingPrice, 135000);
  assert.equal(patchedSkuJson.item.stockUnits, 35);
  assert.equal(patchedSkuJson.movement.quantity_delta, -5);

  // Re-read catalog (simulates F5 reload)
  const reloadCatRes = await getCatalog(
    makeReq('http://localhost:3000/api/vault/catalog', { cookie: cookieA }),
  );
  const reloadCatJson = (await reloadCatRes.json()) as {
    catalogItems: Array<{ id: string; sellingPrice: number; stockUnits: number }>;
    inventoryMovements: Array<{ movement_type: string }>;
  };
  assert.equal(reloadCatJson.catalogItems.length, 1);
  assert.equal(reloadCatJson.catalogItems[0].sellingPrice, 135000);
  assert.equal(reloadCatJson.catalogItems[0].stockUnits, 35);
  assert.equal(reloadCatJson.inventoryMovements.length, 2);

  // 3. Record Cashflow IN & OUT and verify computed balance + net margin
  const inRes = await postCashflow(
    makeReq('http://localhost:3000/api/vault/cashflow', {
      method: 'POST',
      cookie: cookieA,
      body: {
        title: 'Penjualan Mingguan Batch #1',
        coa: 'Pendapatan Produk',
        type: 'IN',
        amount: 20000000,
      },
    }),
  );
  assert.equal(inRes.status, 201);

  const outRes = await postCashflow(
    makeReq('http://localhost:3000/api/vault/cashflow', {
      method: 'POST',
      cookie: cookieA,
      body: {
        title: 'Beli Bahan Baku Matcha',
        coa: 'Bahan Baku & Kemasan',
        type: 'OUT',
        amount: 5000000,
      },
    }),
  );
  assert.equal(outRes.status, 201);
  const outJson = (await outRes.json()) as {
    cashBalance: number;
    monthlyNetMarginPct: number;
  };
  assert.equal(outJson.cashBalance, 15000000);
  assert.equal(outJson.monthlyNetMarginPct, 75);

  // 4. Add Staff -> Correct Shift Attendance -> Commit Payroll (auto-posts to Vault)
  const addStaffRes = await postStaff(
    makeReq('http://localhost:3000/api/people/staff', {
      method: 'POST',
      cookie: cookieA,
      body: {
        name: 'Nadia Kusuma',
        role: 'Lead Barista',
        department: 'Operasional',
        baseSalary: 5000000,
        overtimeHours: 4,
        attendanceToday: 'Terlambat',
        deductions: 90000,
      },
    }),
  );
  assert.equal(addStaffRes.status, 201);
  const staffJson = (await addStaffRes.json()) as {
    staff: { id: string; attendanceToday: string; deductions: number };
    payrollRun: { totalNetPay: number };
  };
  assert.equal(staffJson.staff.attendanceToday, 'Terlambat');
  const netBeforeFix = staffJson.payrollRun.totalNetPay;

  const fixAttRes = await patchAttendance(
    makeReq('http://localhost:3000/api/people/attendance', {
      method: 'PATCH',
      cookie: cookieA,
      body: {
        employeeId: staffJson.staff.id,
        status: 'Hadir',
        workedHours: 8,
        correctionNote: 'Disetujui supervisor',
      },
    }),
  );
  assert.equal(fixAttRes.status, 200);
  const fixedJson = (await fixAttRes.json()) as {
    staff: { attendanceToday: string; deductions: number };
    payrollRun: { totalNetPay: number };
  };
  assert.equal(fixedJson.staff.attendanceToday, 'Hadir');
  assert.equal(fixedJson.staff.deductions, 0);
  assert.ok(fixedJson.payrollRun.totalNetPay > netBeforeFix);

  const commitRes = await postPayrollCommit(
    makeReq('http://localhost:3000/api/people/payroll/commit', {
      method: 'POST',
      cookie: cookieA,
      body: { status: 'POSTED' },
    }),
  );
  assert.equal(commitRes.status, 200);
  const commitJson = (await commitRes.json()) as {
    payrollRun: { status: string; totalNetPay: number; vaultTxId?: string };
    postedTransaction: { id: string; source: string; type: string; amount: number } | null;
    cashBalance: number;
    alreadyPosted: boolean;
  };
  assert.equal(commitJson.payrollRun.status, 'POSTED');
  assert.equal(commitJson.alreadyPosted, false);
  assert.ok(commitJson.postedTransaction);
  assert.equal(commitJson.postedTransaction.source, 'PAYROLL');
  assert.equal(commitJson.postedTransaction.type, 'OUT');
  assert.equal(
    commitJson.cashBalance,
    15000000 - commitJson.payrollRun.totalNetPay,
  );

  // Idempotency guard: second commit must not double-post
  const doubleCommitRes = await postPayrollCommit(
    makeReq('http://localhost:3000/api/people/payroll/commit', {
      method: 'POST',
      cookie: cookieA,
      body: { status: 'POSTED' },
    }),
  );
  const doubleCommitJson = (await doubleCommitRes.json()) as {
    alreadyPosted: boolean;
    postedTransaction: unknown;
  };
  assert.equal(doubleCommitJson.alreadyPosted, true);
  assert.equal(doubleCommitJson.postedTransaction, null);

  // 5. Verify Tenant B isolation & zero cross-tenant leakage + 403 IDOR block
  const bootB = await getCatalog(makeReq('http://localhost:3000/api/vault/catalog'));
  const cookieB = extractCookiePair(bootB);
  const bootBJson = (await bootB.json()) as { catalogItems: unknown[] };
  assert.equal(bootBJson.catalogItems.length, 0, 'Tenant B must not see Tenant A SKUs');

  const idorRes = await getCatalog(
    makeReq(
      `http://localhost:3000/api/vault/catalog?workspaceId=${encodeURIComponent(bootABody.workspaceId)}`,
      { cookie: cookieB },
    ),
  );
  assert.equal(idorRes.status, 403, 'Cross-workspace access must return 403');
});

test('POST /api/formulas/run loads real workspace DB context without hardcoded Kopi Susu Botol 1L fallback', async () => {
  // Tenant with empty catalog -> fin.hpp_margin_pricing must reject (422) instead of falling back to hardcoded "Kopi Susu Botol 1L"
  const emptyRes = await postFormulaRun(
    makeReq('http://localhost:3000/api/formulas/run', {
      method: 'POST',
      body: {
        formulaId: 'fin.hpp_margin_pricing',
        inputs: { targetMarginPct: 35, channel: 'direct_store', executionMode: 'math_only' },
      },
    }),
  );
  assert.equal(emptyRes.status, 422);
  const cookie = extractCookiePair(emptyRes);

  // Now insert a REAL SKU in this workspace
  const addRes = await postCatalog(
    makeReq('http://localhost:3000/api/vault/catalog', {
      method: 'POST',
      cookie,
      body: {
        name: 'Parfum Vetiver Atelier 50ml',
        sku: 'PVA-50',
        category: 'Fragrance',
        sellingPrice: 280000,
        materialsCost: 92000,
        packagingCost: 18000,
        stockUnits: 30,
        daysIdle: 26,
      },
    }),
  );
  assert.equal(addRes.status, 201);

  // Run formula again -> MUST compute directly from "Parfum Vetiver Atelier 50ml"
  const liveRunRes = await postFormulaRun(
    makeReq('http://localhost:3000/api/formulas/run', {
      method: 'POST',
      cookie,
      body: {
        formulaId: 'fin.hpp_margin_pricing',
        inputs: { targetMarginPct: 35, channel: 'direct_store', executionMode: 'math_only' },
      },
    }),
  );
  assert.equal(liveRunRes.status, 200);
  const liveRunJson = (await liveRunRes.json()) as {
    deterministic: { headline: string };
  };
  assert.match(liveRunJson.deterministic.headline, /Parfum Vetiver Atelier 50ml/);
  assert.doesNotMatch(liveRunJson.deterministic.headline, /Kopi Susu Botol 1L/);
});
