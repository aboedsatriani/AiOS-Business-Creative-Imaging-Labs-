import crypto from 'node:crypto';
import { R2StorageService } from '../storage/r2-storage.ts';

export type GeofenceStatus =
  | 'IN_ZONE'
  | 'OUT_OF_ZONE'
  | 'REMOTE_ASSIGNMENT'
  | 'NO_GPS';

export type AttendanceVerificationStatus =
  | 'AUTO_VERIFIED'
  | 'NEEDS_REVIEW'
  | 'APPROVED_EXCEPTION'
  | 'FLAGGED_INVALID';

export type AttendanceReviewDecision = 'APPROVED_EXCEPTION' | 'FLAGGED_INVALID';

export interface BranchGeofenceConfig {
  id: string;
  workspaceId: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
  geofenceRadiusMeters: number;
}

export interface GeofenceEvaluationResult {
  distanceMeters: number | null;
  geofenceStatus: GeofenceStatus;
  verificationStatus: AttendanceVerificationStatus;
  needsAdminReview: boolean;
}

export interface StoredAttendanceProofRecord {
  id: string;
  workspaceId: string;
  employeeId: string;
  branchId: string | null;
  branchName: string;
  workDate: string;
  status: 'PRESENT' | 'ABSENT' | 'Hadir' | 'Terlambat' | 'Izin';
  clockInAt: string | null;
  clockInPhotoR2Key: string | null;
  clockInLat: number | null;
  clockInLng: number | null;
  clockInAccuracyMeters: number | null;
  clockInDistanceMeters: number | null;
  clockOutAt: string | null;
  clockOutPhotoR2Key: string | null;
  clockOutLat: number | null;
  clockOutLng: number | null;
  clockOutDistanceMeters: number | null;
  geofenceStatus: GeofenceStatus;
  verificationStatus: AttendanceVerificationStatus;
  deviceFingerprint: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
}

/**
 * Pure server-side Haversine distance calculation in whole meters.
 * Never trusts client-computed distance values.
 */
export function calculateHaversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusMeters = 6_371_000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusMeters * c);
}

export function isValidGpsCoordinate(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function sanitizeStorageSegment(raw: string, fallback = 'unknown'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned || fallback;
}

export function buildAttendanceR2Key(input: {
  workspaceId: string;
  employeeId: string;
  workDate: string;
  action: 'CLOCK_IN' | 'CLOCK_OUT';
}): string {
  const ws = sanitizeStorageSegment(input.workspaceId, 'ws');
  const emp = sanitizeStorageSegment(input.employeeId, 'emp');
  const datePart = /^\d{4}-\d{2}-\d{2}$/.test(input.workDate)
    ? input.workDate
    : new Date().toISOString().slice(0, 10);
  const suffix = input.action === 'CLOCK_IN' ? 'in' : 'out';
  return `attendance/${ws}/${datePart.slice(0, 7)}/${datePart}_${emp}_${suffix}.jpg`;
}

/**
 * Evaluates geofence compliance and determines whether admin verification is required.
 * Flags NEEDS_REVIEW when out of zone, remote assignment, or GPS accuracy > 150m.
 */
export function evaluateAttendanceGeofence(input: {
  lat: number | null;
  lng: number | null;
  accuracyMeters: number;
  isRemoteAssignment: boolean;
  branchLat: number | null;
  branchLng: number | null;
  branchRadiusMeters?: number | null;
}): GeofenceEvaluationResult {
  const maxRadius = Math.min(
    5000,
    Math.max(20, Math.round(input.branchRadiusMeters ?? 100)),
  );
  let distanceMeters: number | null = null;
  let geofenceStatus: GeofenceStatus = 'IN_ZONE';

  if (input.isRemoteAssignment) {
    geofenceStatus = 'REMOTE_ASSIGNMENT';
    if (
      input.lat != null &&
      input.lng != null &&
      input.branchLat != null &&
      input.branchLng != null
    ) {
      distanceMeters = calculateHaversineMeters(
        input.lat,
        input.lng,
        input.branchLat,
        input.branchLng,
      );
    }
  } else if (input.lat == null || input.lng == null) {
    geofenceStatus = 'NO_GPS';
  } else if (input.branchLat != null && input.branchLng != null) {
    distanceMeters = calculateHaversineMeters(
      input.lat,
      input.lng,
      input.branchLat,
      input.branchLng,
    );
    geofenceStatus = distanceMeters <= maxRadius ? 'IN_ZONE' : 'OUT_OF_ZONE';
  }

  const needsAdminReview =
    geofenceStatus === 'OUT_OF_ZONE' ||
    geofenceStatus === 'REMOTE_ASSIGNMENT' ||
    geofenceStatus === 'NO_GPS' ||
    input.accuracyMeters > 150;

  return {
    distanceMeters,
    geofenceStatus,
    verificationStatus: needsAdminReview ? 'NEEDS_REVIEW' : 'AUTO_VERIFIED',
    needsAdminReview,
  };
}

export function formatDistanceCompact(meters: number | null): string {
  if (meters == null || !Number.isFinite(meters)) return 'Tanpa GPS';
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
  }
  return `${Math.round(meters).toLocaleString('id-ID')}m`;
}

// ============================================================================
// TENANT-SCOPED ATTENDANCE PROOF REPOSITORY (SUPABASE REST + SANDBOX FALLBACK)
// ============================================================================

interface AttendanceProofBucket {
  branches: Map<string, BranchGeofenceConfig>;
  logs: Map<string, StoredAttendanceProofRecord>;
}

declare global {
  // eslint-disable-next-line no-var
  var __cilAttendanceProofStore:
    | Map<string, AttendanceProofBucket>
    | undefined;
}

function getLocalProofStore(): Map<string, AttendanceProofBucket> {
  if (!globalThis.__cilAttendanceProofStore) {
    globalThis.__cilAttendanceProofStore = new Map();
  }
  return globalThis.__cilAttendanceProofStore;
}

function getWorkspaceBucket(workspaceId: string): AttendanceProofBucket {
  const store = getLocalProofStore();
  let bucket = store.get(workspaceId);
  if (!bucket) {
    bucket = {
      branches: new Map([
        [
          'branch-hq',
          {
            id: 'branch-hq',
            workspaceId,
            name: 'Cabang Pusat',
            latitude: -6.2607,
            longitude: 106.8142,
            geofenceRadiusMeters: 100,
          },
        ],
      ]),
      logs: new Map(),
    };
    store.set(workspaceId, bucket);
  }
  return bucket;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

export class AttendanceProofRepository {
  private readonly supabaseUrl: string;
  private readonly serviceRoleKey: string;
  private readonly storage: R2StorageService;

  constructor(storage?: R2StorageService) {
    this.supabaseUrl = (
      process.env.SUPABASE_URL ??
      process.env.NEXT_PUBLIC_SUPABASE_URL ??
      ''
    )
      .trim()
      .replace(/\/+$/, '');
    this.serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
    this.storage = storage ?? new R2StorageService();
  }

  public isSupabaseConfigured(workspaceId?: string): boolean {
    if (!this.supabaseUrl || !this.serviceRoleKey) return false;
    if (workspaceId !== undefined && !isUuid(workspaceId)) return false;
    return true;
  }

  private async supabaseRest<T>(
    tablePath: string,
    init?: RequestInit & { prefer?: string },
  ): Promise<T> {
    const headers: Record<string, string> = {
      apikey: this.serviceRoleKey,
      Authorization: `Bearer ${this.serviceRoleKey}`,
      'Content-Type': 'application/json',
      ...(init?.prefer ? { Prefer: init.prefer } : {}),
    };
    const res = await fetch(`${this.supabaseUrl}/rest/v1/${tablePath}`, {
      ...init,
      headers: {
        ...headers,
        ...(init?.headers as Record<string, string> | undefined),
      },
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new Error(
        `Supabase attendance query failed (${res.status}): ${detail.slice(0, 160)}`,
      );
    }
    const text = await res.text();
    return (text ? JSON.parse(text) : null) as T;
  }

  public async getBranchGeofence(
    workspaceId: string,
    branchId: string,
  ): Promise<BranchGeofenceConfig | null> {
    if (!branchId) return null;

    if (this.isSupabaseConfigured(workspaceId)) {
      const q = new URLSearchParams({
        select: 'id,workspace_id,name,latitude,longitude,geofence_radius_meters',
        id: `eq.${branchId}`,
        workspace_id: `eq.${workspaceId}`,
        limit: '1',
      });
      const rows = await this.supabaseRest<
        Array<{
          id: string;
          workspace_id: string;
          name?: string | null;
          latitude: number | null;
          longitude: number | null;
          geofence_radius_meters: number | null;
        }>
      >(`branches?${q.toString()}`, { method: 'GET' });
      const row = rows?.[0];
      if (!row) return null;
      return {
        id: row.id,
        workspaceId: row.workspace_id,
        name: row.name ?? 'Cabang Utama',
        latitude: row.latitude,
        longitude: row.longitude,
        geofenceRadiusMeters: row.geofence_radius_meters ?? 100,
      };
    }

    const bucket = getWorkspaceBucket(workspaceId);
    return bucket.branches.get(branchId) ?? null;
  }

  public async registerSandboxBranch(config: BranchGeofenceConfig): Promise<void> {
    const bucket = getWorkspaceBucket(config.workspaceId);
    bucket.branches.set(config.id, config);
  }

  public async recordClockEvent(input: {
    workspaceId: string;
    employeeId: string;
    branchId: string;
    action: 'CLOCK_IN' | 'CLOCK_OUT';
    latitude: number;
    longitude: number;
    accuracyMeters: number;
    isRemoteAssignment: boolean;
    photoBuffer: Buffer;
    photoMimeType: string;
    deviceFingerprint: string;
    now?: Date;
  }): Promise<{
    logId: string;
    action: 'CLOCK_IN' | 'CLOCK_OUT';
    geofenceStatus: GeofenceStatus;
    distanceMeters: number | null;
    verificationStatus: AttendanceVerificationStatus;
    r2Key: string;
  }> {
    const now = input.now ?? new Date();
    const workDate = now.toISOString().slice(0, 10);

    const branch = await this.getBranchGeofence(
      input.workspaceId,
      input.branchId,
    );

    const evaluation = evaluateAttendanceGeofence({
      lat: input.latitude,
      lng: input.longitude,
      accuracyMeters: input.accuracyMeters,
      isRemoteAssignment: input.isRemoteAssignment,
      branchLat: branch?.latitude ?? null,
      branchLng: branch?.longitude ?? null,
      branchRadiusMeters: branch?.geofenceRadiusMeters ?? 100,
    });

    const r2Key = buildAttendanceR2Key({
      workspaceId: input.workspaceId,
      employeeId: input.employeeId,
      workDate,
      action: input.action,
    });

    await this.storage.uploadAssetBuffer({
      key: r2Key,
      buffer: input.photoBuffer,
      mimeType: input.photoMimeType,
    });

    if (this.isSupabaseConfigured(input.workspaceId)) {
      if (input.action === 'CLOCK_IN') {
        const rows = await this.supabaseRest<Array<{ id: string }>>(
          'attendance_logs?on_conflict=employee_id,work_date&select=id',
          {
            method: 'POST',
            prefer: 'resolution=merge-duplicates,return=representation',
            body: JSON.stringify({
              workspace_id: input.workspaceId,
              employee_id: input.employeeId,
              branch_id: branch?.id ?? null,
              work_date: workDate,
              status: 'PRESENT',
              clock_in_at: now.toISOString(),
              clock_in_photo_r2_key: r2Key,
              clock_in_lat: input.latitude,
              clock_in_lng: input.longitude,
              clock_in_accuracy_m: input.accuracyMeters,
              clock_in_distance_m: evaluation.distanceMeters,
              geofence_status: evaluation.geofenceStatus,
              verification_status: evaluation.verificationStatus,
              device_fingerprint: input.deviceFingerprint,
            }),
          },
        );
        return {
          logId: rows?.[0]?.id ?? crypto.randomUUID(),
          action: input.action,
          geofenceStatus: evaluation.geofenceStatus,
          distanceMeters: evaluation.distanceMeters,
          verificationStatus: evaluation.verificationStatus,
          r2Key,
        };
      }

      const q = new URLSearchParams({
        workspace_id: `eq.${input.workspaceId}`,
        employee_id: `eq.${input.employeeId}`,
        work_date: `eq.${workDate}`,
        select: 'id',
      });
      const rows = await this.supabaseRest<Array<{ id: string }>>(
        `attendance_logs?${q.toString()}`,
        {
          method: 'PATCH',
          prefer: 'return=representation',
          body: JSON.stringify({
            clock_out_at: now.toISOString(),
            clock_out_photo_r2_key: r2Key,
            clock_out_lat: input.latitude,
            clock_out_lng: input.longitude,
            clock_out_distance_m: evaluation.distanceMeters,
          }),
        },
      );
      return {
        logId: rows?.[0]?.id ?? crypto.randomUUID(),
        action: input.action,
        geofenceStatus: evaluation.geofenceStatus,
        distanceMeters: evaluation.distanceMeters,
        verificationStatus: evaluation.verificationStatus,
        r2Key,
      };
    }

    // In-memory sandbox store (tenant-isolated by workspaceId)
    const bucket = getWorkspaceBucket(input.workspaceId);
    const existing = Array.from(bucket.logs.values()).find(
      (item) =>
        item.employeeId === input.employeeId && item.workDate === workDate,
    );

    if (input.action === 'CLOCK_IN') {
      const id = existing?.id ?? crypto.randomUUID();
      const record: StoredAttendanceProofRecord = {
        id,
        workspaceId: input.workspaceId,
        employeeId: input.employeeId,
        branchId: branch?.id ?? null,
        branchName: branch?.name ?? 'Cabang Pusat',
        workDate,
        status: 'PRESENT',
        clockInAt: now.toISOString(),
        clockInPhotoR2Key: r2Key,
        clockInLat: input.latitude,
        clockInLng: input.longitude,
        clockInAccuracyMeters: input.accuracyMeters,
        clockInDistanceMeters: evaluation.distanceMeters,
        clockOutAt: existing?.clockOutAt ?? null,
        clockOutPhotoR2Key: existing?.clockOutPhotoR2Key ?? null,
        clockOutLat: existing?.clockOutLat ?? null,
        clockOutLng: existing?.clockOutLng ?? null,
        clockOutDistanceMeters: existing?.clockOutDistanceMeters ?? null,
        geofenceStatus: evaluation.geofenceStatus,
        verificationStatus: evaluation.verificationStatus,
        deviceFingerprint: input.deviceFingerprint,
        reviewedBy: null,
        reviewedAt: null,
        reviewNote: null,
      };
      bucket.logs.set(id, record);
      return {
        logId: id,
        action: input.action,
        geofenceStatus: evaluation.geofenceStatus,
        distanceMeters: evaluation.distanceMeters,
        verificationStatus: evaluation.verificationStatus,
        r2Key,
      };
    }

    if (!existing) {
      throw new Error(
        'Catatan clock-in hari ini tidak ditemukan untuk karyawan tersebut.',
      );
    }

    existing.clockOutAt = now.toISOString();
    existing.clockOutPhotoR2Key = r2Key;
    existing.clockOutLat = input.latitude;
    existing.clockOutLng = input.longitude;
    existing.clockOutDistanceMeters = evaluation.distanceMeters;
    bucket.logs.set(existing.id, existing);

    return {
      logId: existing.id,
      action: input.action,
      geofenceStatus: existing.geofenceStatus,
      distanceMeters: evaluation.distanceMeters,
      verificationStatus: existing.verificationStatus,
      r2Key,
    };
  }

  public async reviewAttendanceLog(input: {
    workspaceId: string;
    logId: string;
    decision: AttendanceReviewDecision;
    reviewerUserId: string;
    note?: string | null;
  }): Promise<{
    id: string;
    status: string;
    verification_status: AttendanceVerificationStatus;
    reviewed_by: string;
    reviewed_at: string;
    review_note: string | null;
  }> {
    const reviewedAt = new Date().toISOString();
    const cleanedNote = input.note?.trim().slice(0, 300) || null;

    if (this.isSupabaseConfigured(input.workspaceId)) {
      const patch: Record<string, unknown> = {
        verification_status: input.decision,
        reviewed_by: input.reviewerUserId,
        reviewed_at: reviewedAt,
        review_note: cleanedNote,
      };
      if (input.decision === 'FLAGGED_INVALID') {
        patch.status = 'ABSENT';
      }

      const q = new URLSearchParams({
        id: `eq.${input.logId}`,
        workspace_id: `eq.${input.workspaceId}`,
        select: 'id,status,verification_status,reviewed_by,reviewed_at,review_note',
      });

      const rows = await this.supabaseRest<
        Array<{
          id: string;
          status: string;
          verification_status: AttendanceVerificationStatus;
          reviewed_by: string;
          reviewed_at: string;
          review_note: string | null;
        }>
      >(`attendance_logs?${q.toString()}`, {
        method: 'PATCH',
        prefer: 'return=representation',
        body: JSON.stringify(patch),
      });

      const updated = rows?.[0];
      if (!updated) {
        throw new Error('Log absensi tidak ditemukan pada workspace ini.');
      }
      return updated;
    }

    const bucket = getWorkspaceBucket(input.workspaceId);
    const existing = bucket.logs.get(input.logId);
    if (!existing || existing.workspaceId !== input.workspaceId) {
      // Allow reviewing demo/preview log IDs safely within the current sandbox workspace
      if (input.logId.startsWith('proof-')) {
        const synthetic: StoredAttendanceProofRecord = {
          id: input.logId,
          workspaceId: input.workspaceId,
          employeeId: input.logId.replace(/^proof-/, ''),
          branchId: 'branch-hq',
          branchName: 'Cabang Pusat',
          workDate: new Date().toISOString().slice(0, 10),
          status: input.decision === 'FLAGGED_INVALID' ? 'ABSENT' : 'PRESENT',
          clockInAt: reviewedAt,
          clockInPhotoR2Key: null,
          clockInLat: null,
          clockInLng: null,
          clockInAccuracyMeters: null,
          clockInDistanceMeters: null,
          clockOutAt: null,
          clockOutPhotoR2Key: null,
          clockOutLat: null,
          clockOutLng: null,
          clockOutDistanceMeters: null,
          geofenceStatus: 'OUT_OF_ZONE',
          verificationStatus: input.decision,
          deviceFingerprint: null,
          reviewedBy: input.reviewerUserId,
          reviewedAt,
          reviewNote: cleanedNote,
        };
        bucket.logs.set(synthetic.id, synthetic);
        return {
          id: synthetic.id,
          status: synthetic.status,
          verification_status: synthetic.verificationStatus,
          reviewed_by: input.reviewerUserId,
          reviewed_at: reviewedAt,
          review_note: cleanedNote,
        };
      }
      throw new Error('Log absensi tidak ditemukan pada workspace ini.');
    }

    existing.verificationStatus = input.decision;
    existing.reviewedBy = input.reviewerUserId;
    existing.reviewedAt = reviewedAt;
    existing.reviewNote = cleanedNote;
    if (input.decision === 'FLAGGED_INVALID') {
      existing.status = 'ABSENT';
    }
    bucket.logs.set(existing.id, existing);

    return {
      id: existing.id,
      status: existing.status,
      verification_status: existing.verificationStatus,
      reviewed_by: input.reviewerUserId,
      reviewed_at: reviewedAt,
      review_note: cleanedNote,
    };
  }

  public async listTodayProofs(workspaceId: string): Promise<
    Array<
      StoredAttendanceProofRecord & {
        clockInPhotoUrl: string | null;
        clockOutPhotoUrl: string | null;
      }
    >
  > {
    if (this.isSupabaseConfigured(workspaceId)) {
      const workDate = new Date().toISOString().slice(0, 10);
      const q = new URLSearchParams({
        select:
          'id,workspace_id,employee_id,branch_id,work_date,status,clock_in_at,clock_in_photo_r2_key,clock_in_lat,clock_in_lng,clock_in_accuracy_m,clock_in_distance_m,clock_out_at,clock_out_photo_r2_key,clock_out_lat,clock_out_lng,clock_out_distance_m,geofence_status,verification_status,device_fingerprint,reviewed_by,reviewed_at,review_note',
        workspace_id: `eq.${workspaceId}`,
        work_date: `eq.${workDate}`,
        order: 'clock_in_at.desc',
      });
      const rows = await this.supabaseRest<Array<Record<string, unknown>>>(
        `attendance_logs?${q.toString()}`,
        { method: 'GET' },
      );

      return (rows ?? []).map((row) => {
        const inKey =
          typeof row.clock_in_photo_r2_key === 'string'
            ? row.clock_in_photo_r2_key
            : null;
        const outKey =
          typeof row.clock_out_photo_r2_key === 'string'
            ? row.clock_out_photo_r2_key
            : null;
        return {
          id: String(row.id),
          workspaceId: String(row.workspace_id),
          employeeId: String(row.employee_id),
          branchId: row.branch_id ? String(row.branch_id) : null,
          branchName: 'Outlet Utama',
          workDate: String(row.work_date),
          status: (row.status as StoredAttendanceProofRecord['status']) ?? 'PRESENT',
          clockInAt: row.clock_in_at ? String(row.clock_in_at) : null,
          clockInPhotoR2Key: inKey,
          clockInLat: typeof row.clock_in_lat === 'number' ? row.clock_in_lat : null,
          clockInLng: typeof row.clock_in_lng === 'number' ? row.clock_in_lng : null,
          clockInAccuracyMeters:
            typeof row.clock_in_accuracy_m === 'number'
              ? row.clock_in_accuracy_m
              : null,
          clockInDistanceMeters:
            typeof row.clock_in_distance_m === 'number'
              ? row.clock_in_distance_m
              : null,
          clockOutAt: row.clock_out_at ? String(row.clock_out_at) : null,
          clockOutPhotoR2Key: outKey,
          clockOutLat: typeof row.clock_out_lat === 'number' ? row.clock_out_lat : null,
          clockOutLng: typeof row.clock_out_lng === 'number' ? row.clock_out_lng : null,
          clockOutDistanceMeters:
            typeof row.clock_out_distance_m === 'number'
              ? row.clock_out_distance_m
              : null,
          geofenceStatus:
            (row.geofence_status as GeofenceStatus) ?? 'IN_ZONE',
          verificationStatus:
            (row.verification_status as AttendanceVerificationStatus) ??
            'AUTO_VERIFIED',
          deviceFingerprint:
            typeof row.device_fingerprint === 'string'
              ? row.device_fingerprint
              : null,
          reviewedBy: row.reviewed_by ? String(row.reviewed_by) : null,
          reviewedAt: row.reviewed_at ? String(row.reviewed_at) : null,
          reviewNote: row.review_note ? String(row.review_note) : null,
          clockInPhotoUrl: inKey ? this.storage.getSignedReadUrl(inKey) : null,
          clockOutPhotoUrl: outKey ? this.storage.getSignedReadUrl(outKey) : null,
        };
      });
    }

    const bucket = getWorkspaceBucket(workspaceId);
    return Array.from(bucket.logs.values()).map((log) => ({
      ...log,
      clockInPhotoUrl: log.clockInPhotoR2Key
        ? this.storage.getSignedReadUrl(log.clockInPhotoR2Key)
        : null,
      clockOutPhotoUrl: log.clockOutPhotoR2Key
        ? this.storage.getSignedReadUrl(log.clockOutPhotoR2Key)
        : null,
    }));
  }
}
