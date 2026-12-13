import { EngineAccessError } from '../../../../../engine/auth/entitlement-guard.ts';
import {
  buildApiJsonResponse,
  resolveAuthorizedWorkspace,
  WorkspaceAuthorizationError,
} from '../../../../../engine/auth/workspace-guard.ts';
import { OperationalSupabaseRepository } from '../../../../../engine/db/operational-repository.ts';
import type { PayrollRunStatus } from '../../../../../types/formula-ui.types.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').trim().slice(0, maxLen);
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

    const rawStatus = clampString(body.status ?? body.nextStatus, 20).toUpperCase();
    const nextStatus: PayrollRunStatus =
      rawStatus === 'POSTED'
        ? 'POSTED'
        : rawStatus === 'APPROVED'
          ? 'APPROVED'
          : 'DRAFT';

    const totalNetPay =
      typeof body.totalNetPay === 'number' && Number.isFinite(body.totalNetPay)
        ? Math.max(0, Math.round(body.totalNetPay))
        : undefined;
    const totalOvertimePay =
      typeof body.totalOvertimePay === 'number' &&
      Number.isFinite(body.totalOvertimePay)
        ? Math.max(0, Math.round(body.totalOvertimePay))
        : undefined;

    const repo = new OperationalSupabaseRepository();
    const committed = await repo.commitPayrollRun(auth.workspaceId, auth.userId, {
      nextStatus,
      periodLabel: clampString(body.periodLabel, 64) || undefined,
      totalNetPay,
      totalOvertimePay,
    });

    const cashflowSummary = await repo.getCashflowSummary(
      auth.workspaceId,
      auth.sector,
      auth.minMarginPct,
    );

    return buildApiJsonResponse(
      {
        workspaceId: auth.workspaceId,
        payrollRun: committed.payrollRun,
        postedTransaction: committed.postedTransaction,
        alreadyPosted: committed.alreadyPosted,
        cashBalance: cashflowSummary.cashBalance,
        monthlyNetMarginPct: cashflowSummary.monthlyNetMarginPct,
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
          err instanceof Error
            ? err.message
            : 'Gagal mengunci dan memposting payroll ke buku kas.',
        code: 'PEOPLE_PAYROLL_COMMIT_FAILED',
      },
      500,
    );
  }
}
