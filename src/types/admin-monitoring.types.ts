export type AdminOAuthProvider = 'google' | 'apple';
export type AdminUserTier = 'FREE' | 'PRO';
export type AdminEntitlementAction =
  | 'GRANT_PRO'
  | 'REVOKE_PRO'
  | 'SUSPEND'
  | 'UNSUSPEND';

export interface AdminMonitoringUserRow {
  id: string;
  email: string;
  full_name: string | null;
  oauth_provider: AdminOAuthProvider;
  is_private_relay: boolean;
  role: 'USER' | 'ADMIN';
  tier: AdminUserTier;
  effectiveTier: AdminUserTier;
  pro_expires_at: string | null;
  is_suspended: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface AdminFailedWebhookRow {
  id: string;
  gateway: string;
  external_event_id: string;
  event_type: string;
  error_message: string | null;
  created_at: string;
}

export interface AdminMonitoringResponse {
  kpi: {
    totalUsers: number;
    oauthBreakdown: {
      google: number;
      apple: number;
    };
    activeProUsers: number;
    conversionRatePct: number;
    revenue: {
      idr: number;
      usd: number;
    };
    paidTransactionsCount: number;
    failedTransactionsCount: number;
    failedWebhooksCount: number;
  };
  users: {
    items: AdminMonitoringUserRow[];
    total: number;
    page: number;
    limit: number;
  };
  failedWebhooks: AdminFailedWebhookRow[];
}
