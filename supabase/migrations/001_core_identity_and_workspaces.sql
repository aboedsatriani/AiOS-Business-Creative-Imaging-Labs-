-- ============================================================================
-- 001_core_identity_and_workspaces.sql
-- Core Identity, Multi-Tenant Workspaces, Business DNA & Billing Foundation
-- Designed to execute cleanly before 002_operational_hr_finance_stock.sql
-- and 003_billing_email_idempotency.sql
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. PACKAGE PRESETS (SOLOPRENEUR / GROWTH / SCALE)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.package_presets (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL CHECK (code IN ('SOLOPRENEUR', 'GROWTH', 'SCALE')),
  name TEXT NOT NULL,
  max_seats INTEGER NOT NULL DEFAULT 1 CHECK (max_seats >= 1),
  monthly_price_idr INTEGER NOT NULL DEFAULT 0 CHECK (monthly_price_idr >= 0),
  monthly_price_usd NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (monthly_price_usd >= 0),
  enabled_modules TEXT[] NOT NULL DEFAULT ARRAY['pulse', 'vault', 'studio']::TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.package_presets (
  id, code, name, max_seats, monthly_price_idr, monthly_price_usd, enabled_modules
)
VALUES
  (
    'pkg_solopreneur',
    'SOLOPRENEUR',
    'Solopreneur Studio',
    1,
    128000,
    8.00,
    ARRAY['pulse', 'vault', 'studio']::TEXT[]
  ),
  (
    'pkg_growth',
    'GROWTH',
    'Growth UMKM & Tim',
    10,
    240000,
    15.00,
    ARRAY['pulse', 'people', 'vault', 'studio']::TEXT[]
  ),
  (
    'pkg_scale',
    'SCALE',
    'Scale Multi-Cabang',
    50,
    490000,
    32.00,
    ARRAY['pulse', 'people', 'vault', 'studio']::TEXT[]
  )
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. USERS (Synced with Supabase Auth / Google & Apple OAuth)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  oauth_provider TEXT NOT NULL DEFAULT 'google'
    CHECK (oauth_provider IN ('google', 'apple')),
  is_private_relay BOOLEAN NOT NULL DEFAULT FALSE,
  role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
  tier TEXT NOT NULL DEFAULT 'FREE' CHECK (tier IN ('FREE', 'PRO')),
  pro_expires_at TIMESTAMPTZ,
  is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  last_login_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON public.users (email);
CREATE INDEX IF NOT EXISTS idx_users_oauth_provider ON public.users (oauth_provider);
CREATE INDEX IF NOT EXISTS idx_users_tier_expiry ON public.users (tier, pro_expires_at DESC);

-- ----------------------------------------------------------------------------
-- 3. WORKSPACES (Multi-Tenant Business Container)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sector TEXT NOT NULL DEFAULT 'retail',
  sector_label TEXT NOT NULL DEFAULT 'Retail & E-Commerce',
  package_preset TEXT NOT NULL DEFAULT 'GROWTH'
    CHECK (package_preset IN ('SOLOPRENEUR', 'GROWTH', 'SCALE')),
  package_id TEXT NOT NULL DEFAULT 'pkg_growth'
    REFERENCES public.package_presets(id),
  enabled_modules TEXT[] NOT NULL DEFAULT ARRAY['pulse', 'people', 'vault', 'studio']::TEXT[],
  active_branch TEXT NOT NULL DEFAULT 'Cabang Pusat',
  branches TEXT[] NOT NULL DEFAULT ARRAY['Cabang Pusat']::TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_workspaces_owner ON public.workspaces (owner_user_id);

-- ----------------------------------------------------------------------------
-- 4. WORKSPACE MEMBERS (Tenant Membership & Role Isolation)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workspace_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'OWNER'
    CHECK (role IN ('OWNER', 'ADMIN', 'MANAGER', 'MEMBER')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_workspace_members_user ON public.workspace_members (user_id);
CREATE INDEX IF NOT EXISTS idx_workspace_members_ws ON public.workspace_members (workspace_id);

-- ----------------------------------------------------------------------------
-- 5. BUSINESS DNA PROFILES (Onboarding Context, Margin Guardrails & Brand DNA)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.business_dna_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID UNIQUE NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  sector TEXT NOT NULL DEFAULT 'retail',
  team_scale TEXT NOT NULL DEFAULT '2_10',
  cost_method TEXT NOT NULL DEFAULT 'SIMPLE_UNIT',
  min_margin_pct NUMERIC(5, 2) NOT NULL DEFAULT 25.00
    CHECK (min_margin_pct >= 0 AND min_margin_pct <= 95),
  sales_channels TEXT[] NOT NULL DEFAULT ARRAY['Instagram & WhatsApp']::TEXT[],
  tone_of_voice TEXT NOT NULL DEFAULT 'Tenang, editorial, terpercaya',
  target_audience TEXT NOT NULL DEFAULT 'Pelanggan urban dan pembeli berulang',
  palette_hex TEXT[] NOT NULL DEFAULT ARRAY['#10182D', '#A8F0D6', '#F2C16B']::TEXT[],
  goal_90d TEXT NOT NULL DEFAULT 'STABILIZE_CASHFLOW',
  initial_coa TEXT[] NOT NULL DEFAULT ARRAY[
    'Pendapatan Produk',
    'Bahan Baku & Kemasan',
    'Pemasaran & Iklan',
    'Beban Gaji & Lembur',
    'Operasional & Utilitas'
  ]::TEXT[],
  starter_missions TEXT[] NOT NULL DEFAULT ARRAY[
    'fin.cashflow_leak_radar',
    'fin.hpp_margin_pricing',
    'growth.clearance_promo_campaign'
  ]::TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 6. BILLING, CREDIT LEDGER & ADMIN AUDIT LOGS (Referenced by 003)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  gateway TEXT NOT NULL CHECK (gateway IN ('xendit', 'midtrans', 'stripe', 'paypal', 'lemonsqueezy')),
  external_tx_id TEXT UNIQUE NOT NULL,
  plan_code TEXT NOT NULL,
  currency TEXT NOT NULL CHECK (currency IN ('IDR', 'USD')),
  amount NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
  credits_granted INTEGER NOT NULL DEFAULT 0,
  pro_days_granted INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'PAID', 'FAILED', 'EXPIRED', 'REFUNDED')),
  webhook_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payment_tx_user ON public.payment_transactions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_tx_status ON public.payment_transactions (status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.credit_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('TOPUP', 'HOLD', 'COMMIT', 'REFUND', 'BONUS')),
  amount INTEGER NOT NULL,
  idempotency_key TEXT UNIQUE NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_credit_ledger_user ON public.credit_ledger (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  target_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  reason TEXT NOT NULL,
  before_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  after_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON public.admin_audit_logs (created_at DESC);

-- ----------------------------------------------------------------------------
-- 7. TENANT HELPER FUNCTIONS & ROW-LEVEL SECURITY (RLS) BASED ON auth.uid()
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_workspace_member(p_workspace_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = p_workspace_id
      AND wm.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_workspace_owner_or_admin(p_workspace_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = p_workspace_id
      AND wm.user_id = auth.uid()
      AND wm.role IN ('OWNER', 'ADMIN')
  );
$$;

ALTER TABLE public.package_presets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_dna_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- package_presets: readable by authenticated users (catalog metadata)
DROP POLICY IF EXISTS package_presets_read_all ON public.package_presets;
CREATE POLICY package_presets_read_all ON public.package_presets
  FOR SELECT TO authenticated
  USING (TRUE);

-- users: each user can only read/update their own safe profile row
DROP POLICY IF EXISTS users_select_self ON public.users;
CREATE POLICY users_select_self ON public.users
  FOR SELECT TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS users_update_self ON public.users;
CREATE POLICY users_update_self ON public.users
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- workspaces: strictly scoped to workspace members
DROP POLICY IF EXISTS workspaces_select_member ON public.workspaces;
CREATE POLICY workspaces_select_member ON public.workspaces
  FOR SELECT TO authenticated
  USING (owner_user_id = auth.uid() OR public.is_workspace_member(id));

DROP POLICY IF EXISTS workspaces_insert_owner ON public.workspaces;
CREATE POLICY workspaces_insert_owner ON public.workspaces
  FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = auth.uid());

DROP POLICY IF EXISTS workspaces_update_admin ON public.workspaces;
CREATE POLICY workspaces_update_admin ON public.workspaces
  FOR UPDATE TO authenticated
  USING (owner_user_id = auth.uid() OR public.is_workspace_owner_or_admin(id))
  WITH CHECK (owner_user_id = auth.uid() OR public.is_workspace_owner_or_admin(id));

-- workspace_members: members see roster of their own workspaces; only owners/admins manage
DROP POLICY IF EXISTS workspace_members_select_tenant ON public.workspace_members;
CREATE POLICY workspace_members_select_tenant ON public.workspace_members
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS workspace_members_manage_admin ON public.workspace_members;
CREATE POLICY workspace_members_manage_admin ON public.workspace_members
  FOR ALL TO authenticated
  USING (public.is_workspace_owner_or_admin(workspace_id))
  WITH CHECK (public.is_workspace_owner_or_admin(workspace_id));

-- business_dna_profiles: strictly isolated by workspace membership
DROP POLICY IF EXISTS business_dna_select_member ON public.business_dna_profiles;
CREATE POLICY business_dna_select_member ON public.business_dna_profiles
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS business_dna_write_admin ON public.business_dna_profiles;
CREATE POLICY business_dna_write_admin ON public.business_dna_profiles
  FOR ALL TO authenticated
  USING (public.is_workspace_owner_or_admin(workspace_id))
  WITH CHECK (public.is_workspace_owner_or_admin(workspace_id));

-- payment_transactions & credit_ledger: read-only self-view for users; writes service_role only
DROP POLICY IF EXISTS payment_transactions_select_self ON public.payment_transactions;
CREATE POLICY payment_transactions_select_self ON public.payment_transactions
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS credit_ledger_select_self ON public.credit_ledger;
CREATE POLICY credit_ledger_select_self ON public.credit_ledger
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- admin_audit_logs: locked strictly to backend service_role
REVOKE ALL ON TABLE public.admin_audit_logs FROM anon, authenticated;
