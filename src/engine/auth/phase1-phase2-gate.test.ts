import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { POST as handleOAuthSync } from '../../app/api/auth/oauth/sync/route.ts';
import { GET as handleAuthSession } from '../../app/api/auth/session/route.ts';
import { POST as handleOnboardingProvision } from '../../app/api/onboarding/provision/route.ts';
import {
  POST as handleBillingCheckout,
  GET as handleBillingCheckoutStatus,
} from '../../app/api/billing/checkout/route.ts';
import { GET as handleAdminMonitoring } from '../../app/api/admin/monitoring/route.ts';
import { POST as handleFormulaRun } from '../../app/api/formulas/run/route.ts';
import { evaluateRouteGuard } from '../../../middleware.ts';
import {
  sanitizeRedirectIntent,
  signOAuthSessionToken,
} from './session-verifier.ts';
import { SupabaseEngineRepository } from '../db/supabase-repository.ts';
import { SubscriptionFulfillmentService } from '../billing/subscription-fulfillment.ts';
import {
  verifyMidtransWebhook,
  verifyStripeWebhook,
  WebhookSignatureError,
} from '../billing/webhook-verifier.ts';
import {
  IdempotentEmailDispatcher,
  type EmailTransport,
} from '../notifications/email-dispatcher.ts';

function extractCookieValue(setCookieHeader: string | null): string {
  assert.ok(setCookieHeader, 'Set-Cookie header wajib ada');
  return setCookieHeader.split(';')[0] ?? '';
}

test('1. Open-Redirect Guard & Middleware redirect_intent preservation', () => {
  assert.equal(
    sanitizeRedirectIntent('/pricing?plan=TEAM_MONTHLY_IDR'),
    '/pricing?plan=TEAM_MONTHLY_IDR',
  );
  assert.equal(sanitizeRedirectIntent('/onboarding'), '/onboarding');
  assert.equal(sanitizeRedirectIntent('https://evil.com/phish'), '/pulse');
  assert.equal(sanitizeRedirectIntent('//evil.com/phish'), '/pulse');
  assert.equal(sanitizeRedirectIntent('javascript:alert(1)'), '/pulse');

  const req = new Request('http://localhost/settings/billing', { method: 'GET' });
  const decision = evaluateRouteGuard(req);
  assert.equal(decision.action, 'REDIRECT');
  assert.ok(decision.location?.includes('redirect_intent=%2Fsettings%2Fbilling'));
  assert.ok(decision.setCookieHeader?.includes('cil_redirect_intent='));
});

test('2. Apple Private Relay detection, first-login full_name preservation & 1x WELCOME email idempotency', async () => {
  const relayEmail = `relay-${crypto.randomBytes(4).toString('hex')}@privaterelay.appleid.com`;
  const repo = new SupabaseEngineRepository();

  // First login via Apple OAuth (sends fullName)
  const firstReq = new Request('http://localhost/api/auth/oauth/sync', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      host: 'localhost',
      origin: 'http://localhost',
    },
    body: JSON.stringify({
      provider: 'apple',
      email: relayEmail,
      fullName: 'Nadia Kusuma',
      redirectIntent: '/pricing?plan=SOLO_ANNUAL_IDR',
    }),
  });
  const firstRes = await handleOAuthSync(firstReq);
  assert.equal(firstRes.status, 200);
  const firstJson = (await firstRes.json()) as {
    isFirstLogin: boolean;
    user: { id: string; fullName: string | null; isPrivateRelay: boolean };
    redirectTo: string;
  };
  assert.equal(firstJson.isFirstLogin, true);
  assert.equal(firstJson.user.isPrivateRelay, true);
  assert.equal(firstJson.user.fullName, 'Nadia Kusuma');
  assert.equal(firstJson.redirectTo, '/pricing?plan=SOLO_ANNUAL_IDR');

  const sessionCookie = extractCookieValue(firstRes.headers.get('set-cookie'));
  assert.ok(sessionCookie.startsWith('cil_oauth_session='));

  // Repeat Apple login where Apple sends fullName: null
  const repeatReq = new Request('http://localhost/api/auth/oauth/sync', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      host: 'localhost',
      origin: 'http://localhost',
    },
    body: JSON.stringify({
      provider: 'apple',
      email: relayEmail,
      fullName: null,
    }),
  });
  const repeatRes = await handleOAuthSync(repeatReq);
  assert.equal(repeatRes.status, 200);
  const repeatJson = (await repeatRes.json()) as {
    isFirstLogin: boolean;
    user: { id: string; fullName: string | null; isPrivateRelay: boolean };
  };
  // First-login name MUST be preserved and WELCOME email MUST NOT fire twice
  assert.equal(repeatJson.isFirstLogin, false);
  assert.equal(repeatJson.user.fullName, 'Nadia Kusuma');

  const welcomeLog = await repo.getEmailDispatchLog(`welcome:${firstJson.user.id}`);
  assert.ok(welcomeLog, 'WELCOME email idempotency lock harus tercatat');

  // Verify GET /api/auth/session reads signed HttpOnly cookie cleanly
  const sessionRes = await handleAuthSession(
    new Request('http://localhost/api/auth/session', {
      headers: { cookie: sessionCookie },
    }),
  );
  assert.equal(sessionRes.status, 200);
  const sessionJson = (await sessionRes.json()) as {
    authenticated: boolean;
    user: { id: string; isPrivateRelay: boolean } | null;
  };
  assert.equal(sessionJson.authenticated, true);
  assert.equal(sessionJson.user?.id, firstJson.user.id);
  assert.equal(sessionJson.user?.isPrivateRelay, true);
});

test('3. Diagnostic Onboarding Atomic Workspace Provisioner (Solo vs Multi-Branch)', async () => {
  const freeToken = signOAuthSessionToken({
    userId: 'usr-solo-rina',
    email: 'rina.creator@studio.id',
    provider: 'google',
  }).token;

  // Solo Creator -> SOLOPRENEUR preset (no hr_payroll)
  const soloRes = await handleOnboardingProvision(
    new Request('http://localhost/api/onboarding/provision', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: `cil_oauth_session=${freeToken}`,
        host: 'localhost',
        origin: 'http://localhost',
      },
      body: JSON.stringify({
        businessName: 'Studio Rina Visual',
        sector: 'creator',
        teamScale: 'solo',
        costMethod: 'project_rate',
        minMarginPct: 40,
        salesChannels: ['Instagram & TikTok', 'Website Langsung'],
        toneOfVoice: 'Elegan & Editorial',
        goal90d: 'Meningkatkan retainer klien',
      }),
    }),
  );
  assert.equal(soloRes.status, 201);
  const soloJson = (await soloRes.json()) as {
    workspace: { package_preset: string; enabled_modules: string[] };
    blueprint: { packagePreset: string; enabledModules: string[] };
    redirectTo: string;
  };
  assert.equal(soloJson.workspace.package_preset, 'SOLOPRENEUR');
  assert.equal(soloJson.blueprint.packagePreset, 'SOLOPRENEUR');
  assert.equal(soloJson.workspace.enabled_modules.includes('hr_payroll'), false);
  assert.equal(soloJson.redirectTo, '/pulse');

  // Multi-Branch F&B -> SCALE preset (includes multi_branch & hr_payroll)
  const scaleRes = await handleOnboardingProvision(
    new Request('http://localhost/api/onboarding/provision', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: `cil_oauth_session=${freeToken}`,
        host: 'localhost',
        origin: 'http://localhost',
      },
      body: JSON.stringify({
        businessName: 'Kopi Senja Nusantara',
        sector: 'fnb',
        teamScale: 'multi_branch',
        costMethod: 'recipe_bom',
        minMarginPct: 35,
        salesChannels: ['Toko Fisik / POS', 'GoFood / GrabFood'],
        toneOfVoice: 'Hangat & Profesional',
        goal90d: 'Ekspansi 3 cabang',
      }),
    }),
  );
  assert.equal(scaleRes.status, 201);
  const scaleJson = (await scaleRes.json()) as {
    workspace: { package_preset: string; enabled_modules: string[] };
  };
  assert.equal(scaleJson.workspace.package_preset, 'SCALE');
  assert.equal(scaleJson.workspace.enabled_modules.includes('multi_branch_sync'), true);
  assert.equal(scaleJson.workspace.enabled_modules.includes('hr_payroll'), true);
});

test('4. Access Matrix (Guest / Free / PRO / Admin) & 403 PRO_REQUIRED Server Gate', async () => {
  // Guest -> 401 on checkout & admin monitoring
  const guestCheckout = await handleBillingCheckout(
    new Request('http://localhost/api/billing/checkout', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        host: 'localhost',
        origin: 'http://localhost',
      },
      body: JSON.stringify({ planCode: 'TEAM_MONTHLY_IDR', gateway: 'xendit' }),
    }),
  );
  assert.equal(guestCheckout.status, 401);

  const guestAdmin = await handleAdminMonitoring(
    new Request('http://localhost/api/admin/monitoring'),
  );
  assert.equal(guestAdmin.status, 401);

  // Free user -> 403 PRO_REQUIRED on PRO-only formula, 403 ADMIN_ONLY on /api/admin/monitoring
  const freeToken = signOAuthSessionToken({
    userId: 'usr-solo-rina',
    email: 'rina.creator@studio.id',
    provider: 'google',
  }).token;
  const freeFormulaRes = await handleFormulaRun(
    new Request('http://localhost/api/formulas/run', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: `cil_oauth_session=${freeToken}`,
        host: 'localhost',
        origin: 'http://localhost',
      },
      body: JSON.stringify({
        formulaId: 'studio.short_promo_video',
        userIntent: 'Buat video promo koleksi baru',
      }),
    }),
  );
  assert.equal(freeFormulaRes.status, 403);
  const freeFormulaJson = (await freeFormulaRes.json()) as { code?: string };
  assert.equal(freeFormulaJson.code, 'PRO_REQUIRED');

  const freeAdminRes = await handleAdminMonitoring(
    new Request('http://localhost/api/admin/monitoring', {
      headers: { cookie: `cil_oauth_session=${freeToken}` },
    }),
  );
  assert.equal(freeAdminRes.status, 403);

  // PRO user -> Allowed on PRO formula (202), denied on Admin monitoring (403)
  const proToken = signOAuthSessionToken({
    userId: 'usr-owner-budi',
    email: 'budi.kopi@nusantara.id',
    provider: 'google',
  }).token;
  const proFormulaRes = await handleFormulaRun(
    new Request('http://localhost/api/formulas/run', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: `cil_oauth_session=${proToken}`,
        host: 'localhost',
        origin: 'http://localhost',
      },
      body: JSON.stringify({
        formulaId: 'studio.short_promo_video',
        userIntent: 'Buat video promo kopi gula aren',
      }),
    }),
  );
  assert.equal(proFormulaRes.status, 202);

  const proAdminRes = await handleAdminMonitoring(
    new Request('http://localhost/api/admin/monitoring', {
      headers: { cookie: `cil_oauth_session=${proToken}` },
    }),
  );
  assert.equal(proAdminRes.status, 403);

  // Admin user -> 200 on /api/admin/monitoring
  const adminToken = signOAuthSessionToken({
    userId: 'admin-root',
    email: 'clipopaentertainment@gmail.com',
    provider: 'google',
  }).token;
  const adminRes = await handleAdminMonitoring(
    new Request('http://localhost/api/admin/monitoring', {
      headers: { cookie: `cil_oauth_session=${adminToken}` },
    }),
  );
  assert.equal(adminRes.status, 200);
});

test('5. End-to-End Billing Funnel: Checkout Idempotency, Webhook Crypto, Atomic PRO Fulfillment & Email Idempotency', async () => {
  // A. Crypto webhook checks (Midtrans SHA-512 & Stripe HMAC-SHA256)
  const midtransKey = 'SB-Mid-server-test-secret';
  const orderId = 'tx_mid_01';
  const sig = crypto
    .createHash('sha512')
    .update(`${orderId}200399000.00${midtransKey}`)
    .digest('hex');
  const validMidtrans = verifyMidtransWebhook(
    JSON.stringify({
      order_id: orderId,
      status_code: '200',
      gross_amount: '399000.00',
      signature_key: sig,
      transaction_status: 'settlement',
      transaction_id: 'mid-evt-01',
      custom_field1: 'usr-free-maya',
      custom_field2: 'TEAM_MONTHLY_IDR',
    }),
    midtransKey,
  );
  assert.equal(validMidtrans.normalizedStatus, 'PAID');
  assert.throws(
    () =>
      verifyMidtransWebhook(
        JSON.stringify({
          order_id: orderId,
          status_code: '200',
          gross_amount: '399000.00',
          signature_key: 'forged',
          transaction_status: 'settlement',
        }),
        midtransKey,
      ),
    WebhookSignatureError,
  );

  const stripeSecret = 'whsec_test_secret_123';
  const stripePayload = JSON.stringify({
    id: 'evt_stripe_01',
    type: 'checkout.session.completed',
    data: {
      object: {
        id: 'cs_test_01',
        amount_total: 2900,
        currency: 'usd',
        metadata: {
          user_id: 'usr-free-maya',
          plan_code: 'PRO_MONTHLY_USD',
          external_tx_id: 'tx_stripe_01',
        },
      },
    },
  });
  const ts = Math.floor(Date.now() / 1000);
  const stripeSig = crypto
    .createHmac('sha256', stripeSecret)
    .update(`${ts}.${stripePayload}`)
    .digest('hex');
  const validStripe = verifyStripeWebhook(
    stripePayload,
    new Headers({ 'stripe-signature': `t=${ts},v1=${stripeSig}` }),
    stripeSecret,
  );
  assert.equal(validStripe.normalizedStatus, 'PAID');

  // B. Real Checkout + Deduplication + PAYMENT_PENDING + PAID Activation + Anti-IDOR
  const repo = new SupabaseEngineRepository();
  const { user: billingUser } = await repo.upsertOAuthUser({
    email: `billing-${crypto.randomBytes(4).toString('hex')}@privaterelay.appleid.com`,
    fullName: 'Maya Lestari',
    oauthProvider: 'apple',
  });

  const userToken = signOAuthSessionToken({
    userId: billingUser.id,
    email: billingUser.email,
    provider: 'apple',
  }).token;
  const otherUserToken = signOAuthSessionToken({
    userId: 'usr-solo-rina',
    email: 'rina.creator@studio.id',
    provider: 'google',
  }).token;

  const idemKey = `test-checkout-${crypto.randomBytes(4).toString('hex')}`;
  const checkoutReq1 = new Request('http://localhost/api/billing/checkout', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'idempotency-key': idemKey,
      cookie: `cil_oauth_session=${userToken}`,
      host: 'localhost',
      origin: 'http://localhost',
    },
    body: JSON.stringify({
      planCode: 'TEAM_MONTHLY_IDR',
      gateway: 'xendit',
      paymentMethod: 'QRIS',
    }),
  });
  const checkoutRes1 = await handleBillingCheckout(checkoutReq1);
  assert.equal(checkoutRes1.status, 201);
  const c1 = (await checkoutRes1.json()) as { txId: string; deduplicated: boolean };
  assert.equal(c1.deduplicated, false);

  // Repeat click with same Idempotency-Key -> deduplicated
  const checkoutRes2 = await handleBillingCheckout(
    new Request('http://localhost/api/billing/checkout', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'idempotency-key': idemKey,
        cookie: `cil_oauth_session=${userToken}`,
        host: 'localhost',
        origin: 'http://localhost',
      },
      body: JSON.stringify({
        planCode: 'TEAM_MONTHLY_IDR',
        gateway: 'xendit',
        paymentMethod: 'QRIS',
      }),
    }),
  );
  assert.equal(checkoutRes2.status, 200);
  const c2 = (await checkoutRes2.json()) as { txId: string; deduplicated: boolean };
  assert.equal(c2.deduplicated, true);
  assert.equal(c2.txId, c1.txId);

  // Anti-IDOR: another user polling txId MUST get 403
  const idorRes = await handleBillingCheckoutStatus(
    new Request(
      `http://localhost/api/billing/checkout/status?txId=${encodeURIComponent(c1.txId)}`,
      { headers: { cookie: `cil_oauth_session=${otherUserToken}` } },
    ),
  );
  assert.equal(idorRes.status, 403);

  // Verify PAYMENT_PENDING email lock recorded
  const pendingEmailLog = await repo.getEmailDispatchLog(
    `email:pending:xendit:${c1.txId}`,
  );
  assert.ok(pendingEmailLog, 'PAYMENT_PENDING email lock harus tercatat');

  // C. Webhook PAID Fulfillment + Replay Idempotency + Mock Email Transport
  const sentTemplates: string[] = [];
  const mockTransport: EmailTransport = {
    async send(params) {
      sentTemplates.push(`${params.subject}`);
      return { id: `mock-msg-${sentTemplates.length}` };
    },
  };

  const prevResend = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = 're_test_mock_only';
  try {
    const dispatcher = new IdempotentEmailDispatcher({ transport: mockTransport });
    const fulfillment = new SubscriptionFulfillmentService({
      emailDispatcher: dispatcher,
    });

    const paidEvent = {
      gateway: 'xendit' as const,
      externalEventId: `evt_${c1.txId}`,
      externalTxId: c1.txId,
      eventType: 'invoice.paid',
      normalizedStatus: 'PAID' as const,
      userId: billingUser.id,
      planCode: 'TEAM_MONTHLY_IDR',
      currency: 'IDR' as const,
      amount: 399_000,
      rawPayload: { status: 'PAID' },
    };

    const firstFulfill = await fulfillment.handleVerifiedEvent(paidEvent);
    assert.equal(firstFulfill.processed, true);
    assert.equal(firstFulfill.newlyActivated, true);

    // Duplicate webhook replay -> MUST NOT re-grant or resend email
    const replayFulfill = await fulfillment.handleVerifiedEvent(paidEvent);
    assert.equal(replayFulfill.processed, true);
    assert.equal(replayFulfill.newlyActivated, false);
    assert.equal(
      sentTemplates.filter((s) => s.includes('Akses PRO Aktif')).length,
      1,
      'PAYMENT_ACTIVATED email harus terkirim tepat 1x',
    );

    // Owner polling /api/billing/checkout/status now sees PAID + effectiveTier PRO
    const statusRes = await handleBillingCheckoutStatus(
      new Request(
        `http://localhost/api/billing/checkout/status?txId=${encodeURIComponent(c1.txId)}`,
        { headers: { cookie: `cil_oauth_session=${userToken}` } },
      ),
    );
    assert.equal(statusRes.status, 200);
    const statusJson = (await statusRes.json()) as {
      status: string;
      effectiveTier: string;
    };
    assert.equal(statusJson.status, 'PAID');
    assert.equal(statusJson.effectiveTier, 'PRO');

    // FAILED webhook -> sends PAYMENT_FAILED exactly 1x even on replay
    const failedTxId = `tx_failed_${crypto.randomBytes(4).toString('hex')}`;
    const failedEvent = {
      gateway: 'xendit' as const,
      externalEventId: `evt_${failedTxId}`,
      externalTxId: failedTxId,
      eventType: 'invoice.expired',
      normalizedStatus: 'FAILED' as const,
      userId: billingUser.id,
      planCode: 'TEAM_MONTHLY_IDR',
      currency: 'IDR' as const,
      amount: 399_000,
      rawPayload: { status: 'EXPIRED' },
    };
    await fulfillment.handleVerifiedEvent(failedEvent);
    await fulfillment.handleVerifiedEvent(failedEvent);
    assert.equal(
      sentTemplates.filter((s) => s.includes('Pembayaran belum berhasil')).length,
      1,
      'PAYMENT_FAILED email harus terkirim tepat 1x',
    );
  } finally {
    if (prevResend === undefined) {
      delete process.env.RESEND_API_KEY;
    } else {
      process.env.RESEND_API_KEY = prevResend;
    }
  }
});
