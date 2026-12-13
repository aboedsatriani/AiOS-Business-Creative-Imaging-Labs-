import { SupabaseEngineRepository } from '../db/supabase-repository.ts';

export type EmailTemplateCode =
  | 'WELCOME'
  | 'PAYMENT_PENDING'
  | 'PAYMENT_ACTIVATED'
  | 'PAYMENT_FAILED'
  | 'SUBSCRIPTION_EXPIRING'
  | 'ADMIN_WEBHOOK_ALERT';

export interface DispatchEmailInput {
  idempotencyKey: string;
  userId?: string;
  toEmail: string;
  template: EmailTemplateCode;
  variables: Record<string, string>;
}

export interface DispatchEmailResult {
  sent: boolean;
  deduplicated: boolean;
  providerMessageId?: string;
}

interface RenderedEmail {
  subject: string;
  html: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function sanitizeHttpUrl(candidate: string | undefined, fallback: string): string {
  if (!candidate) return fallback;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Fall back to safe app URL
  }
  return fallback;
}

function wrapBrandedLayout(
  title: string,
  bodyHtml: string,
  cta?: { label: string; url: string },
): string {
  const safeCtaUrl = cta
    ? sanitizeHttpUrl(cta.url, 'https://creativeimaginglabs.com')
    : '';
  const ctaBlock = cta
    ? `<p style="margin:28px 0 0;"><a href="${escapeHtml(safeCtaUrl)}" style="display:inline-block;background:#A8F0D6;color:#10182D;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:999px;font-size:14px;">${escapeHtml(cta.label)}</a></p>`
    : '';

  return `<!DOCTYPE html>
<html lang="id">
<body style="margin:0;padding:32px 16px;background:#10182D;color:#E2E8F0;font-family:-apple-system,BlinkMacSystemFont,'Plus Jakarta Sans',sans-serif;">
  <div style="max-width:560px;margin:0 auto;padding:36px 28px;background:#16203A;border:1px solid rgba(255,255,255,0.1);border-radius:16px;">
    <p style="margin:0 0 12px;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#8FEAFF;">Workspace Notification</p>
    <h1 style="margin:0 0 18px;font-size:24px;font-weight:500;color:#FFFFFF;line-height:1.3;">${escapeHtml(title)}</h1>
    <div style="font-size:14px;line-height:1.7;color:#CBD5E1;">${bodyHtml}</div>
    ${ctaBlock}
    <hr style="border:none;border-top:1px solid rgba(255,255,255,0.1);margin:32px 0 16px;" />
    <p style="margin:0;font-size:12px;color:#64748B;">Email otomatis dari sistem. Balas email ini jika Anda memerlukan bantuan tim support.</p>
  </div>
</body>
</html>`;
}

export function renderEmailTemplate(
  template: EmailTemplateCode,
  vars: Record<string, string>,
): RenderedEmail {
  const appUrl = sanitizeHttpUrl(
    vars.appUrl ?? process.env.NEXT_PUBLIC_APP_URL ?? process.env.APP_URL,
    'https://creativeimaginglabs.com',
  ).replace(/\/+$/, '');
  const name = escapeHtml(vars.userName ?? 'Rekan Bisnis');

  switch (template) {
    case 'WELCOME':
      return {
        subject: 'Selamat datang — Ruang kerja bisnis Anda siap digunakan',
        html: wrapBrandedLayout(
          `Halo ${name}, ruang kerja Anda telah aktif.`,
          `<p>Akun Anda terhubung melalui ${escapeHtml(vars.oauthProvider ?? 'OAuth')}. Lengkapi Business DNA dalam 3 menit agar seluruh formula operasional dan studio otomatis menyesuaikan bidang usaha Anda.</p>`,
          { label: 'Buka Ruang Kerja Pulse', url: `${appUrl}/pulse` },
        ),
      };

    case 'PAYMENT_ACTIVATED':
      return {
        subject: `Akses PRO Aktif — Ringkasan Transaksi ${vars.txId ?? ''}`,
        html: wrapBrandedLayout(
          'Langganan PRO Anda telah aktif.',
          `<p>Terima kasih ${name}. Pembayaran sebesar <strong>${escapeHtml(vars.amountFormatted ?? '')}</strong> untuk paket <strong>${escapeHtml(vars.planName ?? 'PRO')}</strong> telah terverifikasi.</p>
           <p>ID Transaksi: <strong>${escapeHtml(vars.txId ?? '-')}</strong><br/>Aktif hingga: <strong>${escapeHtml(vars.expiresAt ?? '-')}</strong></p>
           <p>Seluruh modul tim, akuntansi, dan studio produksi multi-modal kini terbuka penuh.</p>`,
          { label: 'Masuk ke Dashboard PRO', url: `${appUrl}/pulse` },
        ),
      };

    case 'PAYMENT_FAILED':
      return {
        subject: 'Pembayaran belum berhasil — Coba ulang aktivasi PRO',
        html: wrapBrandedLayout(
          'Pembayaran Anda belum dapat diselesaikan.',
          `<p>Halo ${name}, transaksi <strong>${escapeHtml(vars.txId ?? '')}</strong> berstatus gagal atau melewati batas waktu pembayaran. Tidak ada saldo yang terpotong.</p>`,
          {
            label: 'Coba Pembayaran Ulang',
            url: `${appUrl}/pricing?retry=${encodeURIComponent(vars.planCode ?? '')}`,
          },
        ),
      };

    case 'PAYMENT_PENDING':
      return {
        subject: 'Menunggu pembayaran — Selesaikan aktivasi PRO Anda',
        html: wrapBrandedLayout(
          'Instruksi penyelesaian pembayaran.',
          `<p>Halo ${name}, pesanan <strong>${escapeHtml(vars.txId ?? '')}</strong> sebesar <strong>${escapeHtml(vars.amountFormatted ?? '')}</strong> menunggu penyelesaian sebelum batas waktu berakhir.</p>`,
          {
            label: 'Selesaikan Pembayaran',
            url: sanitizeHttpUrl(vars.checkoutUrl, `${appUrl}/pricing`),
          },
        ),
      };

    case 'SUBSCRIPTION_EXPIRING':
      return {
        subject: 'Pengingat: Masa aktif PRO berakhir dalam 3 hari',
        html: wrapBrandedLayout(
          'Jaga kelancaran operasional tim Anda.',
          `<p>Halo ${name}, paket PRO Anda berakhir pada <strong>${escapeHtml(vars.expiresAt ?? '')}</strong>. Perpanjang sekarang agar jadwal payroll, arus kas, dan studio tetap berjalan tanpa jeda.</p>`,
          { label: 'Perpanjang Langganan', url: `${appUrl}/settings/billing` },
        ),
      };

    case 'ADMIN_WEBHOOK_ALERT':
      return {
        subject: `[ALERT] Kegagalan Webhook ${vars.gateway ?? 'Payment'}`,
        html: wrapBrandedLayout(
          'Kegagalan pemrosesan webhook pembayaran.',
          `<p>Gateway: <strong>${escapeHtml(vars.gateway ?? '-')}</strong><br/>Event ID: <strong>${escapeHtml(vars.eventId ?? '-')}</strong><br/>Error: ${escapeHtml(vars.errorMessage ?? '-')}</p>`,
          { label: 'Buka Admin Monitoring', url: `${appUrl}/admin/monitoring` },
        ),
      };
  }
}

export interface EmailTransport {
  send(params: {
    from: string;
    to: string;
    subject: string;
    html: string;
  }): Promise<{ id: string }>;
}

export class ResendHttpTransport implements EmailTransport {
  private readonly apiKey: string;

  constructor(apiKey = process.env.RESEND_API_KEY ?? '') {
    this.apiKey = apiKey;
  }

  public async send(params: {
    from: string;
    to: string;
    subject: string;
    html: string;
  }): Promise<{ id: string }> {
    if (!this.apiKey) {
      throw new Error('RESEND_API_KEY belum dikonfigurasi.');
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        from: params.from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Resend HTTP ${res.status}: ${errText.slice(0, 200)}`);
    }

    const data = (await res.json()) as { id: string };
    return { id: data.id };
  }
}

export interface EmailIdempotencyStore {
  acquireLock(input: DispatchEmailInput): Promise<boolean>;
  markSent(idempotencyKey: string, providerMessageId: string): Promise<void>;
  markFailed(idempotencyKey: string, errorMessage: string): Promise<void>;
}

export class SupabaseEmailStore implements EmailIdempotencyStore {
  private readonly repo: SupabaseEngineRepository;

  constructor(
    url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
    key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
  ) {
    this.repo = new SupabaseEngineRepository({
      supabaseUrl: url,
      serviceRoleKey: key,
    });
  }

  public async acquireLock(input: DispatchEmailInput): Promise<boolean> {
    return this.repo.acquireEmailDispatchLock({
      idempotency_key: input.idempotencyKey,
      user_id: input.userId ?? null,
      recipient_email: input.toEmail,
      template_code: input.template,
    });
  }

  public async markSent(
    idempotencyKey: string,
    providerMessageId: string,
  ): Promise<void> {
    await this.repo.markEmailDispatchSent(idempotencyKey, providerMessageId);
  }

  public async markFailed(
    idempotencyKey: string,
    errorMessage: string,
  ): Promise<void> {
    await this.repo.markEmailDispatchFailed(idempotencyKey, errorMessage);
  }
}

export class IdempotentEmailDispatcher {
  private readonly store: EmailIdempotencyStore;
  private readonly transport: EmailTransport;
  private readonly fromAddress: string;

  constructor(options?: {
    store?: EmailIdempotencyStore;
    transport?: EmailTransport;
    fromAddress?: string;
  }) {
    this.store = options?.store ?? new SupabaseEmailStore();
    this.transport = options?.transport ?? new ResendHttpTransport();
    this.fromAddress =
      options?.fromAddress ??
      process.env.EMAIL_FROM_ADDRESS ??
      'Workspace <noreply@creativeimaginglabs.com>';
  }

  public async dispatch(input: DispatchEmailInput): Promise<DispatchEmailResult> {
    const acquired = await this.store.acquireLock(input);
    if (!acquired) {
      return { sent: false, deduplicated: true };
    }

    const rendered = renderEmailTemplate(input.template, input.variables);
    try {
      const sent = await this.transport.send({
        from: this.fromAddress,
        to: input.toEmail,
        subject: rendered.subject,
        html: rendered.html,
      });

      await this.store.markSent(input.idempotencyKey, sent.id);
      return { sent: true, deduplicated: false, providerMessageId: sent.id };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await this.store.markFailed(input.idempotencyKey, msg);
      throw err;
    }
  }
}
