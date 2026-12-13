-- ============================================================================
-- 003_billing_email_idempotency.sql
-- Webhook Audit Logs, Idempotent Email Ledger & Atomic Subscription Fulfillment
-- ============================================================================

-- 1. WEBHOOK EVENT LOGS (Monitoring Admin & Anti-Replay)
CREATE TABLE IF NOT EXISTS public.webhook_event_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gateway TEXT NOT NULL CHECK (gateway IN ('xendit', 'midtrans', 'stripe', 'paypal', 'lemonsqueezy')),
  external_event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  processing_status TEXT NOT NULL DEFAULT 'RECEIVED'
    CHECK (processing_status IN ('RECEIVED', 'PROCESSED', 'IGNORED', 'FAILED')),
  error_message TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (gateway, external_event_id)
);

CREATE INDEX IF NOT EXISTS idx_webhook_logs_status
  ON public.webhook_event_logs(processing_status, created_at DESC);

-- 2. EMAIL DISPATCH LOGS (Garansi 1x Kirim / Anti-Email Ganda)
CREATE TABLE IF NOT EXISTS public.email_dispatch_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key TEXT UNIQUE NOT NULL,
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  recipient_email TEXT NOT NULL,
  template_code TEXT NOT NULL CHECK (
    template_code IN (
      'WELCOME',
      'PAYMENT_PENDING',
      'PAYMENT_ACTIVATED',
      'PAYMENT_FAILED',
      'SUBSCRIPTION_EXPIRING',
      'ADMIN_WEBHOOK_ALERT'
    )
  ),
  provider_message_id TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SENT', 'FAILED')),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_email_logs_user
  ON public.email_dispatch_logs(user_id, created_at DESC);

-- Kunci RLS: Hanya diakses oleh Backend Service Role
ALTER TABLE public.webhook_event_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_dispatch_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.webhook_event_logs FROM anon, authenticated;
REVOKE ALL ON TABLE public.email_dispatch_logs FROM anon, authenticated;

-- 3. FUNGSI ATOMIK AKTIVASI LANGGANAN & FAIR-USE CAPACITY
CREATE OR REPLACE FUNCTION public.fulfill_subscription_payment(
  p_user_id UUID,
  p_gateway TEXT,
  p_external_tx_id TEXT,
  p_plan_code TEXT,
  p_currency TEXT,
  p_amount NUMERIC,
  p_pro_days INTEGER,
  p_fair_use_allowance INTEGER,
  p_webhook_payload JSONB
) RETURNS TABLE (
  newly_activated BOOLEAN,
  new_expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_status TEXT;
  v_current_expiry TIMESTAMPTZ;
  v_calculated_expiry TIMESTAMPTZ;
BEGIN
  -- Kunci baris user untuk mencegah race condition webhook ganda
  SELECT pro_expires_at INTO v_current_expiry
  FROM public.users
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User % tidak ditemukan saat fulfillment pembayaran', p_user_id;
  END IF;

  -- Cek apakah external_tx_id sudah pernah berstatus PAID
  SELECT status INTO v_existing_status
  FROM public.payment_transactions
  WHERE external_tx_id = p_external_tx_id
  FOR UPDATE;

  IF v_existing_status = 'PAID' THEN
    RETURN QUERY SELECT FALSE, v_current_expiry;
    RETURN;
  END IF;

  -- Upsert transaksi menjadi PAID
  INSERT INTO public.payment_transactions (
    user_id, gateway, external_tx_id, plan_code, currency, amount,
    credits_granted, pro_days_granted, status, webhook_payload, updated_at
  )
  VALUES (
    p_user_id, p_gateway, p_external_tx_id, p_plan_code, p_currency, p_amount,
    p_fair_use_allowance, p_pro_days, 'PAID', p_webhook_payload, now()
  )
  ON CONFLICT (external_tx_id) DO UPDATE SET
    status = 'PAID',
    credits_granted = EXCLUDED.credits_granted,
    pro_days_granted = EXCLUDED.pro_days_granted,
    webhook_payload = EXCLUDED.webhook_payload,
    updated_at = now();

  -- Perpanjang dari sisa masa aktif (jika perpanjangan lebih awal) atau dari waktu sekarang
  v_calculated_expiry := GREATEST(COALESCE(v_current_expiry, now()), now())
    + make_interval(days => p_pro_days);

  UPDATE public.users
  SET
    tier = 'PRO',
    pro_expires_at = v_calculated_expiry,
    updated_at = now()
  WHERE id = p_user_id;

  -- Catat kapasitas fair-use bulanan secara senyap di ledger internal (anti-duplikat)
  IF p_fair_use_allowance > 0 THEN
    INSERT INTO public.credit_ledger (
      user_id, entry_type, amount, idempotency_key, metadata
    )
    VALUES (
      p_user_id,
      'TOPUP',
      p_fair_use_allowance,
      'sub_allowance:' || p_gateway || ':' || p_external_tx_id,
      jsonb_build_object('plan_code', p_plan_code, 'currency', p_currency, 'amount', p_amount)
    )
    ON CONFLICT (idempotency_key) DO NOTHING;
  END IF;

  RETURN QUERY SELECT TRUE, v_calculated_expiry;
END;
$$;

REVOKE ALL ON FUNCTION public.fulfill_subscription_payment(
  UUID, TEXT, TEXT, TEXT, TEXT, NUMERIC, INTEGER, INTEGER, JSONB
) FROM PUBLIC, anon, authenticated;
