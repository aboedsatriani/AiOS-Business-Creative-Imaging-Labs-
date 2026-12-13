import { EngineAccessError } from '../../../../../../engine/auth/entitlement-guard.ts';
import {
  buildApiJsonResponse,
  resolveAuthorizedWorkspace,
  WorkspaceAuthorizationError,
} from '../../../../../../engine/auth/workspace-guard.ts';
import {
  AttendanceProofRepository,
  type AttendanceReviewDecision,
} from '../../../../../../engine/people/attendance-geofence.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').trim().slice(0, maxLen);
}

/**
 * PATCH /api/people/attendance/[logId]/review
 * Admin decision endpoint for photo + GPS attendance proofs.
 * - APPROVED_EXCEPTION: approves valid out-of-zone/remote proof
 * - FLAGGED_INVALID: rejects invalid proof and flips log status to ABSENT so Payroll auto-deducts alpha/prorata
 */
export async function PATCH(
  req: Request,
  context: { params: Promise<{ logId: string }> },
): Promise<Response> {
  try {
    const { logId: rawLogId } = await context.params;
    const logId = clampString(rawLogId, 80);
    if (!logId) {
      return buildApiJsonResponse(
        { error: 'logId wajib disertakan.', code: 'MISSING_LOG_ID' },
        400,
      );
    }

    const body = (await req.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body || typeof body !== 'object') {
      return buildApiJsonResponse(
        { error: 'Body JSON tidak valid.', code: 'INVALID_JSON' },
        400,
      );
    }

    const auth = await resolveAuthorizedWorkspace(req, {
      requireSameOrigin: true,
      requestedWorkspaceId:
        typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
    });

    const headers: Record<string, string> = {};
    if (auth.setCookieHeader) headers['Set-Cookie'] = auth.setCookieHeader;

    const rawDecision = clampString(body.decision, 32);
    if (
      rawDecision !== 'APPROVED_EXCEPTION' &&
      rawDecision !== 'FLAGGED_INVALID'
    ) {
      return buildApiJsonResponse(
        {
          error:
            'Keputusan tinjauan harus APPROVED_EXCEPTION atau FLAGGED_INVALID.',
          code: 'INVALID_REVIEW_DECISION',
        },
        400,
        headers,
      );
    }

    const decision: AttendanceReviewDecision = rawDecision;
    const note = clampString(body.note, 300) || null;

    // Reviewer identity is always bound to the server-verified session user (never client-spoofed)
    const repo = new AttendanceProofRepository();
    const record = await repo.reviewAttendanceLog({
      workspaceId: auth.workspaceId,
      logId,
      decision,
      reviewerUserId: auth.userId,
      note,
    });

    return buildApiJsonResponse(
      {
        updated: true,
        record,
      },
      200,
      headers,
    );
  } catch (err) {
    if (
      err instanceof WorkspaceAuthorizationError ||
      err instanceof EngineAccessError
    ) {
      return buildApiJsonResponse(
        { error: err.message, code: err.code },
        err.statusCode,
      );
    }
    const message =
      err instanceof Error ? err.message : 'Gagal memperbarui status tinjauan.';
    const status = message.includes('tidak ditemukan') ? 404 : 500;
    return buildApiJsonResponse(
      { error: message, code: 'ATTENDANCE_REVIEW_FAILED' },
      status,
    );
  }
}
