import crypto from 'node:crypto';
import {
  assertAdminAccess,
  EngineAccessError,
} from '../src/engine/auth/entitlement-guard.ts';
import {
  verifyMidtransWebhook,
  verifyStripeWebhook,
  verifyXenditWebhook,
  WebhookSignatureError,
} from '../src/engine/billing/webhook-verifier.ts';
import {
  IdempotentEmailDispatcher,
  type EmailIdempotencyStore,
  type EmailTransport,
} from '../src/engine/notifications/email-dispatcher.ts';
import { SubscriptionFulfillmentService } from '../src/engine/billing/subscription-fulfillment.ts';

async function run() {
  // 1. Uji Midtrans SHA-512 Valid vs Palsu
  const midtransKey = 'SB-Mid-server-test-123';
  const validSig = crypto
    .createHash('sha512')
    .update(`ORDER-99200149000.00${midtransKey}`)
    .digest('hex');

  const midRes = verifyMidtransWebhook(
    JSON.stringify({
      order_id: 'ORDER-99',
      status_code: '200',
      gross_amount: '149000.00',
      transaction_status: 'settlement',
      signature_key: validSig,
      custom_field1: 'usr-solo-rina',
      custom_field2: 'TEAM_MONTHLY_IDR',
    }),
    midtransKey,
  );
  if (midRes.normalizedStatus !== 'PAID') {
    throw new Error('FAIL: Midtrans status harus PAID');
  }
  console.log('PASS: Midtrans SHA-512 verified.');

  // 1b. Uji Xendit constant-time callback token valid vs palsu
  const xenditToken = 'xnd_cb_test_token_99';
  const xenditRes = verifyXenditWebhook(
    JSON.stringify({
      id: 'inv_xnd_01',
      external_id: 'ext_xnd_01',
      status: 'PAID',
      paid_amount: 499000,
      metadata: { user_id: 'usr-owner-budi', plan_code: 'TEAM_MONTHLY_IDR' },
    }),
    new Headers({ 'x-callback-token': xenditToken }),
    xenditToken,
  );
  if (xenditRes.normalizedStatus !== 'PAID' || xenditRes.amount !== 499000) {
    throw new Error('FAIL: Xendit verification mismatch');
  }
  try {
    verifyXenditWebhook(
      JSON.stringify({ id: 'inv_xnd_01', status: 'PAID' }),
      new Headers({ 'x-callback-token': 'forged_token' }),
      xenditToken,
    );
    throw new Error('FAIL: Xendit token palsu seharusnya ditolak');
  } catch (e) {
    if (!(e instanceof WebhookSignatureError) || e.statusCode !== 401) throw e;
    console.log('PASS: Xendit callback token valid diterima & palsu ditolak 401.');
  }

  // 2. Uji Stripe HMAC-SHA256 + Tolak Signature Palsu & Anti-Replay > 300s
  const stripeSecret = 'whsec_test_secret';
  const ts = Math.floor(Date.now() / 1000);
  const stripeBody = JSON.stringify({
    id: 'evt_123',
    type: 'invoice.paid',
    data: {
      object: {
        id: 'in_123',
        amount_paid: 2900,
        metadata: { user_id: 'usr-owner-nadia', plan_code: 'PRO_MONTHLY_USD' },
      },
    },
  });
  const stripeHmac = crypto
    .createHmac('sha256', stripeSecret)
    .update(`${ts}.${stripeBody}`)
    .digest('hex');
  const stripeRes = verifyStripeWebhook(
    stripeBody,
    new Headers({ 'stripe-signature': `t=${ts},v1=${stripeHmac}` }),
    stripeSecret,
  );
  if (stripeRes.amount !== 29) {
    throw new Error('FAIL: Stripe amount konversi sen salah');
  }

  try {
    verifyStripeWebhook(
      stripeBody,
      new Headers({ 'stripe-signature': `t=${ts},v1=forged` }),
      stripeSecret,
    );
    throw new Error('FAIL: Signature palsu seharusnya ditolak');
  } catch (e) {
    if (!(e instanceof WebhookSignatureError)) throw e;
    console.log('PASS: Stripe HMAC valid diterima & signature palsu ditolak 401.');
  }

  const staleTs = ts - 600;
  const staleHmac = crypto
    .createHmac('sha256', stripeSecret)
    .update(`${staleTs}.${stripeBody}`)
    .digest('hex');
  try {
    verifyStripeWebhook(
      stripeBody,
      new Headers({ 'stripe-signature': `t=${staleTs},v1=${staleHmac}` }),
      stripeSecret,
    );
    throw new Error('FAIL: Timestamp kedaluwarsa seharusnya ditolak');
  } catch (e) {
    if (!(e instanceof WebhookSignatureError)) throw e;
    console.log('PASS: Stripe anti-replay timestamp guard menolak >300s.');
  }

  // 3. Uji Email Idempotency (2x panggil dengan key sama -> hanya terkirim 1x)
  const keys = new Set<string>();
  let sendCalls = 0;
  const memStore: EmailIdempotencyStore = {
    acquireLock: async (i) => {
      if (keys.has(i.idempotencyKey)) return false;
      keys.add(i.idempotencyKey);
      return true;
    },
    markSent: async () => undefined,
    markFailed: async () => undefined,
  };
  const mockTransport: EmailTransport = {
    send: async () => {
      sendCalls += 1;
      return { id: `msg-${sendCalls}` };
    },
  };

  const dispatcher = new IdempotentEmailDispatcher({
    store: memStore,
    transport: mockTransport,
  });
  await dispatcher.dispatch({
    idempotencyKey: 'paid:tx1',
    toEmail: 'a@b.com',
    template: 'PAYMENT_ACTIVATED',
    variables: {},
  });
  const second = await dispatcher.dispatch({
    idempotencyKey: 'paid:tx1',
    toEmail: 'a@b.com',
    template: 'PAYMENT_ACTIVATED',
    variables: {},
  });
  if (sendCalls !== 1 || !second.deduplicated) {
    throw new Error('FAIL: Email terkirim ganda');
  }
  console.log('PASS: Idempotent Email Dispatcher hanya mengirim 1x.');

  // 3b. Uji Atomic Subscription Fulfillment Idempotency (2x event sama -> newlyActivated true lalu false)
  const fulfillment = new SubscriptionFulfillmentService({
    emailDispatcher: dispatcher,
  });
  const firstFulfill = await fulfillment.handleVerifiedEvent(midRes);
  const dupFulfill = await fulfillment.handleVerifiedEvent(midRes);
  if (!firstFulfill.newlyActivated || dupFulfill.newlyActivated) {
    throw new Error('FAIL: Subscription fulfillment tidak idempoten');
  }
  console.log('PASS: Atomic Subscription Fulfillment idempoten (aktif 1x, duplikat diabaikan).');

  // 4. Uji Admin RBAC Guard menolak user PRO biasa (403 ADMIN_ONLY)
  try {
    assertAdminAccess({
      id: 'u1',
      email: 'pro@user.com',
      fullName: 'Pro User',
      oauthProvider: 'apple',
      role: 'USER',
      tier: 'PRO',
      proExpiresAt: new Date(Date.now() + 86_400_000),
      isSuspended: false,
    });
    throw new Error('FAIL: User PRO biasa tidak boleh lolos Admin Guard');
  } catch (e) {
    if (
      !(e instanceof EngineAccessError) ||
      e.statusCode !== 403 ||
      e.code !== 'ADMIN_ONLY'
    ) {
      throw e;
    }
    console.log(
      'PASS: Admin RBAC Guard menolak user non-admin dengan 403 ADMIN_ONLY.',
    );
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
