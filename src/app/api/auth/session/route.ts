import {
  clearOAuthSessionCookieHeader,
  resolveVerifiedSession,
} from '../../../../engine/auth/session-verifier.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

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

export async function GET(req: Request): Promise<Response> {
  const session = await resolveVerifiedSession(req);
  if (!session.authenticated || !session.user) {
    return jsonResponse({
      authenticated: false,
      user: null,
      effectiveTier: 'FREE',
      workspace: null,
      onboardingCompleted: false,
    });
  }

  return jsonResponse({
    authenticated: true,
    user: {
      id: session.user.id,
      email: session.user.email,
      fullName: session.user.fullName,
      oauthProvider: session.user.oauthProvider,
      isPrivateRelay: Boolean(session.user.isPrivateRelay),
      role: session.user.role,
      tier: session.user.tier,
      effectiveTier: session.effectiveTier,
      proExpiresAt: session.user.proExpiresAt?.toISOString() ?? null,
    },
    effectiveTier: session.effectiveTier,
    workspace: session.workspace,
    dnaProfile: session.dnaProfile,
    onboardingCompleted: Boolean(session.workspace),
  });
}

export async function DELETE(): Promise<Response> {
  return jsonResponse(
    { authenticated: false, loggedOut: true },
    200,
    { 'Set-Cookie': clearOAuthSessionCookieHeader() },
  );
}
