import { EngineAccessError } from '../../../../../../engine/auth/entitlement-guard.ts';
import {
  assertSameOrigin,
  resolveVerifiedAdminActor,
} from '../../../../../../engine/auth/session-verifier.ts';
import { SupabaseEngineRepository } from '../../../../../../engine/db/supabase-repository.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type AdminAction = 'GRANT_PRO' | 'REVOKE_PRO' | 'SUSPEND' | 'UNSUSPEND';

interface AdminEntitlementBody {
  action: AdminAction;
  proDays?: number;
  reason: string;
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ userId: string }> },
): Promise<Response> {
  try {
    assertSameOrigin(req);
    const repo = new SupabaseEngineRepository();
    // Strict Server-Side RBAC Guard via verified OAuth Admin session or Admin Bearer secret (zero client header trust)
    const actor = await resolveVerifiedAdminActor(req, repo);

    const { userId: targetUserId } = await context.params;
    const body = (await req.json()) as AdminEntitlementBody;

    if (!body?.action || !body?.reason?.trim()) {
      return jsonResponse(
        { error: 'action dan reason wajib diisi untuk jejak audit.' },
        400,
      );
    }

    const beforeRow = await repo.getUserRowById(targetUserId);
    if (!beforeRow) {
      return jsonResponse({ error: 'User target tidak ditemukan.' }, 404);
    }

    const beforeSnapshot = {
      id: beforeRow.id,
      email: beforeRow.email,
      tier: beforeRow.tier,
      pro_expires_at: beforeRow.pro_expires_at,
      is_suspended: beforeRow.is_suspended,
    };

    let updatePatch: Partial<{
      tier: 'FREE' | 'PRO';
      pro_expires_at: string | null;
      is_suspended: boolean;
      updated_at: string;
    }> = { updated_at: new Date().toISOString() };

    if (body.action === 'GRANT_PRO') {
      const days = Math.max(1, Math.min(3650, Number(body.proDays ?? 30) || 30));
      const baseDate =
        beforeRow.pro_expires_at &&
        new Date(beforeRow.pro_expires_at) > new Date()
          ? new Date(beforeRow.pro_expires_at)
          : new Date();
      baseDate.setDate(baseDate.getDate() + days);

      updatePatch = {
        ...updatePatch,
        tier: 'PRO',
        pro_expires_at: baseDate.toISOString(),
      };
    } else if (body.action === 'REVOKE_PRO') {
      updatePatch = {
        ...updatePatch,
        tier: 'FREE',
        pro_expires_at: new Date().toISOString(),
      };
    } else if (body.action === 'SUSPEND') {
      updatePatch = { ...updatePatch, is_suspended: true };
    } else if (body.action === 'UNSUSPEND') {
      updatePatch = { ...updatePatch, is_suspended: false };
    } else {
      return jsonResponse({ error: 'Aksi admin tidak dikenal.' }, 400);
    }

    const afterRow = await repo.updateUserById(targetUserId, updatePatch);
    const afterSnapshot = {
      id: afterRow.id,
      email: afterRow.email,
      tier: afterRow.tier,
      pro_expires_at: afterRow.pro_expires_at,
      is_suspended: afterRow.is_suspended,
    };

    // Rekam permanen ke admin_audit_logs (before & after snapshot)
    await repo.insertAdminAuditLog({
      admin_id: actor.id,
      action: `${body.action}: ${body.reason.trim().slice(0, 200)}`,
      target_user_id: targetUserId,
      before_state: beforeSnapshot,
      after_state: afterSnapshot,
    });

    return jsonResponse({ updated: true, user: afterSnapshot });
  } catch (err) {
    if (err instanceof EngineAccessError) {
      return jsonResponse({ code: err.code, error: err.message }, err.statusCode);
    }
    const message =
      err instanceof Error ? err.message : 'Gagal memperbarui status user.';
    return jsonResponse({ error: message }, 500);
  }
}
