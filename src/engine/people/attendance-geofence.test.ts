import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  AttendanceProofRepository,
  buildAttendanceR2Key,
  calculateHaversineMeters,
  evaluateAttendanceGeofence,
  formatDistanceCompact,
  isValidGpsCoordinate,
} from './attendance-geofence.ts';
import { POST as handleClockPost } from '../../app/api/people/attendance/clock/route.ts';
import { PATCH as handleReviewPatch } from '../../app/api/people/attendance/[logId]/review/route.ts';

test('005_attendance_photo_geofence.sql defines branches geofence and attendance_logs verification columns', () => {
  const sqlPath = path.resolve(
    process.cwd(),
    'supabase/migrations/005_attendance_photo_geofence.sql',
  );
  const sql = fs.readFileSync(sqlPath, 'utf8');
  assert.ok(sql.includes('geofence_radius_meters'));
  assert.ok(sql.includes('clock_in_photo_r2_key'));
  assert.ok(sql.includes('geofence_status'));
  assert.ok(sql.includes('verification_status'));
  assert.ok(sql.includes('idx_attendance_verification'));
});

test('calculateHaversineMeters computes accurate meter distances on server', () => {
  // Identical point = 0m
  assert.equal(
    calculateHaversineMeters(-6.2607, 106.8142, -6.2607, 106.8142),
    0,
  );

  // ~14m offset near Kemang Jakarta
  const near = calculateHaversineMeters(-6.2607, 106.8142, -6.26082, 106.81424);
  assert.ok(near >= 10 && near <= 25, `Expected ~14m, got ${near}`);

  // ~1.42km offset
  const far = calculateHaversineMeters(-6.2607, 106.8142, -6.248, 106.8152);
  assert.ok(far >= 1300 && far <= 1550, `Expected ~1420m, got ${far}`);
});

test('evaluateAttendanceGeofence enforces IN_ZONE, OUT_OF_ZONE, REMOTE_ASSIGNMENT, and accuracy > 150m', () => {
  const inZone = evaluateAttendanceGeofence({
    lat: -6.26075,
    lng: 106.81422,
    accuracyMeters: 18,
    isRemoteAssignment: false,
    branchLat: -6.2607,
    branchLng: 106.8142,
    branchRadiusMeters: 100,
  });
  assert.equal(inZone.geofenceStatus, 'IN_ZONE');
  assert.equal(inZone.verificationStatus, 'AUTO_VERIFIED');
  assert.equal(inZone.needsAdminReview, false);

  const outZone = evaluateAttendanceGeofence({
    lat: -6.248,
    lng: 106.8152,
    accuracyMeters: 22,
    isRemoteAssignment: false,
    branchLat: -6.2607,
    branchLng: 106.8142,
    branchRadiusMeters: 100,
  });
  assert.equal(outZone.geofenceStatus, 'OUT_OF_ZONE');
  assert.equal(outZone.verificationStatus, 'NEEDS_REVIEW');
  assert.equal(outZone.needsAdminReview, true);

  const lowAccuracy = evaluateAttendanceGeofence({
    lat: -6.26071,
    lng: 106.81421,
    accuracyMeters: 210,
    isRemoteAssignment: false,
    branchLat: -6.2607,
    branchLng: 106.8142,
    branchRadiusMeters: 100,
  });
  assert.equal(lowAccuracy.geofenceStatus, 'IN_ZONE');
  assert.equal(lowAccuracy.verificationStatus, 'NEEDS_REVIEW');

  const remote = evaluateAttendanceGeofence({
    lat: -6.21,
    lng: 106.82,
    accuracyMeters: 15,
    isRemoteAssignment: true,
    branchLat: -6.2607,
    branchLng: 106.8142,
    branchRadiusMeters: 100,
  });
  assert.equal(remote.geofenceStatus, 'REMOTE_ASSIGNMENT');
  assert.equal(remote.verificationStatus, 'NEEDS_REVIEW');
});

test('buildAttendanceR2Key strips traversal characters and formats safely', () => {
  const key = buildAttendanceR2Key({
    workspaceId: '../ws_01',
    employeeId: '../../emp/99',
    workDate: '2026-12-11',
    action: 'CLOCK_IN',
  });
  assert.equal(key, 'attendance/ws_01/2026-12/2026-12-11_emp99_in.jpg');
  assert.ok(!key.includes('..'));
  assert.equal(isValidGpsCoordinate(-6.26, 106.81), true);
  assert.equal(isValidGpsCoordinate(120, 106.81), false);
  assert.equal(formatDistanceCompact(1420), '1,4 km');
  assert.equal(formatDistanceCompact(14), '14m');
});

test('POST /api/people/attendance/clock and PATCH /api/people/attendance/[logId]/review enforce geofence & payroll ABSENT sync', async () => {
  // 1. Trigger out-of-zone CLOCK_IN with live photo buffer
  const form = new FormData();
  form.set('employeeId', 'st-test-01');
  form.set('branchId', 'branch-hq');
  form.set('action', 'CLOCK_IN');
  form.set('latitude', '-6.2480');
  form.set('longitude', '106.8152');
  form.set('accuracyMeters', '18');
  form.set('isRemoteAssignment', 'false');
  form.set(
    'photo',
    new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])], 'selfie.jpg', {
      type: 'image/jpeg',
    }),
  );

  const clockReq = new Request('http://localhost:3000/api/people/attendance/clock', {
    method: 'POST',
    headers: {
      origin: 'http://localhost:3000',
      host: 'localhost:3000',
      'user-agent': 'UnitTestRunner/1.0',
    },
    body: form,
  });

  const clockRes = await handleClockPost(clockReq);
  assert.equal(clockRes.status, 200);
  const setCookie = clockRes.headers.get('set-cookie') ?? '';
  const cookiePair = setCookie.split(';')[0];
  const clockJson = (await clockRes.json()) as {
    recorded: boolean;
    logId: string;
    geofenceStatus: string;
    distanceMeters: number;
    verificationStatus: string;
  };

  assert.equal(clockJson.recorded, true);
  assert.equal(clockJson.geofenceStatus, 'OUT_OF_ZONE');
  assert.equal(clockJson.verificationStatus, 'NEEDS_REVIEW');
  assert.ok(clockJson.distanceMeters > 1000);

  // 2. Reject invalid MIME upload
  const badForm = new FormData();
  badForm.set('employeeId', 'st-test-01');
  badForm.set('latitude', '-6.2607');
  badForm.set('longitude', '106.8142');
  badForm.set(
    'photo',
    new File(['<script>alert(1)</script>'], 'evil.html', { type: 'text/html' }),
  );
  const badRes = await handleClockPost(
    new Request('http://localhost:3000/api/people/attendance/clock', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        cookie: cookiePair,
      },
      body: badForm,
    }),
  );
  assert.equal(badRes.status, 400);

  // 3. Admin rejects proof -> status flips to ABSENT for Payroll deduction
  const reviewReq = new Request(
    `http://localhost:3000/api/people/attendance/${clockJson.logId}/review`,
    {
      method: 'PATCH',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        cookie: cookiePair,
      },
      body: JSON.stringify({
        decision: 'FLAGGED_INVALID',
        note: 'Foto buram dan lokasi di luar radius cabang',
      }),
    },
  );

  const reviewRes = await handleReviewPatch(reviewReq, {
    params: Promise.resolve({ logId: clockJson.logId }),
  });
  assert.equal(reviewRes.status, 200);
  const reviewJson = (await reviewRes.json()) as {
    updated: boolean;
    record: { status: string; verification_status: string; review_note: string };
  };
  assert.equal(reviewJson.updated, true);
  assert.equal(reviewJson.record.status, 'ABSENT');
  assert.equal(reviewJson.record.verification_status, 'FLAGGED_INVALID');
  assert.equal(
    reviewJson.record.review_note,
    'Foto buram dan lokasi di luar radius cabang',
  );

  // 4. Cross-workspace anti-IDOR check (fresh unauthenticated cookie cannot review another workspace's log)
  const crossRes = await handleReviewPatch(
    new Request(
      `http://localhost:3000/api/people/attendance/${clockJson.logId}/review`,
      {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
        },
        body: JSON.stringify({ decision: 'APPROVED_EXCEPTION' }),
      },
    ),
    { params: Promise.resolve({ logId: clockJson.logId }) },
  );
  assert.equal(crossRes.status, 404);

  // 5. Verify AttendanceProofRepository keeps workspaces isolated
  const repo = new AttendanceProofRepository();
  const emptyList = await repo.listTodayProofs('ws_other_tenant');
  assert.equal(emptyList.length, 0);
});
