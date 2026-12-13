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

export async function GET(req: Request): Promise<Response> {
  try {
    const auth = await resolveAuthorizedWorkspace(req);
    const repo = new OperationalSupabaseRepository();
    const summary = await repo.getCashflowSummary(
      auth.workspaceId,
      auth.sector,
      auth.minMarginPct,
    );

    const headers: Record<string, string> = {};
    if (auth.setCookieHeader) headers['Set-Cookie'] = auth.setCookieHeader;

    return buildApiJsonResponse(
      {
        workspaceId: auth.workspaceId,
        ...summary,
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
          err instanceof Error ? err.message : 'Gagal memuat buku kas operasional.',
        code: 'VAULT_CASHFLOW_GET_FAILED',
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

    const title = clampString(body.title, 180);
    const coa = clampString(body.coa ?? body.coaName, 100);
    const rawType = clampString(body.type ?? body.direction, 10).toUpperCase();
    const amount = Number(body.amount);

    if (
      title.length < 2 ||
      coa.length < 2 ||
      (rawType !== 'IN' && rawType !== 'OUT') ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 1e12
    ) {
      return buildApiJsonResponse(
        {
          error:
            'Keterangan, Pos COA, arah arus (IN/OUT), dan nominal positif wajib diisi.',
          code: 'INVALID_CASHFLOW_INPUT',
        },
        400,
        headers,
      );
    }

    const rawSource = clampString(body.source, 20).toUpperCase();
    const source: 'MANUAL' | 'PAYROLL' | 'PROMO' =
      rawSource === 'PAYROLL'
        ? 'PAYROLL'
        : rawSource === 'PROMO'
          ? 'PROMO'
          : 'MANUAL';

    const repo = new OperationalSupabaseRepository();
    const saved = await repo.addCashflowEntry(
      auth.workspaceId,
      auth.userId,
      {
        title,
        coa,
        type: rawType,
        amount: Math.round(amount),
        date: clampString(body.date, 20) || undefined,
        source,
      },
      auth.sector,
      auth.minMarginPct,
    );

    return buildApiJsonResponse(
      {
        workspaceId: auth.workspaceId,
        transaction: saved.transaction,
        ...saved.summary,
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
            : 'Gagal mencatat transaksi ke buku kas.',
        code: 'VAULT_CASHFLOW_POST_FAILED',
      },
      500,
    );
  }
}
