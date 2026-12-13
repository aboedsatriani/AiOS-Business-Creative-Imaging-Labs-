import { SupabaseEngineRepository } from '../db/supabase-repository.ts';
import { IdempotentEmailDispatcher } from '../notifications/email-dispatcher.ts';
import type { VerifiedWebhookEvent } from './webhook-verifier.ts';

export interface PlanEntitlementSpec {
  planName: string;
  proDays: number;
  internalFairUseAllowance: number;
}

const PLAN_CATALOG: Record<string, PlanEntitlementSpec> = {
  SOLO_MONTHLY_IDR: {
    planName: 'Solo Bulanan',
    proDays: 30,
    internalFairUseAllowance: 120,
  },
  SOLO_ANNUAL_IDR: {
    planName: 'Solo Tahunan',
    proDays: 365,
    internalFairUseAllowance: 1500,
  },
  SOLO_MONTHLY_USD: {
    planName: 'Solo Monthly',
    proDays: 30,
    internalFairUseAllowance: 120,
  },
  SOLO_ANNUAL_USD: {
    planName: 'Solo Annual',
    proDays: 365,
    internalFairUseAllowance: 1500,
  },
  TEAM_MONTHLY_IDR: {
    planName: 'Team Bulanan',
    proDays: 30,
    internalFairUseAllowance: 400,
  },
  SCALE_MONTHLY_IDR: {
    planName: 'Scale Bulanan',
    proDays: 30,
    internalFairUseAllowance: 1200,
  },
  SCALE_ANNUAL_IDR: {
    planName: 'Scale Tahunan',
    proDays: 365,
    internalFairUseAllowance: 14400,
  },
  SCALE_MONTHLY_USD: {
    planName: 'Scale Monthly',
    proDays: 30,
    internalFairUseAllowance: 1200,
  },
  SCALE_ANNUAL_USD: {
    planName: 'Scale Annual',
    proDays: 365,
    internalFairUseAllowance: 14400,
  },
  PRO_MONTHLY_IDR: {
    planName: 'PRO Bulanan',
    proDays: 30,
    internalFairUseAllowance: 400,
  },
  PRO_ANNUAL_IDR: {
    planName: 'Team Tahunan',
    proDays: 365,
    internalFairUseAllowance: 5000,
  },
  PRO_MONTHLY_USD: {
    planName: 'Team Monthly',
    proDays: 30,
    internalFairUseAllowance: 400,
  },
  PRO_ANNUAL_USD: {
    planName: 'Team Annual',
    proDays: 365,
    internalFairUseAllowance: 5000,
  },
};

function formatCurrency(currency: 'IDR' | 'USD', amount: number): string {
  if (currency === 'IDR') {
    return `Rp${Math.round(amount).toLocaleString('id-ID')}`;
  }
  return `$${amount.toFixed(2)} USD`;
}

export class SubscriptionFulfillmentService {
  private readonly repo: SupabaseEngineRepository;
  private readonly emailDispatcher: IdempotentEmailDispatcher;

  constructor(options?: {
    supabaseUrl?: string;
    serviceRoleKey?: string;
    emailDispatcher?: IdempotentEmailDispatcher;
  }) {
    this.repo = new SupabaseEngineRepository({
      supabaseUrl: options?.supabaseUrl,
      serviceRoleKey: options?.serviceRoleKey,
    });
    this.emailDispatcher =
      options?.emailDispatcher ?? new IdempotentEmailDispatcher();
  }

  public async handleVerifiedEvent(event: VerifiedWebhookEvent): Promise<{
    processed: boolean;
    newlyActivated: boolean;
  }> {
    // 1. Catat event webhook (anti-duplikat berdasarkan gateway + externalEventId)
    await this.repo.upsertWebhookEventLog({
      gateway: event.gateway,
      external_event_id: event.externalEventId,
      event_type: event.eventType,
      processing_status: 'RECEIVED',
      payload: event.rawPayload,
    });

    const plan = PLAN_CATALOG[event.planCode] ?? PLAN_CATALOG.PRO_MONTHLY_IDR;

    try {
      const user = await this.repo.getUserRowById(event.userId);
      if (!user) {
        throw new Error(`User ${event.userId} tidak ditemukan di tabel users.`);
      }

      if (event.normalizedStatus === 'PAID') {
        const row = await this.repo.fulfillSubscriptionPaymentRpc({
          p_user_id: event.userId,
          p_gateway: event.gateway,
          p_external_tx_id: event.externalTxId,
          p_plan_code: event.planCode,
          p_currency: event.currency,
          p_amount: event.amount,
          p_pro_days: plan.proDays,
          p_fair_use_allowance: plan.internalFairUseAllowance,
          p_webhook_payload: event.rawPayload,
        });

        const newlyActivated = Boolean(row.newly_activated);
        const newExpiresAt = row.new_expires_at
          ? new Date(row.new_expires_at).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })
          : '-';

        // Kirim email konfirmasi (idempotent berdasarkan externalTxId)
        if (process.env.RESEND_API_KEY) {
          await this.emailDispatcher.dispatch({
            idempotencyKey: `email:paid:${event.gateway}:${event.externalTxId}`,
            userId: user.id,
            toEmail: user.email,
            template: 'PAYMENT_ACTIVATED',
            variables: {
              userName: user.full_name ?? 'Rekan Bisnis',
              txId: event.externalTxId,
              planName: plan.planName,
              amountFormatted: formatCurrency(event.currency, event.amount),
              expiresAt: newExpiresAt,
            },
          });
        }

        await this.markWebhookLog(event, 'PROCESSED');
        return { processed: true, newlyActivated };
      }

      // Tangani status non-PAID (PENDING / FAILED / EXPIRED / REFUNDED)
      await this.repo.upsertPaymentTransaction({
        user_id: event.userId,
        gateway: event.gateway,
        external_tx_id: event.externalTxId,
        plan_code: event.planCode,
        currency: event.currency,
        amount: event.amount,
        status: event.normalizedStatus,
        webhook_payload: event.rawPayload,
      });

      if (
        (event.normalizedStatus === 'FAILED' ||
          event.normalizedStatus === 'EXPIRED') &&
        process.env.RESEND_API_KEY
      ) {
        await this.emailDispatcher.dispatch({
          idempotencyKey: `email:failed:${event.gateway}:${event.externalTxId}`,
          userId: user.id,
          toEmail: user.email,
          template: 'PAYMENT_FAILED',
          variables: {
            userName: user.full_name ?? 'Rekan Bisnis',
            txId: event.externalTxId,
            planCode: event.planCode,
          },
        });
      }

      await this.markWebhookLog(event, 'PROCESSED');
      return { processed: true, newlyActivated: false };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      await this.markWebhookLog(event, 'FAILED', errorMessage);

      // Kirim notifikasi kegagalan kritis ke email Admin internal jika dikonfigurasi
      const adminAlertEmail = process.env.ADMIN_ALERT_EMAIL;
      if (adminAlertEmail && process.env.RESEND_API_KEY) {
        await this.emailDispatcher
          .dispatch({
            idempotencyKey: `email:admin_alert:${event.externalEventId}`,
            toEmail: adminAlertEmail,
            template: 'ADMIN_WEBHOOK_ALERT',
            variables: {
              gateway: event.gateway,
              eventId: event.externalEventId,
              errorMessage,
            },
          })
          .catch(() => undefined);
      }
      throw err;
    }
  }

  private async markWebhookLog(
    event: VerifiedWebhookEvent,
    status: 'PROCESSED' | 'FAILED',
    errorMessage?: string,
  ): Promise<void> {
    await this.repo.updateWebhookEventLogStatus(
      event.gateway,
      event.externalEventId,
      status,
      errorMessage,
    );
  }
}
