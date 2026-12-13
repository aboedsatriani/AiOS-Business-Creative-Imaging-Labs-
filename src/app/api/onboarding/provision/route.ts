import {
  assertSameOrigin,
  resolveVerifiedSession,
  sanitizeRedirectIntent,
} from '../../../../engine/auth/session-verifier.ts';
import { EngineAccessError } from '../../../../engine/auth/entitlement-guard.ts';
import { SupabaseEngineRepository } from '../../../../engine/db/supabase-repository.ts';
import { OperationalSupabaseRepository } from '../../../../engine/db/operational-repository.ts';
import { resolveSessionOwner } from '../../../../engine/formulas/sse-publisher.ts';
import {
  OnboardingValidationError,
  validateAndBuildBlueprint,
} from '../../../../engine/onboarding/workspace-provisioner.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function jsonResponse(
  body: Record<string, unknown>,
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

/**
 * POST /api/onboarding/provision
 * Memetakan jawaban Diagnostic Onboarding 3 Menit secara atomik ke:
 * - `workspaces` (nama, sektor, packagePreset, enabledModules, branches)
 * - `workspace_members` (OWNER)
 * - `business_dna_profiles` (COA awal, benchmark margin, tone of voice, 90d goal, starter missions)
 * - `financial_accounts` (seeder COA standar + benchmark industri otomatis)
 */
export async function POST(req: Request): Promise<Response> {
  try {
    assertSameOrigin(req);

    const body = (await req.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body || typeof body !== 'object') {
      return jsonResponse(
        { error: 'Payload onboarding tidak valid.', code: 'INVALID_JSON' },
        400,
      );
    }

    const blueprint = validateAndBuildBlueprint(body);
    const repo = new SupabaseEngineRepository();
    const session = await resolveVerifiedSession(req, repo);

    const responseHeaders: Record<string, string> = {};
    let ownerUserId = session.user?.id ?? '';

    if (!ownerUserId) {
      const scoped = resolveSessionOwner(req);
      ownerUserId = scoped.ownerId;
      if (scoped.setCookieHeader) {
        responseHeaders['Set-Cookie'] = scoped.setCookieHeader;
      }
    }

    const provisioned = await repo.provisionWorkspaceAtomic({
      ownerUserId,
      businessName: blueprint.businessName,
      sector: blueprint.sector,
      sectorLabel: blueprint.sectorLabel,
      teamScale: blueprint.teamScale,
      costMethod: blueprint.costMethod,
      packagePreset: blueprint.packagePreset,
      packageId: blueprint.packageId,
      enabledModules: blueprint.enabledModules,
      minMarginPct: blueprint.minMarginPct,
      salesChannels: blueprint.salesChannels,
      toneOfVoice: blueprint.toneOfVoice,
      goal90d: blueprint.goal90d,
      initialCoa: blueprint.initialCoa,
      starterMissions: blueprint.starterMissions,
      activeBranch: blueprint.activeBranch,
      branches: blueprint.branches,
    });

    const operationalRepo = new OperationalSupabaseRepository();
    await operationalRepo.seedWorkspaceOperationalDefaults(
      provisioned.workspace.id,
      blueprint.sector,
      blueprint.minMarginPct,
    );

    const redirectTo = sanitizeRedirectIntent(
      typeof body.redirectIntent === 'string' ? body.redirectIntent : '/pulse',
      '/pulse',
    );

    return jsonResponse(
      {
        provisioned: true,
        workspace: provisioned.workspace,
        member: provisioned.member,
        dnaProfile: provisioned.dnaProfile,
        blueprint,
        redirectTo,
      },
      201,
      responseHeaders,
    );
  } catch (err) {
    if (err instanceof OnboardingValidationError) {
      return jsonResponse({ code: err.code, error: err.message }, err.statusCode);
    }
    if (err instanceof EngineAccessError) {
      return jsonResponse({ code: err.code, error: err.message }, err.statusCode);
    }
    const msg =
      err instanceof Error
        ? err.message
        : 'Gagal menyiapkan ruang kerja bisnis Anda.';
    return jsonResponse({ error: msg, code: 'ONBOARDING_PROVISION_FAILED' }, 500);
  }
}
