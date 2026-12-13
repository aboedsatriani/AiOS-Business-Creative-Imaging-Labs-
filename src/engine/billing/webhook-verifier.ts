import crypto from 'node:crypto';

export type SupportedGateway = 'xendit' | 'midtrans' | 'stripe';
export type NormalizedPaymentStatus =
  | 'PAID'
  | 'PENDING'
  | 'FAILED'
  | 'EXPIRED'
  | 'REFUNDED';

export interface VerifiedWebhookEvent {
  gateway: SupportedGateway;
  externalEventId: string;
  externalTxId: string;
  eventType: string;
  normalizedStatus: NormalizedPaymentStatus;
  userId: string;
  planCode: string;
  currency: 'IDR' | 'USD';
  amount: number;
  rawPayload: Record<string, unknown>;
}

export class WebhookSignatureError extends Error {
  public readonly statusCode = 401;
  constructor(gateway: string, reason: string) {
    super(`[Webhook:${gateway}] ${reason}`);
    this.name = 'WebhookSignatureError';
  }
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * 1. XENDIT (IDR - QRIS, VA, E-Wallet, Kartu Kredit)
 * Memverifikasi header x-callback-token secara constant-time.
 */
export function verifyXenditWebhook(
  rawBody: string,
  headers: Headers,
  expectedToken = process.env.XENDIT_WEBHOOK_TOKEN ?? '',
): VerifiedWebhookEvent {
  const incomingToken = headers.get('x-callback-token') ?? '';
  if (
    !expectedToken ||
    !incomingToken ||
    !safeEqualString(incomingToken, expectedToken)
  ) {
    throw new WebhookSignatureError('xendit', 'Callback token tidak valid.');
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    throw new WebhookSignatureError('xendit', 'Payload JSON tidak valid.');
  }

  const rawStatus = String(payload.status ?? '').toUpperCase();
  const metadata = (payload.metadata ?? {}) as Record<string, unknown>;

  let normalizedStatus: NormalizedPaymentStatus = 'PENDING';
  if (rawStatus === 'PAID' || rawStatus === 'SETTLED') {
    normalizedStatus = 'PAID';
  } else if (rawStatus === 'EXPIRED') {
    normalizedStatus = 'EXPIRED';
  } else if (rawStatus === 'FAILED') {
    normalizedStatus = 'FAILED';
  }

  const externalTxId = String(payload.external_id ?? payload.id ?? '');
  const userId = String(metadata.user_id ?? '');
  const planCode = String(metadata.plan_code ?? 'PRO_MONTHLY_IDR');

  if (!externalTxId || !userId) {
    throw new WebhookSignatureError(
      'xendit',
      'Payload tidak memuat external_id atau metadata.user_id.',
    );
  }

  return {
    gateway: 'xendit',
    externalEventId: `xendit:${String(payload.id ?? externalTxId)}:${rawStatus}`,
    externalTxId,
    eventType: `invoice.${rawStatus.toLowerCase()}`,
    normalizedStatus,
    userId,
    planCode,
    currency: 'IDR',
    amount: Number(payload.paid_amount ?? payload.amount ?? 0),
    rawPayload: payload,
  };
}

/**
 * 2. MIDTRANS (IDR - QRIS, GoPay, VA)
 * Memverifikasi SHA-512(order_id + status_code + gross_amount + serverKey).
 */
export function verifyMidtransWebhook(
  rawBody: string,
  serverKey = process.env.MIDTRANS_SERVER_KEY ?? '',
): VerifiedWebhookEvent {
  if (!serverKey) {
    throw new WebhookSignatureError(
      'midtrans',
      'MIDTRANS_SERVER_KEY belum dikonfigurasi.',
    );
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    throw new WebhookSignatureError('midtrans', 'Payload JSON tidak valid.');
  }

  const orderId = String(payload.order_id ?? '');
  const statusCode = String(payload.status_code ?? '');
  const grossAmount = String(payload.gross_amount ?? '');
  const signatureKey = String(payload.signature_key ?? '');

  const expectedSignature = crypto
    .createHash('sha512')
    .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
    .digest('hex');

  if (!signatureKey || !safeEqualString(signatureKey, expectedSignature)) {
    throw new WebhookSignatureError(
      'midtrans',
      'SHA-512 signature_key tidak cocok.',
    );
  }

  const txStatus = String(payload.transaction_status ?? '').toLowerCase();
  const fraudStatus = String(payload.fraud_status ?? 'accept').toLowerCase();

  let normalizedStatus: NormalizedPaymentStatus = 'PENDING';
  if (
    txStatus === 'settlement' ||
    (txStatus === 'capture' && fraudStatus === 'accept')
  ) {
    normalizedStatus = 'PAID';
  } else if (txStatus === 'expire') {
    normalizedStatus = 'EXPIRED';
  } else if (txStatus === 'deny' || txStatus === 'cancel') {
    normalizedStatus = 'FAILED';
  } else if (txStatus === 'refund' || txStatus === 'partial_refund') {
    normalizedStatus = 'REFUNDED';
  }

  // Konvensi custom_field1 = user_id, custom_field2 = plan_code saat create Snap transaction
  const userId = String(payload.custom_field1 ?? '');
  const planCode = String(payload.custom_field2 ?? 'PRO_MONTHLY_IDR');

  if (!orderId || !userId) {
    throw new WebhookSignatureError(
      'midtrans',
      'Payload tidak memuat order_id atau custom_field1 (user_id).',
    );
  }

  return {
    gateway: 'midtrans',
    externalEventId: `midtrans:${String(payload.transaction_id ?? orderId)}:${txStatus}`,
    externalTxId: orderId,
    eventType: `transaction.${txStatus}`,
    normalizedStatus,
    userId,
    planCode,
    currency: 'IDR',
    amount: Number(grossAmount || 0),
    rawPayload: payload,
  };
}

/**
 * 3. STRIPE (USD - Langganan Global Kartu & Apple Pay)
 * Memverifikasi Stripe-Signature (t=...,v1=...) dengan HMAC-SHA256 & jendela anti-replay 300 detik.
 */
export function verifyStripeWebhook(
  rawBody: string,
  headers: Headers,
  webhookSecret = process.env.STRIPE_WEBHOOK_SECRET ?? '',
  toleranceSeconds = 300,
): VerifiedWebhookEvent {
  const sigHeader = headers.get('stripe-signature') ?? '';
  if (!webhookSecret || !sigHeader) {
    throw new WebhookSignatureError(
      'stripe',
      'Header stripe-signature atau secret tidak tersedia.',
    );
  }

  const parts = sigHeader.split(',').reduce<Record<string, string[]>>(
    (acc, part) => {
      const [k, v] = part.split('=');
      if (k && v) {
        acc[k.trim()] = acc[k.trim()]
          ? [...acc[k.trim()], v.trim()]
          : [v.trim()];
      }
      return acc;
    },
    {},
  );

  const timestamp = Number(parts.t?.[0] ?? 0);
  const v1Signatures = parts.v1 ?? [];

  if (!timestamp || v1Signatures.length === 0) {
    throw new WebhookSignatureError(
      'stripe',
      'Format stripe-signature tidak valid.',
    );
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - timestamp) > toleranceSeconds) {
    throw new WebhookSignatureError(
      'stripe',
      'Timestamp webhook kedaluwarsa (anti-replay guard).',
    );
  }

  const expectedHmac = crypto
    .createHmac('sha256', webhookSecret)
    .update(`${timestamp}.${rawBody}`, 'utf8')
    .digest('hex');

  const signatureMatched = v1Signatures.some((sig) =>
    safeEqualString(sig, expectedHmac),
  );
  if (!signatureMatched) {
    throw new WebhookSignatureError(
      'stripe',
      'HMAC-SHA256 signature tidak cocok.',
    );
  }

  let event: {
    id: string;
    type: string;
    data?: { object?: Record<string, unknown> };
  };
  try {
    event = JSON.parse(rawBody) as {
      id: string;
      type: string;
      data?: { object?: Record<string, unknown> };
    };
  } catch {
    throw new WebhookSignatureError('stripe', 'Payload JSON tidak valid.');
  }

  const obj = event.data?.object ?? {};
  const metadata = (obj.metadata ?? {}) as Record<string, unknown>;

  let normalizedStatus: NormalizedPaymentStatus = 'PENDING';
  if (
    event.type === 'checkout.session.completed' ||
    event.type === 'invoice.paid'
  ) {
    normalizedStatus = 'PAID';
  } else if (
    event.type === 'invoice.payment_failed' ||
    event.type === 'checkout.session.async_payment_failed'
  ) {
    normalizedStatus = 'FAILED';
  } else if (event.type === 'checkout.session.expired') {
    normalizedStatus = 'EXPIRED';
  } else if (event.type === 'charge.refunded') {
    normalizedStatus = 'REFUNDED';
  }

  const userId = String(metadata.user_id ?? obj.client_reference_id ?? '');
  const planCode = String(metadata.plan_code ?? 'PRO_MONTHLY_USD');
  const amountMinor = Number(
    obj.amount_total ?? obj.amount_paid ?? obj.amount_due ?? 0,
  );

  if (!event.id || !userId) {
    throw new WebhookSignatureError(
      'stripe',
      'Event Stripe tidak memuat metadata.user_id.',
    );
  }

  return {
    gateway: 'stripe',
    externalEventId: event.id,
    externalTxId: String(obj.id ?? event.id),
    eventType: event.type,
    normalizedStatus,
    userId,
    planCode,
    currency: 'USD',
    amount: Number((amountMinor / 100).toFixed(2)),
    rawPayload: event as unknown as Record<string, unknown>,
  };
}
