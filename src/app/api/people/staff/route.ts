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

function finiteNumber(
  value: unknown,
  fallback: number,
  min = 0,
  max = 1e11,
): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(Math.max(num, min), max);
}

export async function GET(req: Request): Promise<Response> {
  try {
    const auth = await resolveAuthorizedWorkspace(req);
    const repo = new OperationalSupabaseRepository();
    const data = await repo.listPeopleState(auth.workspaceId, auth.sector);

    const headers: Record<string, string> = {};
    if (auth.setCookieHeader) headers['Set-Cookie'] = auth.setCookieHeader;

    return buildApiJsonResponse(
      {
        workspaceId: auth.workspaceId,
        staff: data.staff,
        payrollRun: data.payrollRun,
        attendanceLogs: data.attendanceLogs,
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
    return buildApiJsonResponse(
      {
        error:
          err instanceof Error ? err.message : 'Gagal memuat data tim operasional.',
        code: 'PEOPLE_STAFF_GET_FAILED',
      },
      500,
    );
  }
}

export async function POST(req: Request): Promise<Response> {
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

    const name = clampString(body.name, 120);
    const role = clampString(body.role, 100);
    const department = clampString(body.department, 80) || 'Operasional';

    if (name.length < 2 || role.length < 2) {
      return buildApiJsonResponse(
        {
          error: 'Nama staf dan peran wajib diisi (minimal 2 karakter).',
          code: 'INVALID_STAFF_INPUT',
        },
        400,
        headers,
      );
    }

    const rawAttendance = clampString(body.attendanceToday, 20);
    const attendanceToday: 'Hadir' | 'Terlambat' | 'Izin' =
      rawAttendance === 'Terlambat' || rawAttendance === 'Izin'
        ? rawAttendance
        : 'Hadir';

    const repo = new OperationalSupabaseRepository();
    const result = await repo.upsertStaffMember(auth.workspaceId, {
      id: clampString(body.id, 64) || undefined,
      name,
      role,
      department,
      baseSalary: finiteNumber(body.baseSalary, 4_500_000, 0, 1e10),
      commission: finiteNumber(body.commission, 0, 0, 1e10),
      deductions: finiteNumber(body.deductions, 0, 0, 1e10),
      overtimeHours: finiteNumber(body.overtimeHours, 0, 0, 200),
      attendanceToday,
      productivityScore: finiteNumber(body.productivityScore, 86, 0, 100),
      kpiNote: clampString(body.kpiNote, 280) || undefined,
      oneOnOneNote: clampString(body.oneOnOneNote, 280) || undefined,
    });

    return buildApiJsonResponse(
      {
        workspaceId: auth.workspaceId,
        staff: result.staff,
        payrollRun: result.payrollRun,
      },
      201,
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
    return buildApiJsonResponse(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan data anggota staf.',
        code: 'PEOPLE_STAFF_SAVE_FAILED',
      },
      500,
    );
  }
}
