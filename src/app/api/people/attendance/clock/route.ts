import { EngineAccessError } from '../../../../../engine/auth/entitlement-guard.ts';
import {
  buildApiJsonResponse,
  resolveAuthorizedWorkspace,
  WorkspaceAuthorizationError,
} from '../../../../../engine/auth/workspace-guard.ts';
import {
  AttendanceProofRepository,
  isValidGpsCoordinate,
} from '../../../../../engine/people/attendance-geofence.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_PHOTO_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

function clampText(value: FormDataEntryValue | null, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').trim().slice(0, maxLen);
}

/**
 * GET /api/people/attendance/clock
 * Returns today's photo + GPS attendance proofs (with short-lived R2 signed URLs)
 * strictly scoped to the caller's authorized workspace.
 */
export async function GET(req: Request): Promise<Response> {
  try {
    const auth = await resolveAuthorizedWorkspace(req);
    const headers: Record<string, string> = {};
    if (auth.setCookieHeader) headers['Set-Cookie'] = auth.setCookieHeader;

    const repo = new AttendanceProofRepository();
    const proofs = await repo.listTodayProofs(auth.workspaceId);

    return buildApiJsonResponse(
      {
        workspaceId: auth.workspaceId,
        proofs,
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
        error: 'Gagal memuat bukti foto absensi hari ini.',
        code: 'ATTENDANCE_PROOFS_GET_FAILED',
      },
      500,
    );
  }
}

/**
 * POST /api/people/attendance/clock
 * Receives live camera selfie + GPS coordinates, calculates Haversine distance strictly on the server,
 * uploads the proof image to private Cloudflare R2, and flags NEEDS_REVIEW when out of zone or low GPS accuracy.
 */
export async function POST(req: Request): Promise<Response> {
  try {
    const formData = await req.formData().catch(() => null);
    if (!formData) {
      return buildApiJsonResponse(
        {
          error: 'Payload multipart/form-data tidak valid.',
          code: 'INVALID_MULTIPART_BODY',
        },
        400,
      );
    }

    const requestedWorkspaceId = clampText(formData.get('workspaceId'), 64);
    const auth = await resolveAuthorizedWorkspace(req, {
      requireSameOrigin: true,
      requestedWorkspaceId: requestedWorkspaceId || undefined,
    });

    const headers: Record<string, string> = {};
    if (auth.setCookieHeader) headers['Set-Cookie'] = auth.setCookieHeader;

    const employeeId = clampText(formData.get('employeeId'), 64);
    const branchId = clampText(formData.get('branchId'), 64);
    const rawAction = clampText(formData.get('action'), 16);
    const action: 'CLOCK_IN' | 'CLOCK_OUT' =
      rawAction === 'CLOCK_OUT' ? 'CLOCK_OUT' : 'CLOCK_IN';

    const latRaw = formData.get('latitude');
    const lngRaw = formData.get('longitude');
    const lat =
      typeof latRaw === 'string' && latRaw.trim() !== ''
        ? Number(latRaw)
        : Number.NaN;
    const lng =
      typeof lngRaw === 'string' && lngRaw.trim() !== ''
        ? Number(lngRaw)
        : Number.NaN;

    const accuracyRaw = Number(formData.get('accuracyMeters') ?? 0);
    const accuracyMeters =
      Number.isFinite(accuracyRaw) && accuracyRaw >= 0 ? accuracyRaw : 0;
    const isRemoteAssignment = formData.get('isRemoteAssignment') === 'true';

    const rawPhoto = formData.get('photo');
    const photoFile = rawPhoto instanceof File ? rawPhoto : null;

    if (!employeeId || !photoFile) {
      return buildApiJsonResponse(
        {
          error:
            'Foto selfie langsung dan employeeId wajib disertakan.',
          code: 'MISSING_ATTENDANCE_FIELDS',
        },
        400,
        headers,
      );
    }

    const mimeType = (photoFile.type || 'image/jpeg').toLowerCase().trim();
    if (!ALLOWED_PHOTO_MIMES.has(mimeType)) {
      return buildApiJsonResponse(
        {
          error: 'Format foto harus JPEG, PNG, atau WebP.',
          code: 'UNSUPPORTED_PHOTO_MIME',
        },
        400,
        headers,
      );
    }

    if (photoFile.size <= 0 || photoFile.size > MAX_PHOTO_BYTES) {
      return buildApiJsonResponse(
        {
          error: 'Ukuran foto selfie maksimal 5 MB dan tidak boleh kosong.',
          code: 'INVALID_PHOTO_SIZE',
        },
        400,
        headers,
      );
    }

    if (!isValidGpsCoordinate(lat, lng)) {
      return buildApiJsonResponse(
        {
          error: 'Izin lokasi GPS wajib aktif dengan koordinat yang valid.',
          code: 'INVALID_GPS_COORDINATES',
        },
        400,
        headers,
      );
    }

    const arrayBuffer = await photoFile.arrayBuffer();
    const photoBuffer = Buffer.from(arrayBuffer);

    const forwardedIp =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const userAgent = (req.headers.get('user-agent') ?? 'unknown')
      .replace(/[\r\n]/g, ' ')
      .slice(0, 80);
    const deviceFingerprint = `${forwardedIp} | ${userAgent}`;

    const repo = new AttendanceProofRepository();
    const result = await repo.recordClockEvent({
      workspaceId: auth.workspaceId,
      employeeId,
      branchId,
      action,
      latitude: lat,
      longitude: lng,
      accuracyMeters,
      isRemoteAssignment,
      photoBuffer,
      photoMimeType: mimeType,
      deviceFingerprint,
    });

    return buildApiJsonResponse(
      {
        recorded: true,
        logId: result.logId,
        action: result.action,
        geofenceStatus: result.geofenceStatus,
        distanceMeters: result.distanceMeters,
        verificationStatus: result.verificationStatus,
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
      err instanceof Error ? err.message : 'Gagal menyimpan bukti absensi.';
    const status = message.includes('tidak ditemukan') ? 404 : 500;
    return buildApiJsonResponse(
      { error: message, code: 'ATTENDANCE_CLOCK_FAILED' },
      status,
    );
  }
}
