import { EngineAccessError } from '../../../../engine/auth/entitlement-guard.ts';
import {
  buildApiJsonResponse,
  resolveAuthorizedWorkspace,
  WorkspaceAuthorizationError,
} from '../../../../engine/auth/workspace-guard.ts';
import { OperationalSupabaseRepository } from '../../../../engine/db/operational-repository.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').trim().slice(0, maxLen);
}

export async function PATCH(req: Request): Promise<Response> {
  try {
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

    const employeeId = clampString(body.employeeId ?? body.staffId, 64);
    if (!employeeId) {
      return buildApiJsonResponse(
        { error: 'employeeId wajib disertakan.', code: 'MISSING_EMPLOYEE_ID' },
        400,
        headers,
      );
    }

    const rawStatus = clampString(body.status, 20);
    const status: 'Hadir' | 'Terlambat' | 'Izin' =
      rawStatus === 'Terlambat' || rawStatus === 'Izin' ? rawStatus : 'Hadir';

    const workedHours =
      typeof body.workedHours === 'number' && Number.isFinite(body.workedHours)
        ? Math.min(24, Math.max(0, body.workedHours))
        : 8;
    const overtimeHours =
      typeof body.overtimeHours === 'number' &&
      Number.isFinite(body.overtimeHours)
        ? Math.min(200, Math.max(0, body.overtimeHours))
        : undefined;

    const repo = new OperationalSupabaseRepository();
    const updated = await repo.correctAttendanceAndShift(
      auth.workspaceId,
      auth.userId,
      {
        employeeId,
        status,
        workedHours,
        overtimeHours,
        correctionNote: clampString(body.correctionNote, 240) || undefined,
        workDate: clampString(body.workDate, 20) || undefined,
      },
    );

    return buildApiJsonResponse(
      {
        workspaceId: auth.workspaceId,
        staff: updated.staff,
        payrollRun: updated.payrollRun,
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
      err instanceof Error ? err.message : 'Gagal memperbarui absensi shift.';
    const status = message.includes('tidak ditemukan') ? 404 : 500;
    return buildApiJsonResponse(
      { error: message, code: 'PEOPLE_ATTENDANCE_PATCH_FAILED' },
      status,
    );
  }
}
