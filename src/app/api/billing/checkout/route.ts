import crypto from 'node:crypto';
import {
  resolvePlanQuoteByCode,
  type CheckoutGateway,
  type CheckoutPaymentMethod,
} from '../../../../data/pricingPlans.ts';
import { EngineAccessError } from '../../../../engine/auth/entitlement-guard.ts';
import {
  assertSameOrigin,
  resolveVerifiedSession,
} from '../../../../engine/auth/session-verifier.ts';
import { SupabaseEngineRepository } from '../../../../engine/db/supabase-repository.ts';
import { IdempotentEmailDispatcher } from '../../../../engine/notifications/email-dispatcher.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface CheckoutSessionRecord {
  txId: string;
  userId: string;
  planCode: string;
  planName: string;
  currency: 'IDR' | 'USD';
  amount: number;
  gateway: CheckoutGateway;
  paymentMethod: CheckoutPaymentMethod;
  checkoutUrl: string;
  sandboxMode: boolean;
  createdAt: number;
}

const checkoutIdempotencyCache = new Map<string, CheckoutSessionRecord>();

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function resolveAppBaseUrl(req: Request): string {
  const configured = (
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.APP_URL ??
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  const host =
    req.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    req.headers.get('host')?.trim() ||
    'localhost:3000';
  const proto = host.startsWith('localhost') ? 'http' : 'https';
  return `${proto}://${host}`;
}

async function createGatewayCheckoutUrl(params: {
  gateway: CheckoutGateway;
  txId: string;
  amount: number;
  currency: 'IDR' | 'USD';
  planName: string;
  userEmail: string;
  userId: string;
  planCode: string;
  successUrl: string;
  cancelUrl: string;
}): Promise<{ checkoutUrl: string; sandboxMode: boolean }> {
  // 1. Live Xendit Invoice API if XENDIT_SECRET_KEY is configured
  const xenditKey = process.env.XENDIT_SECRET_KEY?.trim();
  if (params.gateway === 'xendit' && xenditKey) {
    const auth = Buffer.from(`${xenditKey}:`).toString('base64');
    const res = await fetch('https://api.xendit.co/v2/invoices', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        external_id: `${params.userId}:${params.planCode}:${params.txId}`,
        amount: Math.round(params.amount),
        currency: 'IDR',
        payer_email: params.userEmail,
        description: `Langganan Workspace ${params.planName}`,
        success_redirect_url: params.successUrl,
        failure_redirect_url: params.cancelUrl,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { invoice_url?: string };
      if (data.invoice_url) {
        return { checkoutUrl: data.invoice_url, sandboxMode: false };
      }
    }
  }

  // 2. Live Stripe Checkout Session if STRIPE_SECRET_KEY is configured
  const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (params.gateway === 'stripe' && stripeKey) {
    const form = new URLSearchParams({
      mode: 'payment',
      success_url: params.successUrl,
      cancel_url: params.cancelUrl,
      customer_email: params.userEmail,
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': 'usd',
      'line_items[0][price_data][unit_amount]': String(Math.round(params.amount * 100)),
      'line_items[0][price_data][product_data][name]': `Workspace ${params.planName}`,
      'metadata[user_id]': params.userId,
      'metadata[plan_code]': params.planCode,
      'metadata[external_tx_id]': params.txId,
    });
    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      signal: AbortSignal.timeout(10_000),
      body: form.toString(),
    });
    if (res.ok) {
      const data = (await res.json()) as { url?: string };
      if (data.url) {
        return { checkoutUrl: data.url, sandboxMode: false };
      }
    }
  }

  // 3. Preview / Sandbox deterministic checkout return path
  const separator = params.successUrl.includes('?') ? '&' : '?';
  return {
    checkoutUrl: `${params.successUrl}${separator}sandbox=1`,
    sandboxMode: true,
  };
}

/**
 * POST /api/billing/checkout
 * - Authenticated + Same-Origin + Idempotency-Key protected
 * - Inserts `PENDING` row in `payment_transactions`
 * - Calls real Xendit/Stripe Checkout when keys are configured, or sandbox checkout URL
 * - Dispatches idempotent `PAYMENT_PENDING` email for async methods (QRIS / VA / E-Wallet)
 */
export async function POST(req: Request): Promise<Response> {
  try {
    assertSameOrigin(req);

    const repo = new SupabaseEngineRepository();
    const session = await resolveVerifiedSession(req, repo);
    if (!session.authenticated || !session.user) {
      return jsonResponse(
        {
          code: 'UNAUTHENTICATED',
          error: 'Silakan masuk dengan Google atau Apple untuk melanjutkan aktivasi paket.',
          redirectIntent: '/pricing',
        },
        401,
      );
    }

    if (session.user.isSuspended) {
      return jsonResponse(
        {
          code: 'ACCOUNT_SUSPENDED',
          error: 'Akun sedang ditangguhkan dan tidak dapat melakukan checkout.',
        },
        403,
      );
    }

    const body = (await req.json().catch(() => null)) as {
      planCode?: unknown;
      gateway?: unknown;
      paymentMethod?: unknown;
    } | null;

    const planCode =
      typeof body?.planCode === 'string' ? body.planCode.trim().toUpperCase() : '';
    const quote = resolvePlanQuoteByCode(planCode);
    if (!quote) {
      return jsonResponse(
        { code: 'INVALID_PLAN_CODE', error: 'Kode paket langganan tidak dikenali.' },
        400,
      );
    }

    const gateway: CheckoutGateway =
      quote.currency === 'USD'
        ? 'stripe'
        : body?.gateway === 'midtrans'
          ? 'midtrans'
          : 'xendit';

    const paymentMethod: CheckoutPaymentMethod =
      quote.currency === 'USD'
        ? 'CARD'
        : body?.paymentMethod === 'VA' ||
            body?.paymentMethod === 'EWALLET' ||
            body?.paymentMethod === 'QRIS'
          ? body.paymentMethod
          : 'QRIS';

    // Idempotency protection (anti-double checkout click)
    const rawIdemKey = req.headers.get('idempotency-key')?.trim();
    const scopedIdemKey = rawIdemKey
      ? `${session.user.id}:${rawIdemKey.slice(0, 120)}`
      : null;

    if (scopedIdemKey) {
      const cached = checkoutIdempotencyCache.get(scopedIdemKey);
      if (cached && Date.now() - cached.createdAt < 5 * 60 * 1000) {
        return jsonResponse({
          txId: cached.txId,
          status: 'PENDING',
          planCode: cached.planCode,
          planName: cached.planName,
          currency: cached.currency,
          amount: cached.amount,
          gateway: cached.gateway,
          paymentMethod: cached.paymentMethod,
          checkoutUrl: cached.checkoutUrl,
          sandboxMode: cached.sandboxMode,
          deduplicated: true,
        });
      }
    }

    const txId = `tx_${gateway}_${crypto.randomBytes(8).toString('hex')}`;
    const baseUrl = resolveAppBaseUrl(req);
    const successUrl = `${baseUrl}/checkout/success?txId=${encodeURIComponent(txId)}&plan=${encodeURIComponent(quote.planCode)}&gateway=${encodeURIComponent(gateway)}`;
    const cancelUrl = `${baseUrl}/pricing?retry=${encodeURIComponent(quote.planCode)}`;

    await repo.upsertPaymentTransaction({
      user_id: session.user.id,
      gateway,
      external_tx_id: txId,
      plan_code: quote.planCode,
      currency: quote.currency,
      amount: quote.amount,
      status: 'PENDING',
      webhook_payload: {
        payment_method: paymentMethod,
        initiated_at: new Date().toISOString(),
      },
    });

    const { checkoutUrl, sandboxMode } = await createGatewayCheckoutUrl({
      gateway,
      txId,
      amount: quote.amount,
      currency: quote.currency,
      planName: `${quote.plan.name} (${quote.cycle === 'annual' ? 'Tahunan' : 'Bulanan'})`,
      userEmail: session.user.email,
      userId: session.user.id,
      planCode: quote.planCode,
      successUrl,
      cancelUrl,
    });

    // Kirim email PAYMENT_PENDING idempotent 1x untuk metode async (VA / QRIS / E-Wallet)
    const isAsyncMethod =
      paymentMethod === 'VA' ||
      paymentMethod === 'QRIS' ||
      paymentMethod === 'EWALLET';
    if (isAsyncMethod) {
      const idempotencyKey = `email:pending:${gateway}:${txId}`;
      if (process.env.RESEND_API_KEY) {
        const dispatcher = new IdempotentEmailDispatcher();
        await dispatcher
          .dispatch({
            idempotencyKey,
            userId: session.user.id,
            toEmail: session.user.email,
            template: 'PAYMENT_PENDING',
            variables: {
              userName: session.user.fullName ?? 'Rekan Bisnis',
              txId,
              amountFormatted: quote.formattedAmount,
              checkoutUrl,
            },
          })
          .catch(() => undefined);
      } else {
        await repo.acquireEmailDispatchLock({
          idempotency_key: idempotencyKey,
          user_id: session.user.id,
          recipient_email: session.user.email,
          template_code: 'PAYMENT_PENDING',
        });
      }
    }

    const record: CheckoutSessionRecord = {
      txId,
      userId: session.user.id,
      planCode: quote.planCode,
      planName: quote.plan.name,
      currency: quote.currency,
      amount: quote.amount,
      gateway,
      paymentMethod,
      checkoutUrl,
      sandboxMode,
      createdAt: Date.now(),
    };
    if (scopedIdemKey) {
      checkoutIdempotencyCache.set(scopedIdemKey, record);
    }

    return jsonResponse(
      {
        txId,
        status: 'PENDING',
        planCode: quote.planCode,
        planName: quote.plan.name,
        currency: quote.currency,
        amount: quote.amount,
        amountFormatted: quote.formattedAmount,
        gateway,
        paymentMethod,
        checkoutUrl,
        sandboxMode,
        deduplicated: false,
      },
      201,
    );
  } catch (err) {
    if (err instanceof EngineAccessError) {
      return jsonResponse({ code: err.code, error: err.message }, err.statusCode);
    }
    const msg =
      err instanceof Error ? err.message : 'Gagal membuat sesi pembayaran.';
    return jsonResponse({ code: 'CHECKOUT_FAILED', error: msg }, 500);
  }
}

/**
 * GET /api/billing/checkout/status?txId=...
 * Server-side status polling for `/checkout/success` (Anti-IDOR verified by session owner).
 */
export async function GET(req: Request): Promise<Response> {
  try {
    const repo = new SupabaseEngineRepository();
    const session = await resolveVerifiedSession(req, repo);
    if (!session.authenticated || !session.user) {
      return jsonResponse(
        { code: 'UNAUTHENTICATED', error: 'Sesi tidak terautentikasi.' },
        401,
      );
    }

    const url = new URL(req.url, 'http://localhost');
    const txId = (url.searchParams.get('txId') ?? '').trim();
    if (!txId) {
      return jsonResponse({ error: 'Parameter txId wajib disertakan.' }, 400);
    }

    const tx = await repo.getPaymentTransactionByExternalId(txId);
    if (!tx) {
      return jsonResponse({ error: 'Transaksi tidak ditemukan.' }, 404);
    }
    if (tx.user_id !== session.user.id && session.user.role !== 'ADMIN') {
      return jsonResponse({ error: 'Akses transaksi ditolak.' }, 403);
    }

    const quote = resolvePlanQuoteByCode(tx.plan_code);
    return jsonResponse({
      txId: tx.external_tx_id,
      status: tx.status,
      planCode: tx.plan_code,
      planName: quote?.plan.name ?? 'PRO Workspace',
      currency: tx.currency,
      amount: tx.amount,
      gateway: tx.gateway,
      effectiveTier: session.effectiveTier,
      proExpiresAt: session.user.proExpiresAt?.toISOString() ?? null,
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Gagal memuat status pembayaran.';
    return jsonResponse({ error: msg }, 500);
  }
}
