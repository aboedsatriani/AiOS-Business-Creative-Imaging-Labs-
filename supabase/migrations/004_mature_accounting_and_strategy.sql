-- ============================================================================
-- 004_mature_accounting_and_strategy.sql
-- Mature Double-Entry Accounting, Multi-Branch, Sales Channels, AR/AP,
-- Recipe BOM (Moving Average COGS), Ingestion Staging & Strategic Budgets
-- Strict Multi-Tenant workspace_id RLS Isolation + Debit == Credit DB Guard
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. BRANCHES (Multi-Outlet / Warehouse Locations)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  code TEXT,
  name TEXT NOT NULL,
  address TEXT,
  city TEXT,
  timezone TEXT NOT NULL DEFAULT 'Asia/Jakarta',
  is_headquarters BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, name)
);

CREATE INDEX IF NOT EXISTS idx_branches_workspace
  ON public.branches (workspace_id, is_active);

-- ----------------------------------------------------------------------------
-- 2. SALES CHANNELS (POS, Marketplace, Delivery Apps, Direct WhatsApp/Web)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sales_channels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  channel_type TEXT NOT NULL DEFAULT 'DIRECT'
    CHECK (channel_type IN ('POS', 'MARKETPLACE', 'FOOD_DELIVERY', 'SOCIAL_COMMERCE', 'DIRECT', 'B2B')),
  commission_fee_pct NUMERIC(5, 2) NOT NULL DEFAULT 0
    CHECK (commission_fee_pct >= 0 AND commission_fee_pct <= 60),
  settlement_lag_days INTEGER NOT NULL DEFAULT 0
    CHECK (settlement_lag_days >= 0 AND settlement_lag_days <= 90),
  settlement_account_id UUID REFERENCES public.financial_accounts(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, code)
);

CREATE INDEX IF NOT EXISTS idx_sales_channels_workspace
  ON public.sales_channels (workspace_id, is_active);

-- ----------------------------------------------------------------------------
-- 3. ACCOUNTING PERIODS (Monthly Fiscal Close & Period Locking)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.accounting_periods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  period_key TEXT NOT NULL CHECK (period_key ~ '^\d{4}-\d{2}$'), -- YYYY-MM
  starts_on DATE NOT NULL,
  ends_on DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN'
    CHECK (status IN ('OPEN', 'LOCKED', 'CLOSED')),
  closed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (ends_on >= starts_on),
  UNIQUE (workspace_id, period_key)
);

CREATE INDEX IF NOT EXISTS idx_accounting_periods_workspace
  ON public.accounting_periods (workspace_id, starts_on DESC);

-- ----------------------------------------------------------------------------
-- 4. JOURNAL ENTRIES (Double-Entry Accounting Header)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  period_id UUID REFERENCES public.accounting_periods(id) ON DELETE RESTRICT,
  entry_number TEXT,
  entry_date DATE NOT NULL,
  source_module TEXT NOT NULL DEFAULT 'MANUAL'
    CHECK (source_module IN ('MANUAL', 'POS_SALE', 'INVENTORY_PO', 'PAYROLL', 'SETTLEMENT_SYNC', 'REVERSAL')),
  source_id TEXT,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'POSTED', 'REVERSED')),
  reversed_entry_id UUID REFERENCES public.journal_entries(id) ON DELETE SET NULL,
  posted_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  posted_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_journal_entries_workspace_date
  ON public.journal_entries (workspace_id, entry_date DESC, status);
CREATE INDEX IF NOT EXISTS idx_journal_entries_source
  ON public.journal_entries (workspace_id, source_module, source_id);

-- ----------------------------------------------------------------------------
-- 5. JOURNAL LINES (Double-Entry Lines: Strict Non-Negative Debit OR Credit)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.journal_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  journal_entry_id UUID NOT NULL REFERENCES public.journal_entries(id) ON DELETE CASCADE,
  account_id UUID REFERENCES public.financial_accounts(id) ON DELETE RESTRICT,
  account_code TEXT NOT NULL,
  debit_idr BIGINT NOT NULL DEFAULT 0 CHECK (debit_idr >= 0),
  credit_idr BIGINT NOT NULL DEFAULT 0 CHECK (credit_idr >= 0),
  tax_code TEXT NOT NULL DEFAULT 'NON_TAX'
    CHECK (tax_code IN ('NON_TAX', 'PPN_11', 'PPH_FINAL_05', 'PPH_21')),
  memo TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((debit_idr > 0 AND credit_idr = 0) OR (credit_idr > 0 AND debit_idr = 0))
);

CREATE INDEX IF NOT EXISTS idx_journal_lines_entry
  ON public.journal_lines (journal_entry_id);
CREATE INDEX IF NOT EXISTS idx_journal_lines_workspace_account
  ON public.journal_lines (workspace_id, account_code);

-- ----------------------------------------------------------------------------
-- 5B. DOUBLE-ENTRY BALANCE & PERIOD LOCK TRIGGERS (DEBIT == CREDIT GUARD)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_balanced_journal_entry()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_entry_id UUID;
  v_status TEXT;
  v_period_status TEXT;
  v_line_count INTEGER;
  v_sum_debit BIGINT;
  v_sum_credit BIGINT;
BEGIN
  IF TG_TABLE_NAME = 'journal_entries' THEN
    v_entry_id := NEW.id;
    v_status := NEW.status;
  ELSE
    v_entry_id := COALESCE(NEW.journal_entry_id, OLD.journal_entry_id);
    SELECT status INTO v_status
    FROM public.journal_entries
    WHERE id = v_entry_id;
  END IF;

  -- Enforce period lock on CLOSED/LOCKED periods when posting
  IF v_status = 'POSTED' THEN
    SELECT ap.status INTO v_period_status
    FROM public.journal_entries je
    JOIN public.accounting_periods ap ON ap.id = je.period_id
    WHERE je.id = v_entry_id;

    IF v_period_status IN ('LOCKED', 'CLOSED') THEN
      RAISE EXCEPTION 'Cannot post or mutate journal entry % in % accounting period', v_entry_id, v_period_status;
    END IF;

    SELECT
      COUNT(*),
      COALESCE(SUM(debit_idr), 0),
      COALESCE(SUM(credit_idr), 0)
    INTO v_line_count, v_sum_debit, v_sum_credit
    FROM public.journal_lines
    WHERE journal_entry_id = v_entry_id;

    IF v_line_count < 2 THEN
      RAISE EXCEPTION 'Posted journal entry % requires at least 2 journal lines (got %)', v_entry_id, v_line_count;
    END IF;

    IF v_sum_debit <= 0 OR v_sum_debit <> v_sum_credit THEN
      RAISE EXCEPTION 'Unbalanced journal entry %: SUM(debit_idr)=% != SUM(credit_idr)=%', v_entry_id, v_sum_debit, v_sum_credit;
    END IF;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_journal_entries_balance_check ON public.journal_entries;
CREATE CONSTRAINT TRIGGER trg_journal_entries_balance_check
  AFTER INSERT OR UPDATE OF status, period_id ON public.journal_entries
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_balanced_journal_entry();

DROP TRIGGER IF EXISTS trg_journal_lines_balance_check ON public.journal_lines;
CREATE CONSTRAINT TRIGGER trg_journal_lines_balance_check
  AFTER INSERT OR UPDATE OR DELETE ON public.journal_lines
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_balanced_journal_entry();

-- ----------------------------------------------------------------------------
-- 6. AR / AP INVOICES (Piutang & Utang Dagang + Aging)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ar_ap_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  invoice_type TEXT NOT NULL CHECK (invoice_type IN ('AR', 'AP')),
  invoice_number TEXT NOT NULL,
  counterparty_name TEXT NOT NULL,
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE NOT NULL,
  subtotal_idr BIGINT NOT NULL CHECK (subtotal_idr >= 0),
  tax_amount_idr BIGINT NOT NULL DEFAULT 0 CHECK (tax_amount_idr >= 0),
  total_amount_idr BIGINT NOT NULL CHECK (total_amount_idr > 0),
  paid_amount_idr BIGINT NOT NULL DEFAULT 0 CHECK (paid_amount_idr >= 0),
  status TEXT NOT NULL DEFAULT 'OPEN'
    CHECK (status IN ('DRAFT', 'OPEN', 'PARTIAL', 'PAID', 'OVERDUE', 'VOID')),
  journal_entry_id UUID REFERENCES public.journal_entries(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (due_date >= issue_date),
  CHECK (paid_amount_idr <= total_amount_idr),
  UNIQUE (workspace_id, invoice_type, invoice_number)
);

CREATE INDEX IF NOT EXISTS idx_ar_ap_workspace_status_due
  ON public.ar_ap_invoices (workspace_id, invoice_type, status, due_date ASC);

-- ----------------------------------------------------------------------------
-- 7. RECIPE / BOM LINES (Bill of Materials for Moving-Average COGS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.recipe_bom_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  parent_catalog_item_id UUID NOT NULL REFERENCES public.catalog_items(id) ON DELETE CASCADE,
  ingredient_catalog_item_id UUID REFERENCES public.catalog_items(id) ON DELETE SET NULL,
  ingredient_name TEXT NOT NULL,
  quantity_per_unit NUMERIC(12, 4) NOT NULL CHECK (quantity_per_unit > 0),
  unit_of_measure TEXT NOT NULL DEFAULT 'gram',
  unit_cost_idr BIGINT NOT NULL DEFAULT 0 CHECK (unit_cost_idr >= 0),
  waste_factor_pct NUMERIC(5, 2) NOT NULL DEFAULT 0
    CHECK (waste_factor_pct >= 0 AND waste_factor_pct <= 50),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_recipe_bom_parent
  ON public.recipe_bom_lines (workspace_id, parent_catalog_item_id);

-- ----------------------------------------------------------------------------
-- 8. INGESTION STAGING QUEUE (Idempotent POS, Marketplace & Bank Feed Sync)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ingestion_staging_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  sales_channel_id UUID REFERENCES public.sales_channels(id) ON DELETE SET NULL,
  source_provider TEXT NOT NULL, -- e.g. 'moka_pos', 'shopee', 'tokopedia', 'bca_mutasi', 'csv_import'
  idempotency_key TEXT NOT NULL,
  raw_payload JSONB NOT NULL DEFAULT '{}'::JSONB,
  normalized_payload JSONB,
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'PROCESSING', 'POSTED', 'FAILED', 'IGNORED')),
  posted_journal_entry_id UUID REFERENCES public.journal_entries(id) ON DELETE SET NULL,
  error_message TEXT,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ,
  UNIQUE (workspace_id, source_provider, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_ingestion_staging_status
  ON public.ingestion_staging_queue (workspace_id, status, received_at ASC);

-- ----------------------------------------------------------------------------
-- 9. STRATEGIC BUDGETS (Monthly / Quarterly Margin & Capex/Opex Guardrails)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.strategic_budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  period_id UUID REFERENCES public.accounting_periods(id) ON DELETE CASCADE,
  account_id UUID REFERENCES public.financial_accounts(id) ON DELETE CASCADE,
  budget_name TEXT NOT NULL,
  budget_amount_idr BIGINT NOT NULL CHECK (budget_amount_idr >= 0),
  alert_threshold_pct NUMERIC(5, 2) NOT NULL DEFAULT 85.00
    CHECK (alert_threshold_pct > 0 AND alert_threshold_pct <= 100),
  notes TEXT,
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_strategic_budgets_workspace
  ON public.strategic_budgets (workspace_id, period_id);

-- ----------------------------------------------------------------------------
-- 10. ROW-LEVEL SECURITY (STRICT MULTI-TENANT ISOLATION ON ALL NEW TABLES)
-- ----------------------------------------------------------------------------
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounting_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ar_ap_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_bom_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingestion_staging_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.strategic_budgets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS branches_workspace_isolation ON public.branches;
CREATE POLICY branches_workspace_isolation ON public.branches
  FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS sales_channels_workspace_isolation ON public.sales_channels;
CREATE POLICY sales_channels_workspace_isolation ON public.sales_channels
  FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS accounting_periods_workspace_isolation ON public.accounting_periods;
CREATE POLICY accounting_periods_workspace_isolation ON public.accounting_periods
  FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS journal_entries_workspace_isolation ON public.journal_entries;
CREATE POLICY journal_entries_workspace_isolation ON public.journal_entries
  FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS journal_lines_workspace_isolation ON public.journal_lines;
CREATE POLICY journal_lines_workspace_isolation ON public.journal_lines
  FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS ar_ap_invoices_workspace_isolation ON public.ar_ap_invoices;
CREATE POLICY ar_ap_invoices_workspace_isolation ON public.ar_ap_invoices
  FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS recipe_bom_lines_workspace_isolation ON public.recipe_bom_lines;
CREATE POLICY recipe_bom_lines_workspace_isolation ON public.recipe_bom_lines
  FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS ingestion_staging_queue_workspace_isolation ON public.ingestion_staging_queue;
CREATE POLICY ingestion_staging_queue_workspace_isolation ON public.ingestion_staging_queue
  FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS strategic_budgets_workspace_isolation ON public.strategic_budgets;
CREATE POLICY strategic_budgets_workspace_isolation ON public.strategic_budgets
  FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));
