// Core Auth Boundary — Re-exports verified session, workspace guard, and tier entitlement modules.
// TODO(ANTIGRAVITY): Migrate physical implementations from src/engine/auth/* into src/core/auth/* when splitting into monorepo packages.

export {
  assertSameOrigin,
  resolveVerifiedSession,
  sanitizeRedirectIntent,
} from '../../engine/auth/session-verifier.ts';
export {
  EngineAccessError,
} from '../../engine/auth/entitlement-guard.ts';
export {
  buildApiJsonResponse,
  resolveAuthorizedWorkspace,
  WorkspaceAuthorizationError,
  type AuthorizedWorkspaceContext,
} from '../../engine/auth/workspace-guard.ts';
