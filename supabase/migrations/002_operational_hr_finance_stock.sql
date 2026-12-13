-- ============================================================================
-- 002_operational_hr_finance_stock.sql
-- Operational Single Source of Truth for /people, /vault & /studio
-- Strict Multi-Tenant workspace_id RLS Isolation + Automatic COA Seeder
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. EMPLOYEES (/people)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT 'Operasional',
  base_salary BIGINT NOT NULL DEFAULT 0 CHECK (base_salary >= 0),
  default_commission BIGINT NOT NULL DEFAULT 0 CHECK (default_commission >= 0),
  default_deductions BIGINT NOT NULL DEFAULT 0 CHECK (default_deductions >= 0),
  overtime_hours NUMERIC(6, 2) NOT NULL DEFAULT 0 CHECK (overtime_hours >= 0),
  productivity_score INTEGER NOT NULL DEFAULT 85
    CHECK (productivity_score >= 0 AND productivity_score <= 100),
  kpi_note TEXT NOT NULL DEFAULT '',
  one_on_one_note TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_employees_workspace
  ON public.employees (workspace_id, is_active);

-- ----------------------------------------------------------------------------
-- 2. ATTENDANCE LOGS (/people)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.attendance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  work_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'Hadir'
    CHECK (status IN ('Hadir', 'Terlambat', 'Izin', 'Off')),
  worked_hours NUMERIC(4, 2) NOT NULL DEFAULT 8 CHECK (worked_hours >= 0 AND worked_hours <= 24),
  overtime_hours NUMERIC(4, 2) NOT NULL DEFAULT 0 CHECK (overtime_hours >= 0 AND overtime_hours <= 16),
  correction_note TEXT,
  corrected_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (employee_id, work_date)
);

CREATE INDEX IF NOT EXISTS idx_attendance_workspace_date
  ON public.attendance_logs (workspace_id, work_date DESC);

-- ----------------------------------------------------------------------------
-- 3. FINANCIAL ACCOUNTS / CHART OF ACCOUNTS (/vault)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.financial_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  account_type TEXT NOT NULL
    CHECK (account_type IN ('REVENUE', 'COGS', 'OPEX', 'PAYROLL', 'ASSET')),
  benchmark_max_pct_of_revenue NUMERIC(5, 2)
    CHECK (benchmark_max_pct_of_revenue IS NULL OR (benchmark_max_pct_of_revenue >= 0 AND benchmark_max_pct_of_revenue <= 100)),
  monthly_budget_idr BIGINT CHECK (monthly_budget_idr IS NULL OR monthly_budget_idr >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, name)
);

CREATE INDEX IF NOT EXISTS idx_financial_accounts_workspace
  ON public.financial_accounts (workspace_id, account_type);

-- ----------------------------------------------------------------------------
-- 4. CASHFLOW LEDGER (/vault)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cashflow_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  account_id UUID REFERENCES public.financial_accounts(id) ON DELETE SET NULL,
  coa_name TEXT NOT NULL,
  tx_date DATE NOT NULL DEFAULT CURRENT_DATE,
  title TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('IN', 'OUT')),
  amount_idr BIGINT NOT NULL CHECK (amount_idr > 0),
  benchmark_limit_idr BIGINT CHECK (benchmark_limit_idr IS NULL OR benchmark_limit_idr >= 0),
  source TEXT NOT NULL DEFAULT 'MANUAL'
    CHECK (source IN ('MANUAL', 'PAYROLL', 'PROMO', 'INVENTORY')),
  reference_id TEXT,
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cashflow_workspace_date
  ON public.cashflow_ledger (workspace_id, tx_date DESC, created_at DESC);

-- ----------------------------------------------------------------------------
-- 5. PAYROLL RUNS (DRAFT -> APPROVED -> POSTED)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payroll_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  period_label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'APPROVED', 'POSTED')),
  staff_count INTEGER NOT NULL DEFAULT 0 CHECK (staff_count >= 0),
  attendance_completeness_pct INTEGER NOT NULL DEFAULT 100
    CHECK (attendance_completeness_pct >= 0 AND attendance_completeness_pct <= 100),
  days_until_payday INTEGER NOT NULL DEFAULT 5 CHECK (days_until_payday >= 0),
  total_net_pay BIGINT NOT NULL DEFAULT 0 CHECK (total_net_pay >= 0),
  total_overtime_pay BIGINT NOT NULL DEFAULT 0 CHECK (total_overtime_pay >= 0),
  vault_tx_id UUID REFERENCES public.cashflow_ledger(id) ON DELETE SET NULL,
  posted_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, period_label)
);

CREATE INDEX IF NOT EXISTS idx_payroll_runs_workspace
  ON public.payroll_runs (workspace_id, updated_at DESC);

-- ----------------------------------------------------------------------------
-- 6. CATALOG ITEMS (/vault)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.catalog_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Produk Utama',
  selling_price_idr BIGINT NOT NULL CHECK (selling_price_idr > 0),
  materials_cost_idr BIGINT NOT NULL DEFAULT 0 CHECK (materials_cost_idr >= 0),
  packaging_cost_idr BIGINT NOT NULL DEFAULT 0 CHECK (packaging_cost_idr >= 0),
  overhead_cost_idr BIGINT NOT NULL DEFAULT 0 CHECK (overhead_cost_idr >= 0),
  channel_fee_idr BIGINT NOT NULL DEFAULT 0 CHECK (channel_fee_idr >= 0),
  stock_units INTEGER NOT NULL DEFAULT 0 CHECK (stock_units >= 0),
  days_idle INTEGER NOT NULL DEFAULT 0 CHECK (days_idle >= 0),
  stock_status TEXT NOT NULL DEFAULT 'Stabil'
    CHECK (stock_status IN ('Fast', 'Stabil', 'Mengendap')),
  bom_note TEXT NOT NULL DEFAULT '',
  variants TEXT[] NOT NULL DEFAULT ARRAY['Standar']::TEXT[],
  thumbnail_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, sku)
);

CREATE INDEX IF NOT EXISTS idx_catalog_items_workspace
  ON public.catalog_items (workspace_id, is_active, stock_status);

-- ----------------------------------------------------------------------------
-- 7. INVENTORY MOVEMENTS (Stock IN / OUT / ADJUSTMENT)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  catalog_item_id UUID NOT NULL REFERENCES public.catalog_items(id) ON DELETE CASCADE,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('IN', 'OUT', 'ADJUSTMENT')),
  quantity_delta INTEGER NOT NULL,
  stock_after INTEGER NOT NULL CHECK (stock_after >= 0),
  unit_cost_idr BIGINT NOT NULL DEFAULT 0 CHECK (unit_cost_idr >= 0),
  reason TEXT NOT NULL DEFAULT '',
  reference_id TEXT,
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inventory_movements_item
  ON public.inventory_movements (workspace_id, catalog_item_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 8. FORMULA RUNS & CREATIVE ASSETS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.formula_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  formula_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'COMPLETED'
    CHECK (status IN ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED')),
  inputs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  deterministic_snapshot JSONB,
  locked_math_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  deliverables_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  computed_in_ms NUMERIC(10, 2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_formula_runs_workspace
  ON public.formula_runs (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.creative_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  formula_run_id UUID REFERENCES public.formula_runs(id) ON DELETE SET NULL,
  formula_id TEXT NOT NULL,
  campaign_name TEXT NOT NULL,
  title TEXT NOT NULL,
  asset_format TEXT NOT NULL
    CHECK (asset_format IN ('Visual', 'Video', 'Audio', 'Copy & Kalender')),
  aspect_ratio TEXT NOT NULL DEFAULT '4:5',
  summary TEXT NOT NULL DEFAULT '',
  content_body TEXT NOT NULL DEFAULT '',
  storage_url TEXT,
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creative_assets_workspace
  ON public.creative_assets (workspace_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 9. STRICT WORKSPACE_ID ROW-LEVEL SECURITY (RLS) ON ALL OPERATIONAL TABLES
-- ----------------------------------------------------------------------------
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cashflow_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.formula_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creative_assets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS employees_workspace_isolation ON public.employees;
CREATE POLICY employees_workspace_isolation ON public.employees
  FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS attendance_workspace_isolation ON public.attendance_logs;
CREATE POLICY attendance_workspace_isolation ON public.attendance_logs
  FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS payroll_runs_workspace_isolation ON public.payroll_runs;
CREATE POLICY payroll_runs_workspace_isolation ON public.payroll_runs
  FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS financial_accounts_workspace_isolation ON public.financial_accounts;
CREATE POLICY financial_accounts_workspace_isolation ON public.financial_accounts
  FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS cashflow_ledger_workspace_isolation ON public.cashflow_ledger;
CREATE POLICY cashflow_ledger_workspace_isolation ON public.cashflow_ledger
  FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS catalog_items_workspace_isolation ON public.catalog_items;
CREATE POLICY catalog_items_workspace_isolation ON public.catalog_items
  FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS inventory_movements_workspace_isolation ON public.inventory_movements;
CREATE POLICY inventory_movements_workspace_isolation ON public.inventory_movements
  FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS formula_runs_workspace_isolation ON public.formula_runs;
CREATE POLICY formula_runs_workspace_isolation ON public.formula_runs
  FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS creative_assets_workspace_isolation ON public.creative_assets;
CREATE POLICY creative_assets_workspace_isolation ON public.creative_assets
  FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

-- ----------------------------------------------------------------------------
-- 10. AUTOMATIC WORKSPACE COA & INDUSTRY BENCHMARK SEEDER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.seed_workspace_operational_defaults(
  p_workspace_id UUID,
  p_sector TEXT DEFAULT 'retail'
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cogs_cap NUMERIC(5, 2);
  v_marketing_cap NUMERIC(5, 2);
  v_payroll_cap NUMERIC(5, 2);
  v_ops_cap NUMERIC(5, 2);
  v_inserted INTEGER := 0;
BEGIN
  CASE lower(COALESCE(p_sector, 'retail'))
    WHEN 'fnb' THEN
      v_cogs_cap := 35.00;
      v_marketing_cap := 10.00;
      v_payroll_cap := 24.00;
      v_ops_cap := 14.00;
    WHEN 'fashion' THEN
      v_cogs_cap := 32.00;
      v_marketing_cap := 18.00;
      v_payroll_cap := 20.00;
      v_ops_cap := 12.00;
    WHEN 'beauty' THEN
      v_cogs_cap := 28.00;
      v_marketing_cap := 20.00;
      v_payroll_cap := 22.00;
      v_ops_cap := 12.00;
    WHEN 'services' THEN
      v_cogs_cap := 15.00;
      v_marketing_cap := 14.00;
      v_payroll_cap := 35.00;
      v_ops_cap := 14.00;
    ELSE
      v_cogs_cap := 40.00;
      v_marketing_cap := 15.00;
      v_payroll_cap := 20.00;
      v_ops_cap := 12.00;
  END CASE;

  INSERT INTO public.financial_accounts (
    workspace_id, code, name, account_type, benchmark_max_pct_of_revenue, monthly_budget_idr
  )
  VALUES
    (p_workspace_id, '4000', 'Pendapatan Produk', 'REVENUE', NULL, NULL),
    (p_workspace_id, '4100', 'Pendapatan B2B', 'REVENUE', NULL, NULL),
    (p_workspace_id, '5000', 'Bahan Baku & Kemasan', 'COGS', v_cogs_cap, 25000000),
    (p_workspace_id, '6100', 'Pemasaran & Iklan', 'OPEX', v_marketing_cap, 12000000),
    (p_workspace_id, '6200', 'Beban Gaji & Lembur', 'PAYROLL', v_payroll_cap, 45000000),
    (p_workspace_id, '6300', 'Logistik & Fulfilment', 'OPEX', 8.00, 8000000),
    (p_workspace_id, '6400', 'Operasional & Utilitas', 'OPEX', v_ops_cap, 10000000)
  ON CONFLICT (workspace_id, name) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  RETURN v_inserted;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_after_workspace_insert_seed_defaults()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.seed_workspace_operational_defaults(NEW.id, NEW.sector);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_workspaces_seed_operational_defaults ON public.workspaces;
CREATE TRIGGER trg_workspaces_seed_operational_defaults
  AFTER INSERT ON public.workspaces
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_after_workspace_insert_seed_defaults();

-- ----------------------------------------------------------------------------
-- 11. ATOMIC PAYROLL COMMIT -> CASHFLOW LEDGER POSTING RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.commit_payroll_run_to_cashflow(
  p_workspace_id UUID,
  p_period_label TEXT,
  p_next_status TEXT,
  p_staff_count INTEGER,
  p_attendance_completeness_pct INTEGER,
  p_total_net_pay BIGINT,
  p_total_overtime_pay BIGINT,
  p_actor_user_id UUID DEFAULT NULL
)
RETURNS TABLE (
  payroll_run_id UUID,
  status TEXT,
  vault_tx_id UUID,
  posted_at TIMESTAMPTZ,
  already_posted BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_run public.payroll_runs%ROWTYPE;
  v_account_id UUID;
  v_tx_id UUID;
  v_now TIMESTAMPTZ := now();
BEGIN
  IF p_next_status NOT IN ('DRAFT', 'APPROVED', 'POSTED') THEN
    RAISE EXCEPTION 'Status payroll tidak valid: %', p_next_status;
  END IF;

  INSERT INTO public.payroll_runs (
    workspace_id, period_label, status, staff_count,
    attendance_completeness_pct, total_net_pay, total_overtime_pay, created_by
  )
  VALUES (
    p_workspace_id, p_period_label, 'DRAFT', p_staff_count,
    p_attendance_completeness_pct, p_total_net_pay, p_total_overtime_pay, p_actor_user_id
  )
  ON CONFLICT (workspace_id, period_label) DO NOTHING;

  SELECT * INTO v_run
  FROM public.payroll_runs
  WHERE workspace_id = p_workspace_id
    AND period_label = p_period_label
  FOR UPDATE;

  IF v_run.status = 'POSTED' THEN
    RETURN QUERY SELECT v_run.id, v_run.status, v_run.vault_tx_id, v_run.posted_at, TRUE;
    RETURN;
  END IF;

  v_tx_id := v_run.vault_tx_id;

  IF p_next_status = 'POSTED' AND p_total_net_pay > 0 THEN
    SELECT id INTO v_account_id
    FROM public.financial_accounts
    WHERE workspace_id = p_workspace_id
      AND name = 'Beban Gaji & Lembur'
    LIMIT 1;

    INSERT INTO public.cashflow_ledger (
      workspace_id, account_id, coa_name, tx_date, title,
      direction, amount_idr, source, reference_id, created_by
    )
    VALUES (
      p_workspace_id,
      v_account_id,
      'Beban Gaji & Lembur',
      CURRENT_DATE,
      'Payroll ' || p_period_label || ' (' || p_staff_count || ' Staf)',
      'OUT',
      p_total_net_pay,
      'PAYROLL',
      v_run.id::TEXT,
      p_actor_user_id
    )
    RETURNING id INTO v_tx_id;
  END IF;

  UPDATE public.payroll_runs
  SET
    status = p_next_status,
    staff_count = p_staff_count,
    attendance_completeness_pct = p_attendance_completeness_pct,
    total_net_pay = p_total_net_pay,
    total_overtime_pay = p_total_overtime_pay,
    vault_tx_id = v_tx_id,
    posted_at = CASE WHEN p_next_status = 'POSTED' THEN v_now ELSE posted_at END,
    updated_at = v_now
  WHERE id = v_run.id;

  RETURN QUERY SELECT
    v_run.id,
    p_next_status,
    v_tx_id,
    CASE WHEN p_next_status = 'POSTED' THEN v_now ELSE v_run.posted_at END,
    FALSE;
END;
$$;

REVOKE ALL ON FUNCTION public.commit_payroll_run_to_cashflow(
  UUID, TEXT, TEXT, INTEGER, INTEGER, BIGINT, BIGINT, UUID
) FROM PUBLIC, anon, authenticated;
