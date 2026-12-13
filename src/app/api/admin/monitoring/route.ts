import {
  EngineAccessError,
  resolveEffectiveTier,
} from '../../../../engine/auth/entitlement-guard.ts';
import { resolveVerifiedAdminActor } from '../../../../engine/auth/session-verifier.ts';
import { SupabaseEngineRepository } from '../../../../engine/db/supabase-repository.ts';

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

export async function GET(req: Request): Promise<Response> {
  try {
    const repo = new SupabaseEngineRepository();
    // Strict Server-Side RBAC Guard via verified OAuth Admin session or Admin Bearer secret (zero client header trust)
    await resolveVerifiedAdminActor(req, repo);

    const { searchParams } = new URL(req.url);
    const rawProvider = searchParams.get('provider');
    const provider =
      rawProvider === 'google' || rawProvider === 'apple' ? rawProvider : null;
    const rawTier = searchParams.get('tier');
    const tier = rawTier === 'FREE' || rawTier === 'PRO' ? rawTier : null;
    const q = (searchParams.get('q') ?? '').trim().slice(0, 80);
    const page = Math.max(1, Number(searchParams.get('page') ?? 1) || 1);
    const limit = Math.min(
      100,
      Math.max(10, Number(searchParams.get('limit') ?? 25) || 25),
    );

    const { usersPage, usersTotal, allUsersKpi, payments, failedWebhooks } =
      await repo.queryMonitoringData({ provider, tier, q, page, limit });

    const now = new Date();
    const totalUsers = allUsersKpi.length;
    const googleUsers = allUsersKpi.filter(
      (u) => u.oauth_provider === 'google',
    ).length;
    const appleUsers = allUsersKpi.filter(
      (u) => u.oauth_provider === 'apple',
    ).length;
    const activeProUsers = allUsersKpi.filter(
      (u) =>
        u.tier === 'PRO' &&
        u.pro_expires_at &&
        new Date(u.pro_expires_at) > now,
    ).length;

    const paidPayments = payments.filter((p) => p.status === 'PAID');
    const revenueIdr = paidPayments
      .filter((p) => p.currency === 'IDR')
      .reduce((sum, p) => sum + Number(p.amount), 0);
    const revenueUsd = paidPayments
      .filter((p) => p.currency === 'USD')
      .reduce((sum, p) => sum + Number(p.amount), 0);

    const formattedUsers = usersPage.map((u) => ({
      ...u,
      effectiveTier: resolveEffectiveTier(
        {
          tier: u.tier,
          proExpiresAt: u.pro_expires_at ? new Date(u.pro_expires_at) : null,
          isSuspended: u.is_suspended,
        },
        now,
      ),
    }));

    return jsonResponse({
      kpi: {
        totalUsers,
        oauthBreakdown: { google: googleUsers, apple: appleUsers },
        activeProUsers,
        conversionRatePct:
          totalUsers > 0
            ? Number(((activeProUsers / totalUsers) * 100).toFixed(2))
            : 0,
        revenue: { idr: revenueIdr, usd: Number(revenueUsd.toFixed(2)) },
        paidTransactionsCount: paidPayments.length,
        failedTransactionsCount: payments.filter(
          (p) => p.status === 'FAILED' || p.status === 'EXPIRED',
        ).length,
        failedWebhooksCount: failedWebhooks.length,
      },
      users: {
        items: formattedUsers,
        total: usersTotal,
        page,
        limit,
      },
      failedWebhooks,
    });
  } catch (err) {
    if (err instanceof EngineAccessError) {
      return jsonResponse({ code: err.code, error: err.message }, err.statusCode);
    }
    const message =
      err instanceof Error ? err.message : 'Gagal memuat data admin monitoring.';
    return jsonResponse({ error: message }, 500);
  }
}
