import { EngineAccessError } from './entitlement-guard.ts';
import {
  assertSameOrigin,
  resolveVerifiedSession,
} from './session-verifier.ts';
import { SupabaseEngineRepository } from '../db/supabase-repository.ts';
import { resolveSessionOwner } from '../formulas/sse-publisher.ts';

export interface AuthorizedWorkspaceContext {
  authenticated: boolean;
  userId: string;
  workspaceId: string;
  sector: string;
  minMarginPct: number;
  effectiveTier: 'FREE' | 'PRO';
  setCookieHeader?: string;
}

export class WorkspaceAuthorizationError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(code: string, message: string, statusCode = 403) {
    super(message);
    this.name = 'WorkspaceAuthorizationError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

/**
 * Resolves and verifies the active workspace for operational CRUD routes (/api/people/*, /api/vault/*).
 * - Authenticated users: strictly bound to their server-verified workspace membership (anti-IDOR).
 * - Unauthenticated preview sessions: strictly bound to a server-HMAC-signed HttpOnly cookie workspace
 *   so operations remain tenant-isolated and persist cleanly across browser reloads (F5).
 * - Rejects any client-supplied workspaceId mismatch with HTTP 403 FORBIDDEN.
 */
export async function resolveAuthorizedWorkspace(
  req: Request,
  options?: {
    requireSameOrigin?: boolean;
    requestedWorkspaceId?: string | null;
    repo?: SupabaseEngineRepository;
  },
): Promise<AuthorizedWorkspaceContext> {
  if (options?.requireSameOrigin) {
    assertSameOrigin(req);
  }

  const repo = options?.repo ?? new SupabaseEngineRepository();
  const session = await resolveVerifiedSession(req, repo);

  const requestedWs =
    options?.requestedWorkspaceId?.trim() ||
    new URL(req.url).searchParams.get('workspaceId')?.trim() ||
    '';

  if (session.authenticated && session.user) {
    if (session.user.isSuspended) {
      throw new EngineAccessError(
        'ACCOUNT_SUSPENDED',
        'Akun Anda sedang ditangguhkan. Hubungi administrator workspace.',
        403,
      );
    }

    const activeWorkspaceId =
      session.workspace?.id ?? `ws_${session.user.id}`;

    if (requestedWs && requestedWs !== activeWorkspaceId) {
      throw new WorkspaceAuthorizationError(
        'WORKSPACE_ACCESS_DENIED',
        'Akses lintas-workspace ditolak. Anda bukan anggota workspace tersebut.',
        403,
      );
    }

    return {
      authenticated: true,
      userId: session.user.id,
      workspaceId: activeWorkspaceId,
      sector: session.workspace?.sector ?? 'retail',
      minMarginPct: session.dnaProfile?.min_margin_pct ?? 25,
      effectiveTier: session.effectiveTier,
    };
  }

  // Preview sandbox session (strictly HMAC-signed HttpOnly cookie, zero client header spoofing)
  const scoped = resolveSessionOwner(req);
  const provisioned = await repo.getPrimaryWorkspaceForUser(scoped.ownerId);
  const sandboxWorkspaceId =
    provisioned?.workspace.id ?? `ws_sandbox_${scoped.ownerId}`;

  if (requestedWs && requestedWs !== sandboxWorkspaceId) {
    throw new WorkspaceAuthorizationError(
      'WORKSPACE_ACCESS_DENIED',
      'Akses lintas-workspace ditolak.',
      403,
    );
  }

  return {
    authenticated: false,
    userId: scoped.ownerId,
    workspaceId: sandboxWorkspaceId,
    sector: provisioned?.workspace.sector ?? 'retail',
    minMarginPct: provisioned?.dnaProfile?.min_margin_pct ?? 25,
    effectiveTier: 'PRO',
    setCookieHeader: scoped.setCookieHeader,
  };
}

export function buildApiJsonResponse(
  body: unknown,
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
