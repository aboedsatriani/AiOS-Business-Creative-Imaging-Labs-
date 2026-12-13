import {
  OAUTH_SESSION_COOKIE_NAME,
  REDIRECT_INTENT_COOKIE_NAME,
  parseCookieString,
  sanitizeRedirectIntent,
  verifyOAuthSessionToken,
} from './src/engine/auth/session-verifier.ts';

export interface RouteGuardDecision {
  action: 'ALLOW' | 'REDIRECT' | 'FORBIDDEN';
  location?: string;
  setCookieHeader?: string;
  preservedRedirectIntent?: string;
}

const PROTECTED_SESSION_PREFIXES = ['/settings/billing', '/settings/business-dna'];

/**
 * Evaluates server-side session and `redirect_intent` preservation for incoming page routes.
 * Strictly validates `redirect_intent` against relative paths to block open redirects.
 */
export function evaluateRouteGuard(req: Request): RouteGuardDecision {
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname;
  const cookies = parseCookieString(req.headers.get('cookie'));

  const sessionToken = cookies[OAUTH_SESSION_COOKIE_NAME];
  const hasVerifiedSession = Boolean(verifyOAuthSessionToken(sessionToken));

  // Preserve validated `redirect_intent` query param in HttpOnly cookie so OAuth flow resumes seamlessly
  const rawIntent = url.searchParams.get('redirect_intent');
  if (rawIntent) {
    const safeIntent = sanitizeRedirectIntent(rawIntent, '/pulse');
    const cookieVal = `${REDIRECT_INTENT_COOKIE_NAME}=${encodeURIComponent(safeIntent)}; Path=/; Max-Age=900; HttpOnly; Secure; SameSite=None; Partitioned`;
    return {
      action: 'ALLOW',
      setCookieHeader: cookieVal,
      preservedRedirectIntent: safeIntent,
    };
  }

  // Guard protected settings paths when unauthenticated
  const requiresAuth = PROTECTED_SESSION_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (requiresAuth && !hasVerifiedSession) {
    const safeIntent = sanitizeRedirectIntent(`${pathname}${url.search}`, '/pulse');
    const cookieVal = `${REDIRECT_INTENT_COOKIE_NAME}=${encodeURIComponent(safeIntent)}; Path=/; Max-Age=900; HttpOnly; Secure; SameSite=None; Partitioned`;
    return {
      action: 'REDIRECT',
      location: `/pulse?redirect_intent=${encodeURIComponent(safeIntent)}`,
      setCookieHeader: cookieVal,
      preservedRedirectIntent: safeIntent,
    };
  }

  return { action: 'ALLOW' };
}

export function middleware(req: Request): Response | null {
  const decision = evaluateRouteGuard(req);
  if (decision.action === 'REDIRECT' && decision.location) {
    const headers = new Headers({ Location: decision.location });
    if (decision.setCookieHeader) {
      headers.set('Set-Cookie', decision.setCookieHeader);
    }
    return new Response(null, { status: 307, headers });
  }
  return null;
}

export const config = {
  matcher: [
    '/pulse/:path*',
    '/people/:path*',
    '/vault/:path*',
    '/studio/:path*',
    '/mission/:path*',
    '/onboarding/:path*',
    '/pricing/:path*',
    '/checkout/:path*',
    '/admin/:path*',
    '/settings/:path*',
  ],
};
