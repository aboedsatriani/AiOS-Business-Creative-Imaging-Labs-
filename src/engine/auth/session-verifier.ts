import crypto from 'node:crypto';
import {
  assertAdminAccess,
  assertValidAdminBearer,
  EngineAccessError,
  resolveEffectiveTier,
  type EngineUser,
  type EngineUserTier,
} from './entitlement-guard.ts';
import {
  SupabaseEngineRepository,
  type DbBusinessDnaProfileRow,
  type DbWorkspaceMemberRow,
  type DbWorkspaceRow,
} from '../db/supabase-repository.ts';

export const OAUTH_SESSION_COOKIE_NAME = 'cil_oauth_session';
export const REDIRECT_INTENT_COOKIE_NAME = 'cil_redirect_intent';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 7; // 7 days

export interface VerifiedSessionContext {
  authenticated: boolean;
  user: EngineUser | null;
  effectiveTier: EngineUserTier;
  workspace: DbWorkspaceRow | null;
  member: DbWorkspaceMemberRow | null;
  dnaProfile: DbBusinessDnaProfileRow | null;
}

interface SignedSessionPayload {
  uid: string;
  email: string;
  provider: 'google' | 'apple';
  exp: number;
}

function getSessionSecret(): string {
  const configured =
    process.env.SESSION_SIGNING_SECRET?.trim() ||
    process.env.FORMULA_SESSION_SECRET?.trim();
  return configured && configured.length >= 16
    ? configured
    : EPHEMERAL_SESSION_SECRET;
}

function hmacSign(input: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(input)
    .digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
}

export function parseCookieString(
  cookieHeader: string | null | undefined,
): Record<string, string> {
  const map: Record<string, string> = {};
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      map[key] = decodeURIComponent(rawVal);
    } catch {
      map[key] = rawVal;
    }
  }
  return map;
}

/**
 * Validasi ketat redirect_intent: hanya izinkan path internal relatif (dimulai dengan '/')
 * dan blokir open redirect (//evil.com, https://..., javascript:..., backslash, control chars).
 */
export function sanitizeRedirectIntent(
  raw: string | null | undefined,
  fallback = '/pulse',
): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 240) return fallback;
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//') || trimmed.includes('\\')) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return fallback;
  const lower = trimmed.toLowerCase();
  if (
    lower.includes('://') ||
    lower.startsWith('/\\') ||
    lower.includes('javascript:') ||
    lower.includes('data:')
  ) {
    return fallback;
  }
  return trimmed;
}

export function signOAuthSessionToken(input: {
  userId: string;
  email: string;
  provider: 'google' | 'apple';
  ttlSec?: number;
}): { token: string; setCookieHeader: string; expiresAt: number } {
  const ttlSec = input.ttlSec ?? SESSION_MAX_AGE_SEC;
  const exp = Date.now() + ttlSec * 1000;
  const payload: SignedSessionPayload = {
    uid: input.userId,
    email: input.email.toLowerCase(),
    provider: input.provider,
    exp,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = hmacSign(encoded);
  const token = `${encoded}.${sig}`;

  const setCookieHeader = `${OAUTH_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${ttlSec}; HttpOnly; Secure; SameSite=None; Partitioned`;
  return { token, setCookieHeader, expiresAt: exp };
}

export function clearOAuthSessionCookieHeader(): string {
  return `${OAUTH_SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`;
}

export function verifyOAuthSessionToken(
  token: string | null | undefined,
): { userId: string; email: string; provider: 'google' | 'apple' } | null {
  if (!token || typeof token !== 'string') return null;
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return null;

  const encoded = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = hmacSign(encoded);
  if (!safeEqual(sig, expected)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as Partial<SignedSessionPayload>;
    if (
      typeof parsed.uid !== 'string' ||
      !parsed.uid ||
      typeof parsed.email !== 'string' ||
      (parsed.provider !== 'google' && parsed.provider !== 'apple') ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return {
      userId: parsed.uid,
      email: parsed.email,
      provider: parsed.provider,
    };
  } catch {
    return null;
  }
}

async function verifySupabaseJwt(
  jwt: string,
): Promise<{ userId: string; email: string; provider: 'google' | 'apple'; fullName: string | null } | null> {
  const supabaseUrl = (
    process.env.SUPABASE_URL ??
    process.env.NEXT_PUBLIC_SUPABASE_URL ??
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  const apiKey = (
    process.env.SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    ''
  ).trim();

  if (!supabaseUrl || !apiKey || !jwt || jwt.split('.').length !== 3) {
    return null;
  }

  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${jwt}`,
      },
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      id?: string;
      email?: string;
      app_metadata?: { provider?: string };
      user_metadata?: { full_name?: string; name?: string };
    };
    if (!data.id || !data.email) return null;
    const rawProvider = data.app_metadata?.provider?.toLowerCase();
    const provider: 'google' | 'apple' =
      rawProvider === 'apple' ? 'apple' : 'google';
    const fullName =
      (typeof data.user_metadata?.full_name === 'string' &&
        data.user_metadata.full_name.trim()) ||
      (typeof data.user_metadata?.name === 'string' &&
        data.user_metadata.name.trim()) ||
      null;

    return {
      userId: data.id,
      email: data.email.toLowerCase(),
      provider,
      fullName,
    };
  } catch {
    return null;
  }
}

/**
 * Resolves the real server-verified OAuth session (Supabase Auth JWT or signed HttpOnly session cookie).
 * Strictly ignores any spoofable client headers (`x-cil-user-id`, `x-cil-workspace-id`, `x-cil-tier`).
 */
export async function resolveVerifiedSession(
  req: Request,
  repo: SupabaseEngineRepository = new SupabaseEngineRepository(),
): Promise<VerifiedSessionContext> {
  const cookies = parseCookieString(req.headers.get('cookie'));
  const authHeader = req.headers.get('authorization') ?? '';
  const bearerToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length).trim()
    : '';

  let verifiedUserId: string | null = null;

  // 1. Verify HMAC-signed HttpOnly session cookie or signed Bearer session token
  const signedCandidate =
    cookies[OAUTH_SESSION_COOKIE_NAME] ||
    (bearerToken.includes('.') && bearerToken.split('.').length === 2
      ? bearerToken
      : '');
  const signedClaims = verifyOAuthSessionToken(signedCandidate);
  if (signedClaims) {
    verifiedUserId = signedClaims.userId;
  }

  // 2. Verify Supabase Auth JWT (Bearer or sb-access-token cookie) when configured
  if (!verifiedUserId) {
    const jwtCandidate =
      (bearerToken.split('.').length === 3 ? bearerToken : '') ||
      cookies['sb-access-token'] ||
      '';
    if (jwtCandidate) {
      const supaUser = await verifySupabaseJwt(jwtCandidate);
      if (supaUser) {
        const upserted = await repo.upsertOAuthUser({
          id: supaUser.userId,
          email: supaUser.email,
          fullName: supaUser.fullName,
          oauthProvider: supaUser.provider,
        });
        verifiedUserId = upserted.user.id;
      }
    }
  }

  if (!verifiedUserId) {
    return {
      authenticated: false,
      user: null,
      effectiveTier: 'FREE',
      workspace: null,
      member: null,
      dnaProfile: null,
    };
  }

  const user = await repo.getUserById(verifiedUserId);
  if (!user) {
    return {
      authenticated: false,
      user: null,
      effectiveTier: 'FREE',
      workspace: null,
      member: null,
      dnaProfile: null,
    };
  }

  const primary = await repo.getPrimaryWorkspaceForUser(user.id);
  const effectiveTier = resolveEffectiveTier(user);

  return {
    authenticated: true,
    user,
    effectiveTier,
    workspace: primary?.workspace ?? null,
    member: primary?.member ?? null,
    dnaProfile: primary?.dnaProfile ?? null,
  };
}

/**
 * Resolves a verified ADMIN actor strictly server-side:
 * - Path A: Verified OAuth session cookie / Supabase JWT belonging to a user with `role === 'ADMIN'`
 * - Path B: Validated `ADMIN_API_SECRET` or server-issued claimed admin Bearer token (bound strictly to server `admin-root`)
 * Never trusts client-supplied `x-cil-user-id` headers.
 */
export async function resolveVerifiedAdminActor(
  req: Request,
  repo: SupabaseEngineRepository = new SupabaseEngineRepository(),
): Promise<EngineUser> {
  const session = await resolveVerifiedSession(req, repo);
  if (session.authenticated && session.user) {
    if (session.user.role === 'ADMIN') {
      assertAdminAccess(session.user);
      return session.user;
    }
    // Authenticated non-admin attempting admin route without valid admin bearer -> 403 ADMIN_ONLY
    const authHeader = req.headers.get('authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new EngineAccessError(
        'ADMIN_ONLY',
        'Akses ditolak: hanya akun dengan peran ADMIN yang diizinkan.',
        403,
      );
    }
  } else {
    const authHeader = req.headers.get('authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new EngineAccessError(
        'UNAUTHENTICATED',
        'Sesi admin tidak ditemukan. Silakan masuk sebagai ADMIN.',
        401,
      );
    }
  }

  assertValidAdminBearer(req.headers);
  const adminActor = await repo.getUserById('admin-root');
  assertAdminAccess(adminActor);
  return adminActor;
}

/**
 * Enforces Same-Origin check for cookie-authenticated mutating requests (CSRF mitigation).
 */
export function assertSameOrigin(req: Request): void {
  const originHeader = req.headers.get('origin');
  if (!originHeader) return;

  const expectedHost =
    req.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    req.headers.get('host')?.trim();
  if (!expectedHost) return;

  let originHost: string;
  try {
    originHost = new URL(originHeader).host;
  } catch {
    throw new EngineAccessError('UNAUTHENTICATED', 'Header Origin tidak valid.', 403);
  }

  if (originHost !== expectedHost) {
    throw new EngineAccessError(
      'UNAUTHENTICATED',
      'Permintaan lintas-origin tidak diizinkan.',
      403,
    );
  }
}
