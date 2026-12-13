import {
  assertSameOrigin,
  sanitizeRedirectIntent,
  signOAuthSessionToken,
} from '../../../../../engine/auth/session-verifier.ts';
import {
  EngineAccessError,
  resolveEffectiveTier,
} from '../../../../../engine/auth/entitlement-guard.ts';
import { SupabaseEngineRepository } from '../../../../../engine/db/supabase-repository.ts';
import { IdempotentEmailDispatcher } from '../../../../../engine/notifications/email-dispatcher.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface OAuthSyncBody {
  id?: unknown;
  email?: unknown;
  fullName?: unknown;
  provider?: unknown;
  redirectIntent?: unknown;
}

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      headers.set(k, v);
    }
  }
  return new Response(JSON.stringify(body), { status, headers });
}

/**
 * POST /api/auth/oauth/sync
 * - Sinkronisasi sesi Google / Apple OAuth ke tabel `public.users`
 * - Deteksi otomatis Apple Private Relay (`privaterelay.appleid.com`) + preservasi `full_name`
 * - Memicu email `WELCOME` idempotent 1x pada pendaftaran pertama (`welcome:${user.id}`)
 * - Menerbitkan cookie HttpOnly terverifikasi HMAC (`cil_oauth_session`) + validated `redirectTo`
 */
export async function POST(req: Request): Promise<Response> {
  try {
    assertSameOrigin(req);

    const body = (await req.json().catch(() => null)) as OAuthSyncBody | null;
    const rawEmail = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      return jsonResponse({ error: 'Alamat email OAuth tidak valid.' }, 400);
    }

    const provider: 'google' | 'apple' =
      body?.provider === 'apple' ? 'apple' : 'google';
    const rawId =
      typeof body?.id === 'string' && body.id.trim().length >= 4
        ? body.id.trim().slice(0, 80)
        : undefined;
    const rawFullName =
      typeof body?.fullName === 'string' && body.fullName.trim().length > 0
        ? body.fullName.trim().slice(0, 120)
        : null;

    const repo = new SupabaseEngineRepository();
    const { user, isFirstLogin } = await repo.upsertOAuthUser({
      id: rawId,
      email: rawEmail,
      fullName: rawFullName,
      oauthProvider: provider,
    });

    // Kirim email WELCOME idempotent 1x untuk akun baru
    let welcomeEmailDispatched = false;
    if (isFirstLogin) {
      const dispatcher = new IdempotentEmailDispatcher();
      if (process.env.RESEND_API_KEY) {
        const emailResult = await dispatcher
          .dispatch({
            idempotencyKey: `welcome:${user.id}`,
            userId: user.id,
            toEmail: user.email,
            template: 'WELCOME',
            variables: {
              userName: user.fullName ?? 'Rekan Bisnis',
              oauthProvider: provider === 'apple' ? 'Apple Sign-In' : 'Google',
            },
          })
          .catch(() => ({ sent: false, deduplicated: false }));
        welcomeEmailDispatched = Boolean(emailResult.sent);
      } else {
        // Record idempotency key in preview store even when RESEND_API_KEY is unset
        await repo.acquireEmailDispatchLock({
          idempotency_key: `welcome:${user.id}`,
          user_id: user.id,
          recipient_email: user.email,
          template_code: 'WELCOME',
        });
      }
    }

    const primaryWorkspace = await repo.getPrimaryWorkspaceForUser(user.id);
    const effectiveTier = resolveEffectiveTier(user);
    const signed = signOAuthSessionToken({
      userId: user.id,
      email: user.email,
      provider: user.oauthProvider,
    });

    const requestedRedirect =
      typeof body?.redirectIntent === 'string' ? body.redirectIntent : null;
    const safeRedirect = requestedRedirect
      ? sanitizeRedirectIntent(requestedRedirect, '/pulse')
      : primaryWorkspace
        ? '/pulse'
        : '/onboarding';

    return jsonResponse(
      {
        authenticated: true,
        isFirstLogin,
        welcomeEmailDispatched,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          oauthProvider: user.oauthProvider,
          isPrivateRelay: Boolean(user.isPrivateRelay),
          role: user.role,
          tier: user.tier,
          effectiveTier,
          proExpiresAt: user.proExpiresAt?.toISOString() ?? null,
        },
        workspace: primaryWorkspace?.workspace ?? null,
        onboardingCompleted: Boolean(primaryWorkspace?.workspace),
        redirectTo: safeRedirect,
        sessionToken: signed.token,
      },
      200,
      { 'Set-Cookie': signed.setCookieHeader },
    );
  } catch (err) {
    if (err instanceof EngineAccessError) {
      return jsonResponse({ code: err.code, error: err.message }, err.statusCode);
    }
    const msg =
      err instanceof Error ? err.message : 'Gagal menyinkronkan sesi OAuth.';
    return jsonResponse({ error: msg }, 500);
  }
}
