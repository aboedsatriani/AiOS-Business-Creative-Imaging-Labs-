-- ============================================================================
-- 005_attendance_photo_geofence.sql
-- Branch Geofence Coordinates & Photo/GPS Attendance Verification Columns
-- Runs sequentially after 004_mature_accounting_and_strategy.sql (public.branches)
-- ============================================================================

-- 1. Titik Koordinat & Radius Geofence pada Cabang / Outlet (public.branches dari migrasi 004)
ALTER TABLE public.branches
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS geofence_radius_meters INTEGER NOT NULL DEFAULT 100
    CHECK (geofence_radius_meters BETWEEN 20 AND 5000);

-- Pastikan status attendance_logs mendukung nilai lokal & canonical API (PRESENT / ABSENT)
ALTER TABLE public.attendance_logs
  DROP CONSTRAINT IF EXISTS attendance_logs_status_check;

ALTER TABLE public.attendance_logs
  ADD CONSTRAINT attendance_logs_status_check
  CHECK (status IN ('Hadir', 'Terlambat', 'Izin', 'Off', 'PRESENT', 'ABSENT'));

-- 2. Bukti Foto (R2 Key), GPS & Status Verifikasi Admin pada Attendance Logs
ALTER TABLE public.attendance_logs
  ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS clock_in_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS clock_in_photo_r2_key TEXT,
  ADD COLUMN IF NOT EXISTS clock_in_lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS clock_in_lng DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS clock_in_accuracy_m DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS clock_in_distance_m INTEGER,
  ADD COLUMN IF NOT EXISTS clock_out_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS clock_out_photo_r2_key TEXT,
  ADD COLUMN IF NOT EXISTS clock_out_lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS clock_out_lng DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS clock_out_distance_m INTEGER,
  ADD COLUMN IF NOT EXISTS geofence_status TEXT NOT NULL DEFAULT 'IN_ZONE'
    CHECK (geofence_status IN ('IN_ZONE', 'OUT_OF_ZONE', 'REMOTE_ASSIGNMENT', 'NO_GPS')),
  ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'AUTO_VERIFIED'
    CHECK (verification_status IN ('AUTO_VERIFIED', 'NEEDS_REVIEW', 'APPROVED_EXCEPTION', 'FLAGGED_INVALID')),
  ADD COLUMN IF NOT EXISTS device_fingerprint TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS review_note TEXT;

CREATE INDEX IF NOT EXISTS idx_attendance_verification
  ON public.attendance_logs (workspace_id, work_date DESC, verification_status);
