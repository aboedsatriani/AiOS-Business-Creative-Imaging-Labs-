import { SubscriptionFulfillmentService } from '../../../../engine/billing/subscription-fulfillment.ts';
import {
  verifyMidtransWebhook,
  verifyStripeWebhook,
  verifyXenditWebhook,
  WebhookSignatureError,
  type VerifiedWebhookEvent,
} from '../../../../engine/billing/webhook-verifier.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ gateway: string }> },
): Promise<Response> {
  const { gateway } = await context.params;
  const rawBody = await req.text();

  try {
    let verified: VerifiedWebhookEvent;

    if (gateway === 'xendit') {
      verified = verifyXenditWebhook(rawBody, req.headers);
    } else if (gateway === 'midtrans') {
      verified = verifyMidtransWebhook(rawBody);
    } else if (gateway === 'stripe') {
      verified = verifyStripeWebhook(rawBody, req.headers);
    } else {
      return jsonResponse(
        { error: `Gateway "${gateway}" tidak didukung.` },
        400,
      );
    }

    const fulfillment = new SubscriptionFulfillmentService();
    const result = await fulfillment.handleVerifiedEvent(verified);

    return jsonResponse(
      {
        received: true,
        gateway: verified.gateway,
        externalTxId: verified.externalTxId,
        status: verified.normalizedStatus,
        newlyActivated: result.newlyActivated,
      },
      200,
    );
  } catch (err) {
    if (err instanceof WebhookSignatureError) {
      return jsonResponse({ error: err.message }, err.statusCode);
    }
    const message =
      err instanceof Error ? err.message : 'Webhook processing failed';
    return jsonResponse({ error: message }, 500);
  }
}
