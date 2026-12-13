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

function optionalFiniteNumber(
  value: unknown,
  min = 0,
  max = 1e11,
): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return undefined;
  return Math.min(Math.max(num, min), max);
}

export async function GET(req: Request): Promise<Response> {
  try {
    const auth = await resolveAuthorizedWorkspace(req);
    const repo = new OperationalSupabaseRepository();
    const data = await repo.listCatalogState(auth.workspaceId);

    const headers: Record<string, string> = {};
    if (auth.setCookieHeader) headers['Set-Cookie'] = auth.setCookieHeader;

    return buildApiJsonResponse(
      {
        workspaceId: auth.workspaceId,
        catalogItems: data.catalogItems,
        inventoryMovements: data.inventoryMovements,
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
            : 'Gagal memuat katalog & stok produk.',
        code: 'VAULT_CATALOG_GET_FAILED',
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

    const name = clampString(body.name, 140);
    const sellingPrice = optionalFiniteNumber(body.sellingPrice, 1_000, 1e11);
    const materialsCost = optionalFiniteNumber(body.materialsCost, 0, 1e11);

    if (name.length < 2 || sellingPrice === undefined || materialsCost === undefined) {
      return buildApiJsonResponse(
        {
          error: 'Nama produk, harga jual (>= Rp1.000), dan modal bahan wajib diisi.',
          code: 'INVALID_CATALOG_INPUT',
        },
        400,
        headers,
      );
    }

    const repo = new OperationalSupabaseRepository();
    const created = await repo.createCatalogItem(auth.workspaceId, auth.userId, {
      name,
      sku: clampString(body.sku, 48) || undefined,
      category: clampString(body.category, 80) || 'Produk Utama',
      sellingPrice,
      materialsCost,
      packagingCost: optionalFiniteNumber(body.packagingCost, 0, 1e11),
      overheadCost: optionalFiniteNumber(body.overheadCost, 0, 1e11),
      channelFee: optionalFiniteNumber(body.channelFee, 0, 1e11),
      stockUnits: optionalFiniteNumber(body.stockUnits, 0, 1e7) ?? 0,
      daysIdle: optionalFiniteNumber(body.daysIdle, 0, 3650),
      bomNote: clampString(body.bomNote, 280) || undefined,
    });

    return buildApiJsonResponse(
      {
        workspaceId: auth.workspaceId,
        item: created.item,
        movement: created.movement,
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
    const msg =
      err instanceof Error ? err.message : 'Gagal menambahkan SKU ke katalog.';
    const status = msg.includes('sudah terdaftar') ? 409 : 500;
    return buildApiJsonResponse(
      { error: msg, code: 'VAULT_CATALOG_POST_FAILED' },
      status,
    );
  }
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

    const itemId = clampString(body.itemId ?? body.id, 64);
    if (!itemId) {
      return buildApiJsonResponse(
        { error: 'itemId wajib disertakan.', code: 'MISSING_ITEM_ID' },
        400,
        headers,
      );
    }

    let stockMovement:
      | { type: 'IN' | 'OUT' | 'ADJUSTMENT'; quantity: number; reason?: string }
      | undefined;
    if (body.stockMovement && typeof body.stockMovement === 'object') {
      const mov = body.stockMovement as Record<string, unknown>;
      const rawType = clampString(mov.type, 16).toUpperCase();
      const qty = optionalFiniteNumber(mov.quantity, -1e6, 1e6);
      if (
        (rawType === 'IN' || rawType === 'OUT' || rawType === 'ADJUSTMENT') &&
        qty !== undefined &&
        qty !== 0
      ) {
        stockMovement = {
          type: rawType,
          quantity: qty,
          reason: clampString(mov.reason, 200) || undefined,
        };
      }
    }

    const repo = new OperationalSupabaseRepository();
    const updated = await repo.updateCatalogItem(auth.workspaceId, auth.userId, {
      itemId,
      sellingPrice: optionalFiniteNumber(body.sellingPrice, 1_000, 1e11),
      materialsCost: optionalFiniteNumber(body.materialsCost, 0, 1e11),
      packagingCost: optionalFiniteNumber(body.packagingCost, 0, 1e11),
      overheadCost: optionalFiniteNumber(body.overheadCost, 0, 1e11),
      channelFee: optionalFiniteNumber(body.channelFee, 0, 1e11),
      daysIdle: optionalFiniteNumber(body.daysIdle, 0, 3650),
      stockMovement,
    });

    return buildApiJsonResponse(
      {
        workspaceId: auth.workspaceId,
        item: updated.item,
        movement: updated.movement,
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
    const msg =
      err instanceof Error
        ? err.message
        : 'Gagal memperbarui harga/HPP atau stok katalog.';
    const status = msg.includes('tidak ditemukan') ? 404 : 500;
    return buildApiJsonResponse(
      { error: msg, code: 'VAULT_CATALOG_PATCH_FAILED' },
      status,
    );
  }
}
