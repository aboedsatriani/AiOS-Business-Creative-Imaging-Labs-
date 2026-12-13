import crypto from 'node:crypto';
import type { EngineUser } from '../auth/entitlement-guard.ts';

export interface DbUserRow {
  id: string;
  email: string;
  full_name: string | null;
  oauth_provider: 'google' | 'apple';
  is_private_relay: boolean;
  role: 'USER' | 'ADMIN';
  tier: 'FREE' | 'PRO';
  pro_expires_at: string | null;
  is_suspended: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbPaymentTransactionRow {
  id: string;
  user_id: string;
  gateway: string;
  external_tx_id: string;
  plan_code: string;
  currency: 'IDR' | 'USD';
  amount: number;
  credits_granted: number;
  pro_days_granted: number;
  status: string;
  webhook_payload: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface DbWebhookEventLogRow {
  id: string;
  gateway: string;
  external_event_id: string;
  event_type: string;
  processing_status: 'RECEIVED' | 'PROCESSED' | 'IGNORED' | 'FAILED';
  error_message: string | null;
  payload: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface DbEmailDispatchLogRow {
  id: string;
  idempotency_key: string;
  user_id: string | null;
  recipient_email: string;
  template_code: string;
  provider_message_id: string | null;
  status: 'PENDING' | 'SENT' | 'FAILED';
  error_message: string | null;
  created_at: string;
  sent_at: string | null;
}

export interface DbAdminAuditLogRow {
  id: string;
  admin_id: string;
  action: string;
  target_user_id: string;
  before_state: Record<string, unknown>;
  after_state: Record<string, unknown>;
  created_at: string;
}

export interface DbWorkspaceRow {
  id: string;
  owner_user_id: string;
  name: string;
  sector: 'fnb' | 'retail' | 'service' | 'creator';
  sector_label: string;
  package_preset: 'SOLOPRENEUR' | 'GROWTH' | 'SCALE';
  package_id: string;
  enabled_modules: string[];
  active_branch: string;
  branches: string[];
  created_at: string;
  updated_at: string;
}

export interface DbWorkspaceMemberRow {
  id: string;
  workspace_id: string;
  user_id: string;
  role: 'OWNER' | 'FINANCE' | 'CREATIVE' | 'STAFF';
  created_at: string;
}

export interface DbBusinessDnaProfileRow {
  id: string;
  workspace_id: string;
  sector: 'fnb' | 'retail' | 'service' | 'creator';
  team_scale: 'solo' | 'micro_team' | 'shift_ops' | 'multi_branch';
  cost_method: string;
  min_margin_pct: number;
  sales_channels: string[];
  tone_of_voice: string;
  goal_90d: string;
  initial_coa: string[];
  starter_missions: string[];
  created_at: string;
  updated_at: string;
}

interface MemoryDatabase {
  users: Map<string, DbUserRow>;
  paymentTransactions: Map<string, DbPaymentTransactionRow>;
  webhookEventLogs: Map<string, DbWebhookEventLogRow>;
  emailDispatchLogs: Map<string, DbEmailDispatchLogRow>;
  adminAuditLogs: DbAdminAuditLogRow[];
  workspaces: Map<string, DbWorkspaceRow>;
  workspaceMembers: Map<string, DbWorkspaceMemberRow>;
  businessDnaProfiles: Map<string, DbBusinessDnaProfileRow>;
}

const memoryDb: MemoryDatabase = {
  users: new Map(),
  paymentTransactions: new Map(),
  webhookEventLogs: new Map(),
  emailDispatchLogs: new Map(),
  adminAuditLogs: [],
  workspaces: new Map(),
  workspaceMembers: new Map(),
  businessDnaProfiles: new Map(),
};

function seedMemoryDb(): void {
  if (memoryDb.users.size > 0) return;
  const now = new Date();
  const nextMonth = new Date(now.getTime() + 30 * 86_400_000).toISOString();
  const nextYear = new Date(now.getTime() + 365 * 86_400_000).toISOString();
  const nowIso = now.toISOString();

  const seedUsers: DbUserRow[] = [
    {
      id: 'admin-root',
      email: process.env.ADMIN_ALERT_EMAIL?.trim() || 'clipopaentertainment@gmail.com',
      full_name: 'CIL Operations Admin',
      oauth_provider: 'google',
      is_private_relay: false,
      role: 'ADMIN',
      tier: 'PRO',
      pro_expires_at: nextYear,
      is_suspended: false,
      last_login_at: nowIso,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 'usr-owner-budi',
      email: 'budi@kopinusantara.id',
      full_name: 'Budi Santoso',
      oauth_provider: 'google',
      is_private_relay: false,
      role: 'USER',
      tier: 'PRO',
      pro_expires_at: nextMonth,
      is_suspended: false,
      last_login_at: nowIso,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 'usr-owner-nadia',
      email: 'nadia@luminabotanica.co',
      full_name: 'Nadia Kusuma',
      oauth_provider: 'apple',
      is_private_relay: true,
      role: 'USER',
      tier: 'PRO',
      pro_expires_at: nextYear,
      is_suspended: false,
      last_login_at: nowIso,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 'usr-solo-rina',
      email: 'rina@rinaceramics.id',
      full_name: 'Rina Wijaya',
      oauth_provider: 'google',
      is_private_relay: false,
      role: 'USER',
      tier: 'FREE',
      pro_expires_at: null,
      is_suspended: false,
      last_login_at: nowIso,
      created_at: nowIso,
      updated_at: nowIso,
    },
  ];

  for (const row of seedUsers) {
    memoryDb.users.set(row.id, row);
  }

  memoryDb.paymentTransactions.set('inv_seed_xendit_001', {
    id: crypto.randomUUID(),
    user_id: 'usr-owner-budi',
    gateway: 'xendit',
    external_tx_id: 'inv_seed_xendit_001',
    plan_code: 'TEAM_MONTHLY_IDR',
    currency: 'IDR',
    amount: 499_000,
    credits_granted: 400,
    pro_days_granted: 30,
    status: 'PAID',
    webhook_payload: {},
    created_at: nowIso,
    updated_at: nowIso,
  });

  memoryDb.paymentTransactions.set('in_seed_stripe_002', {
    id: crypto.randomUUID(),
    user_id: 'usr-owner-nadia',
    gateway: 'stripe',
    external_tx_id: 'in_seed_stripe_002',
    plan_code: 'PRO_ANNUAL_USD',
    currency: 'USD',
    amount: 290,
    credits_granted: 5000,
    pro_days_granted: 365,
    status: 'PAID',
    webhook_payload: {},
    created_at: nowIso,
    updated_at: nowIso,
  });
}

seedMemoryDb();

function mapRowToEngineUser(row: DbUserRow): EngineUser {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    oauthProvider: row.oauth_provider,
    role: row.role,
    tier: row.tier,
    proExpiresAt: row.pro_expires_at ? new Date(row.pro_expires_at) : null,
    isSuspended: row.is_suspended,
    isPrivateRelay: row.is_private_relay,
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
  };
}

export class SupabaseEngineRepository {
  private readonly url: string;
  private readonly serviceRoleKey: string;

  constructor(options?: { supabaseUrl?: string; serviceRoleKey?: string }) {
    this.url = (
      options?.supabaseUrl ??
      process.env.SUPABASE_URL ??
      process.env.NEXT_PUBLIC_SUPABASE_URL ??
      ''
    )
      .trim()
      .replace(/\/+$/, '');
    this.serviceRoleKey = (
      options?.serviceRoleKey ??
      process.env.SUPABASE_SERVICE_ROLE_KEY ??
      ''
    ).trim();
  }

  public isRemoteConfigured(): boolean {
    return Boolean(this.url && this.serviceRoleKey);
  }

  private async restRequest<T>(
    path: string,
    init: RequestInit = {},
  ): Promise<{ data: T | null; count: number | null; error: string | null }> {
    const res = await fetch(`${this.url}/rest/v1/${path}`, {
      ...init,
      headers: {
        apikey: this.serviceRoleKey,
        Authorization: `Bearer ${this.serviceRoleKey}`,
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
      signal: AbortSignal.timeout(10_000),
    });

    const contentRange = res.headers.get('content-range');
    let count: number | null = null;
    if (contentRange && contentRange.includes('/')) {
      const parsedCount = Number(contentRange.split('/')[1]);
      if (Number.isFinite(parsedCount)) count = parsedCount;
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        data: null,
        count,
        error: `Supabase HTTP ${res.status}: ${errText.slice(0, 300)}`,
      };
    }

    if (res.status === 204) {
      return { data: null, count, error: null };
    }

    const text = await res.text();
    if (!text) return { data: null, count, error: null };
    return { data: JSON.parse(text) as T, count, error: null };
  }

  public async getUserById(userId: string): Promise<EngineUser | null> {
    const cleanId = userId.trim();
    if (!cleanId) return null;

    if (this.isRemoteConfigured()) {
      const params = new URLSearchParams({
        select:
          'id,email,full_name,oauth_provider,is_private_relay,role,tier,pro_expires_at,is_suspended,last_login_at,created_at,updated_at',
        id: `eq.${cleanId}`,
        limit: '1',
      });
      const res = await this.restRequest<DbUserRow[]>(`users?${params.toString()}`);
      if (res.error) throw new Error(res.error);
      const row = res.data?.[0];
      return row ? mapRowToEngineUser(row) : null;
    }

    const row = memoryDb.users.get(cleanId);
    return row ? mapRowToEngineUser(row) : null;
  }

  public async getUserRowById(userId: string): Promise<DbUserRow | null> {
    const cleanId = userId.trim();
    if (!cleanId) return null;

    if (this.isRemoteConfigured()) {
      const params = new URLSearchParams({
        select:
          'id,email,full_name,oauth_provider,is_private_relay,role,tier,pro_expires_at,is_suspended,last_login_at,created_at,updated_at',
        id: `eq.${cleanId}`,
        limit: '1',
      });
      const res = await this.restRequest<DbUserRow[]>(`users?${params.toString()}`);
      if (res.error) throw new Error(res.error);
      return res.data?.[0] ?? null;
    }

    return memoryDb.users.get(cleanId) ?? null;
  }

  public async updateUserById(
    userId: string,
    patch: Partial<Pick<DbUserRow, 'tier' | 'pro_expires_at' | 'is_suspended' | 'updated_at'>>,
  ): Promise<DbUserRow> {
    const cleanId = userId.trim();
    if (this.isRemoteConfigured()) {
      const params = new URLSearchParams({
        id: `eq.${cleanId}`,
        select: 'id,email,tier,pro_expires_at,is_suspended',
      });
      const res = await this.restRequest<DbUserRow[]>(`users?${params.toString()}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(patch),
      });
      if (res.error || !res.data?.[0]) {
        throw new Error(res.error ?? 'Gagal memperbarui user.');
      }
      return res.data[0];
    }

    const existing = memoryDb.users.get(cleanId);
    if (!existing) throw new Error('User target tidak ditemukan.');
    const updated: DbUserRow = {
      ...existing,
      ...patch,
      updated_at: patch.updated_at ?? new Date().toISOString(),
    };
    memoryDb.users.set(cleanId, updated);
    return updated;
  }

  public async insertAdminAuditLog(entry: {
    admin_id: string;
    action: string;
    target_user_id: string;
    before_state: Record<string, unknown>;
    after_state: Record<string, unknown>;
  }): Promise<void> {
    if (this.isRemoteConfigured()) {
      const res = await this.restRequest('admin_audit_logs', {
        method: 'POST',
        body: JSON.stringify(entry),
      });
      if (res.error) throw new Error(res.error);
      return;
    }

    memoryDb.adminAuditLogs.unshift({
      id: crypto.randomUUID(),
      ...entry,
      created_at: new Date().toISOString(),
    });
  }

  public async upsertWebhookEventLog(input: {
    gateway: string;
    external_event_id: string;
    event_type: string;
    processing_status: 'RECEIVED' | 'PROCESSED' | 'IGNORED' | 'FAILED';
    error_message?: string | null;
    payload: Record<string, unknown>;
  }): Promise<void> {
    const nowIso = new Date().toISOString();
    if (this.isRemoteConfigured()) {
      const res = await this.restRequest(
        'webhook_event_logs?on_conflict=gateway,external_event_id',
        {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify({ ...input, updated_at: nowIso }),
        },
      );
      if (res.error) throw new Error(res.error);
      return;
    }

    const key = `${input.gateway}:${input.external_event_id}`;
    const existing = memoryDb.webhookEventLogs.get(key);
    memoryDb.webhookEventLogs.set(key, {
      id: existing?.id ?? crypto.randomUUID(),
      gateway: input.gateway,
      external_event_id: input.external_event_id,
      event_type: input.event_type,
      processing_status: input.processing_status,
      error_message: input.error_message ?? null,
      payload: input.payload,
      created_at: existing?.created_at ?? nowIso,
      updated_at: nowIso,
    });
  }

  public async updateWebhookEventLogStatus(
    gateway: string,
    externalEventId: string,
    status: 'PROCESSED' | 'FAILED',
    errorMessage?: string | null,
  ): Promise<void> {
    const nowIso = new Date().toISOString();
    if (this.isRemoteConfigured()) {
      const params = new URLSearchParams({
        gateway: `eq.${gateway}`,
        external_event_id: `eq.${externalEventId}`,
      });
      await this.restRequest(`webhook_event_logs?${params.toString()}`, {
        method: 'PATCH',
        body: JSON.stringify({
          processing_status: status,
          error_message: errorMessage?.slice(0, 500) ?? null,
          updated_at: nowIso,
        }),
      });
      return;
    }

    const key = `${gateway}:${externalEventId}`;
    const existing = memoryDb.webhookEventLogs.get(key);
    if (existing) {
      existing.processing_status = status;
      existing.error_message = errorMessage?.slice(0, 500) ?? null;
      existing.updated_at = nowIso;
    }
  }

  public async fulfillSubscriptionPaymentRpc(params: {
    p_user_id: string;
    p_gateway: string;
    p_external_tx_id: string;
    p_plan_code: string;
    p_currency: 'IDR' | 'USD';
    p_amount: number;
    p_pro_days: number;
    p_fair_use_allowance: number;
    p_webhook_payload: Record<string, unknown>;
  }): Promise<{ newly_activated: boolean; new_expires_at: string }> {
    if (this.isRemoteConfigured()) {
      const res = await this.restRequest<
        Array<{ newly_activated: boolean; new_expires_at: string }>
      >('rpc/fulfill_subscription_payment', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      if (res.error) {
        throw new Error(`RPC fulfill_subscription_payment gagal: ${res.error}`);
      }
      const row = Array.isArray(res.data) ? res.data[0] : res.data;
      return {
        newly_activated: Boolean(row?.newly_activated),
        new_expires_at: String(row?.new_expires_at ?? new Date().toISOString()),
      };
    }

    const user = memoryDb.users.get(params.p_user_id);
    if (!user) {
      throw new Error(
        `User ${params.p_user_id} tidak ditemukan saat fulfillment pembayaran`,
      );
    }

    const existingTx = memoryDb.paymentTransactions.get(params.p_external_tx_id);
    if (existingTx?.status === 'PAID') {
      return {
        newly_activated: false,
        new_expires_at: user.pro_expires_at ?? new Date().toISOString(),
      };
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const currentExpiryMs = user.pro_expires_at
      ? new Date(user.pro_expires_at).getTime()
      : 0;
    const baseMs = Math.max(currentExpiryMs, now.getTime());
    const newExpiresAt = new Date(
      baseMs + params.p_pro_days * 86_400_000,
    ).toISOString();

    memoryDb.paymentTransactions.set(params.p_external_tx_id, {
      id: existingTx?.id ?? crypto.randomUUID(),
      user_id: params.p_user_id,
      gateway: params.p_gateway,
      external_tx_id: params.p_external_tx_id,
      plan_code: params.p_plan_code,
      currency: params.p_currency,
      amount: params.p_amount,
      credits_granted: params.p_fair_use_allowance,
      pro_days_granted: params.p_pro_days,
      status: 'PAID',
      webhook_payload: params.p_webhook_payload,
      created_at: existingTx?.created_at ?? nowIso,
      updated_at: nowIso,
    });

    user.tier = 'PRO';
    user.pro_expires_at = newExpiresAt;
    user.updated_at = nowIso;
    memoryDb.users.set(user.id, user);

    return { newly_activated: true, new_expires_at: newExpiresAt };
  }

  public async upsertPaymentTransaction(input: {
    user_id: string;
    gateway: string;
    external_tx_id: string;
    plan_code: string;
    currency: 'IDR' | 'USD';
    amount: number;
    status: string;
    webhook_payload: Record<string, unknown>;
  }): Promise<void> {
    const nowIso = new Date().toISOString();
    if (this.isRemoteConfigured()) {
      const res = await this.restRequest(
        'payment_transactions?on_conflict=external_tx_id',
        {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify({ ...input, updated_at: nowIso }),
        },
      );
      if (res.error) throw new Error(res.error);
      return;
    }

    const existing = memoryDb.paymentTransactions.get(input.external_tx_id);
    memoryDb.paymentTransactions.set(input.external_tx_id, {
      id: existing?.id ?? crypto.randomUUID(),
      ...input,
      credits_granted: existing?.credits_granted ?? 0,
      pro_days_granted: existing?.pro_days_granted ?? 0,
      created_at: existing?.created_at ?? nowIso,
      updated_at: nowIso,
    });
  }

  public async acquireEmailDispatchLock(input: {
    idempotency_key: string;
    user_id?: string | null;
    recipient_email: string;
    template_code: string;
  }): Promise<boolean> {
    if (this.isRemoteConfigured()) {
      const res = await this.restRequest<Array<{ id: string }>>(
        'email_dispatch_logs?on_conflict=idempotency_key&select=id',
        {
          method: 'POST',
          headers: {
            Prefer: 'resolution=ignore-duplicates,return=representation',
          },
          body: JSON.stringify({
            ...input,
            user_id: input.user_id ?? null,
            status: 'PENDING',
          }),
        },
      );
      if (res.error) throw new Error(`Email lock DB error: ${res.error}`);
      return Boolean(res.data && res.data.length > 0);
    }

    if (memoryDb.emailDispatchLogs.has(input.idempotency_key)) {
      return false;
    }

    memoryDb.emailDispatchLogs.set(input.idempotency_key, {
      id: crypto.randomUUID(),
      idempotency_key: input.idempotency_key,
      user_id: input.user_id ?? null,
      recipient_email: input.recipient_email,
      template_code: input.template_code,
      provider_message_id: null,
      status: 'PENDING',
      error_message: null,
      created_at: new Date().toISOString(),
      sent_at: null,
    });
    return true;
  }

  public async markEmailDispatchSent(
    idempotencyKey: string,
    providerMessageId: string,
  ): Promise<void> {
    const sentAt = new Date().toISOString();
    if (this.isRemoteConfigured()) {
      const params = new URLSearchParams({
        idempotency_key: `eq.${idempotencyKey}`,
      });
      await this.restRequest(`email_dispatch_logs?${params.toString()}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'SENT',
          provider_message_id: providerMessageId,
          sent_at: sentAt,
          error_message: null,
        }),
      });
      return;
    }

    const row = memoryDb.emailDispatchLogs.get(idempotencyKey);
    if (row) {
      row.status = 'SENT';
      row.provider_message_id = providerMessageId;
      row.sent_at = sentAt;
      row.error_message = null;
    }
  }

  public async markEmailDispatchFailed(
    idempotencyKey: string,
    errorMessage: string,
  ): Promise<void> {
    if (this.isRemoteConfigured()) {
      const params = new URLSearchParams({
        idempotency_key: `eq.${idempotencyKey}`,
      });
      await this.restRequest(`email_dispatch_logs?${params.toString()}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'FAILED',
          error_message: errorMessage.slice(0, 400),
        }),
      });
      return;
    }

    const row = memoryDb.emailDispatchLogs.get(idempotencyKey);
    if (row) {
      row.status = 'FAILED';
      row.error_message = errorMessage.slice(0, 400);
    }
  }

  public async queryMonitoringData(filters: {
    provider?: 'google' | 'apple' | null;
    tier?: 'FREE' | 'PRO' | null;
    q?: string;
    page: number;
    limit: number;
  }): Promise<{
    usersPage: DbUserRow[];
    usersTotal: number;
    allUsersKpi: Array<Pick<DbUserRow, 'oauth_provider' | 'tier' | 'pro_expires_at'>>;
    payments: Array<Pick<DbPaymentTransactionRow, 'currency' | 'amount' | 'status'>>;
    failedWebhooks: Array<
      Pick<
        DbWebhookEventLogRow,
        'id' | 'gateway' | 'external_event_id' | 'event_type' | 'error_message' | 'created_at'
      >
    >;
  }> {
    const offset = (filters.page - 1) * filters.limit;

    if (this.isRemoteConfigured()) {
      const userParams = new URLSearchParams({
        select:
          'id,email,full_name,oauth_provider,is_private_relay,role,tier,pro_expires_at,is_suspended,last_login_at,created_at,updated_at',
        order: 'created_at.desc',
      });
      if (filters.provider) {
        userParams.set('oauth_provider', `eq.${filters.provider}`);
      }
      if (filters.tier) {
        userParams.set('tier', `eq.${filters.tier}`);
      }
      if (filters.q) {
        const safeQ = filters.q.replaceAll(/[,().*]/g, ' ').trim();
        if (safeQ) {
          userParams.set('or', `(email.ilike.*${safeQ}*,full_name.ilike.*${safeQ}*)`);
        }
      }

      const [usersRes, allUsersRes, paymentsRes, failedWebhooksRes] =
        await Promise.all([
          this.restRequest<DbUserRow[]>(`users?${userParams.toString()}`, {
            headers: {
              Prefer: 'count=exact',
              Range: `${offset}-${offset + filters.limit - 1}`,
            },
          }),
          this.restRequest<
            Array<Pick<DbUserRow, 'oauth_provider' | 'tier' | 'pro_expires_at'>>
          >('users?select=oauth_provider,tier,pro_expires_at'),
          this.restRequest<
            Array<Pick<DbPaymentTransactionRow, 'currency' | 'amount' | 'status'>>
          >('payment_transactions?select=currency,amount,status'),
          this.restRequest<
            Array<
              Pick<
                DbWebhookEventLogRow,
                'id' | 'gateway' | 'external_event_id' | 'event_type' | 'error_message' | 'created_at'
              >
            >
          >(
            'webhook_event_logs?select=id,gateway,external_event_id,event_type,error_message,created_at&processing_status=eq.FAILED&order=created_at.desc&limit=15',
          ),
        ]);

      if (usersRes.error) throw new Error(usersRes.error);

      return {
        usersPage: usersRes.data ?? [],
        usersTotal: usersRes.count ?? usersRes.data?.length ?? 0,
        allUsersKpi: allUsersRes.data ?? [],
        payments: paymentsRes.data ?? [],
        failedWebhooks: failedWebhooksRes.data ?? [],
      };
    }

    const allUsers = Array.from(memoryDb.users.values()).sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    );
    const qLower = (filters.q ?? '').toLowerCase();

    const filteredUsers = allUsers.filter((u) => {
      if (filters.provider && u.oauth_provider !== filters.provider) return false;
      if (filters.tier && u.tier !== filters.tier) return false;
      if (qLower) {
        const emailMatch = u.email.toLowerCase().includes(qLower);
        const nameMatch = (u.full_name ?? '').toLowerCase().includes(qLower);
        if (!emailMatch && !nameMatch) return false;
      }
      return true;
    });

    const failedWebhooks = Array.from(memoryDb.webhookEventLogs.values())
      .filter((w) => w.processing_status === 'FAILED')
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 15)
      .map((w) => ({
        id: w.id,
        gateway: w.gateway,
        external_event_id: w.external_event_id,
        event_type: w.event_type,
        error_message: w.error_message,
        created_at: w.created_at,
      }));

    return {
      usersPage: filteredUsers.slice(offset, offset + filters.limit),
      usersTotal: filteredUsers.length,
      allUsersKpi: allUsers.map((u) => ({
        oauth_provider: u.oauth_provider,
        tier: u.tier,
        pro_expires_at: u.pro_expires_at,
      })),
      payments: Array.from(memoryDb.paymentTransactions.values()).map((p) => ({
        currency: p.currency,
        amount: p.amount,
        status: p.status,
      })),
      failedWebhooks,
    };
  }

  public async getUserByEmail(email: string): Promise<DbUserRow | null> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return null;

    if (this.isRemoteConfigured()) {
      const params = new URLSearchParams({
        select:
          'id,email,full_name,oauth_provider,is_private_relay,role,tier,pro_expires_at,is_suspended,last_login_at,created_at,updated_at',
        email: `eq.${cleanEmail}`,
        limit: '1',
      });
      const res = await this.restRequest<DbUserRow[]>(`users?${params.toString()}`);
      if (res.error) throw new Error(res.error);
      return res.data?.[0] ?? null;
    }

    for (const user of memoryDb.users.values()) {
      if (user.email.toLowerCase() === cleanEmail) return user;
    }
    return null;
  }

  /**
   * Upserts a Google/Apple OAuth user into `public.users`:
   * - Detects Apple Private Relay (`privaterelay.appleid.com`) -> `is_private_relay = true`
   * - Preserves existing `full_name` on subsequent logins when Apple returns `full_name = null`
   * - Returns `{ user, isFirstLogin }` so callers can trigger 1x `WELCOME` email
   */
  public async upsertOAuthUser(input: {
    id?: string;
    email: string;
    fullName?: string | null;
    oauthProvider: 'google' | 'apple';
  }): Promise<{ user: EngineUser; isFirstLogin: boolean }> {
    const cleanEmail = input.email.trim().toLowerCase();
    const isPrivateRelay =
      input.oauthProvider === 'apple' &&
      cleanEmail.includes('privaterelay.appleid.com');
    const incomingName =
      typeof input.fullName === 'string' && input.fullName.trim().length > 0
        ? input.fullName.trim().slice(0, 120)
        : null;
    const nowIso = new Date().toISOString();

    const existing =
      (input.id ? await this.getUserRowById(input.id) : null) ??
      (await this.getUserByEmail(cleanEmail));

    if (existing) {
      // Preserve first-login full_name (critical for Apple Sign-In subsequent logins)
      const preservedName = existing.full_name ?? incomingName;
      const patch = {
        full_name: preservedName,
        is_private_relay: existing.is_private_relay || isPrivateRelay,
        last_login_at: nowIso,
        updated_at: nowIso,
      };

      if (this.isRemoteConfigured()) {
        const params = new URLSearchParams({
          id: `eq.${existing.id}`,
          select:
            'id,email,full_name,oauth_provider,is_private_relay,role,tier,pro_expires_at,is_suspended,last_login_at,created_at,updated_at',
        });
        const res = await this.restRequest<DbUserRow[]>(`users?${params.toString()}`, {
          method: 'PATCH',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify(patch),
        });
        if (res.error || !res.data?.[0]) {
          throw new Error(res.error ?? 'Gagal memperbarui sesi OAuth pengguna.');
        }
        return { user: mapRowToEngineUser(res.data[0]), isFirstLogin: false };
      }

      const updated: DbUserRow = { ...existing, ...patch };
      memoryDb.users.set(updated.id, updated);
      return { user: mapRowToEngineUser(updated), isFirstLogin: false };
    }

    const fallbackName =
      incomingName ??
      (isPrivateRelay
        ? 'Pengguna Apple'
        : cleanEmail.split('@')[0]?.replace(/[._-]+/g, ' ') || 'Rekan Bisnis');

    const newRow: DbUserRow = {
      id: input.id?.trim() || crypto.randomUUID(),
      email: cleanEmail,
      full_name: fallbackName,
      oauth_provider: input.oauthProvider,
      is_private_relay: isPrivateRelay,
      role: 'USER',
      tier: 'FREE',
      pro_expires_at: null,
      is_suspended: false,
      last_login_at: nowIso,
      created_at: nowIso,
      updated_at: nowIso,
    };

    if (this.isRemoteConfigured()) {
      const res = await this.restRequest<DbUserRow[]>('users?select=*', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          id: newRow.id,
          email: newRow.email,
          full_name: newRow.full_name,
          oauth_provider: newRow.oauth_provider,
          is_private_relay: newRow.is_private_relay,
          role: newRow.role,
          tier: newRow.tier,
          pro_expires_at: null,
          is_suspended: false,
          last_login_at: nowIso,
        }),
      });
      if (res.error || !res.data?.[0]) {
        throw new Error(res.error ?? 'Gagal membuat profil OAuth baru.');
      }
      return { user: mapRowToEngineUser(res.data[0]), isFirstLogin: true };
    }

    memoryDb.users.set(newRow.id, newRow);
    return { user: mapRowToEngineUser(newRow), isFirstLogin: true };
  }

  public async provisionWorkspaceAtomic(input: {
    ownerUserId: string;
    businessName: string;
    sector: 'fnb' | 'retail' | 'service' | 'creator';
    sectorLabel: string;
    teamScale: 'solo' | 'micro_team' | 'shift_ops' | 'multi_branch';
    costMethod: string;
    packagePreset: 'SOLOPRENEUR' | 'GROWTH' | 'SCALE';
    packageId: string;
    enabledModules: string[];
    minMarginPct: number;
    salesChannels: string[];
    toneOfVoice: string;
    goal90d: string;
    initialCoa: string[];
    starterMissions: string[];
    activeBranch: string;
    branches: string[];
  }): Promise<{
    workspace: DbWorkspaceRow;
    member: DbWorkspaceMemberRow;
    dnaProfile: DbBusinessDnaProfileRow;
  }> {
    const nowIso = new Date().toISOString();
    const existing = await this.getPrimaryWorkspaceForUser(input.ownerUserId);
    const workspaceId = existing?.workspace.id ?? crypto.randomUUID();

    const workspace: DbWorkspaceRow = {
      id: workspaceId,
      owner_user_id: input.ownerUserId,
      name: input.businessName,
      sector: input.sector,
      sector_label: input.sectorLabel,
      package_preset: input.packagePreset,
      package_id: input.packageId,
      enabled_modules: input.enabledModules,
      active_branch: input.activeBranch,
      branches: input.branches,
      created_at: existing?.workspace.created_at ?? nowIso,
      updated_at: nowIso,
    };

    const member: DbWorkspaceMemberRow = {
      id: existing?.member.id ?? crypto.randomUUID(),
      workspace_id: workspaceId,
      user_id: input.ownerUserId,
      role: 'OWNER',
      created_at: existing?.member.created_at ?? nowIso,
    };

    const dnaProfile: DbBusinessDnaProfileRow = {
      id: existing?.dnaProfile?.id ?? crypto.randomUUID(),
      workspace_id: workspaceId,
      sector: input.sector,
      team_scale: input.teamScale,
      cost_method: input.costMethod,
      min_margin_pct: input.minMarginPct,
      sales_channels: input.salesChannels,
      tone_of_voice: input.toneOfVoice,
      goal_90d: input.goal90d,
      initial_coa: input.initialCoa,
      starter_missions: input.starterMissions,
      created_at: existing?.dnaProfile?.created_at ?? nowIso,
      updated_at: nowIso,
    };

    if (this.isRemoteConfigured()) {
      const wsRes = await this.restRequest('workspaces?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify(workspace),
      });
      if (wsRes.error) throw new Error(`Gagal menyimpan workspace: ${wsRes.error}`);

      const memRes = await this.restRequest(
        'workspace_members?on_conflict=workspace_id,user_id',
        {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify(member),
        },
      );
      if (memRes.error) {
        throw new Error(`Gagal menyimpan anggota workspace: ${memRes.error}`);
      }

      const dnaRes = await this.restRequest(
        'business_dna_profiles?on_conflict=workspace_id',
        {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify(dnaProfile),
        },
      );
      if (dnaRes.error) {
        throw new Error(`Gagal menyimpan Business DNA: ${dnaRes.error}`);
      }
      return { workspace, member, dnaProfile };
    }

    memoryDb.workspaces.set(workspace.id, workspace);
    memoryDb.workspaceMembers.set(`${workspace.id}:${member.user_id}`, member);
    memoryDb.businessDnaProfiles.set(workspace.id, dnaProfile);
    return { workspace, member, dnaProfile };
  }

  public async getPrimaryWorkspaceForUser(userId: string): Promise<{
    workspace: DbWorkspaceRow;
    member: DbWorkspaceMemberRow;
    dnaProfile: DbBusinessDnaProfileRow | null;
  } | null> {
    const cleanUserId = userId.trim();
    if (!cleanUserId) return null;

    const isUuidUser =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        cleanUserId,
      );

    if (this.isRemoteConfigured() && isUuidUser) {
      const memParams = new URLSearchParams({
        select: 'id,workspace_id,user_id,role,created_at',
        user_id: `eq.${cleanUserId}`,
        order: 'created_at.desc',
        limit: '1',
      });
      const memRes = await this.restRequest<DbWorkspaceMemberRow[]>(
        `workspace_members?${memParams.toString()}`,
      );
      const member = memRes.data?.[0];
      if (!member) return null;

      const wsParams = new URLSearchParams({
        select: '*',
        id: `eq.${member.workspace_id}`,
        limit: '1',
      });
      const dnaParams = new URLSearchParams({
        select: '*',
        workspace_id: `eq.${member.workspace_id}`,
        limit: '1',
      });
      const [wsRes, dnaRes] = await Promise.all([
        this.restRequest<DbWorkspaceRow[]>(`workspaces?${wsParams.toString()}`),
        this.restRequest<DbBusinessDnaProfileRow[]>(
          `business_dna_profiles?${dnaParams.toString()}`,
        ),
      ]);
      const workspace = wsRes.data?.[0];
      if (!workspace) return null;
      return {
        workspace,
        member,
        dnaProfile: dnaRes.data?.[0] ?? null,
      };
    }

    let matchedMember: DbWorkspaceMemberRow | null = null;
    for (const m of memoryDb.workspaceMembers.values()) {
      if (m.user_id === cleanUserId) {
        matchedMember = m;
        break;
      }
    }
    if (!matchedMember) return null;
    const workspace = memoryDb.workspaces.get(matchedMember.workspace_id);
    if (!workspace) return null;
    const dnaProfile = memoryDb.businessDnaProfiles.get(workspace.id) ?? null;
    return { workspace, member: matchedMember, dnaProfile };
  }

  public async getPaymentTransactionByExternalId(
    externalTxId: string,
  ): Promise<DbPaymentTransactionRow | null> {
    const cleanId = externalTxId.trim();
    if (!cleanId) return null;

    if (this.isRemoteConfigured()) {
      const params = new URLSearchParams({
        select: '*',
        external_tx_id: `eq.${cleanId}`,
        limit: '1',
      });
      const res = await this.restRequest<DbPaymentTransactionRow[]>(
        `payment_transactions?${params.toString()}`,
      );
      if (res.error) throw new Error(res.error);
      return res.data?.[0] ?? null;
    }

    return memoryDb.paymentTransactions.get(cleanId) ?? null;
  }

  public async getEmailDispatchLog(
    idempotencyKey: string,
  ): Promise<DbEmailDispatchLogRow | null> {
    if (this.isRemoteConfigured()) {
      const params = new URLSearchParams({
        select: '*',
        idempotency_key: `eq.${idempotencyKey}`,
        limit: '1',
      });
      const res = await this.restRequest<DbEmailDispatchLogRow[]>(
        `email_dispatch_logs?${params.toString()}`,
      );
      return res.data?.[0] ?? null;
    }

    return memoryDb.emailDispatchLogs.get(idempotencyKey) ?? null;
  }
}
