// Business Pillar 2: People — GPS/Photo Attendance, Shifts, Productivity & Payroll Engine.
// TODO(ANTIGRAVITY): Connect payroll commit to Double-Entry BalancedJournalDraft (Debit 5201 Beban Gaji / Kredit 1101 Kas & Bank)
// and emit PAYROLL_PERIOD_POSTED + ATTENDANCE_ANOMALY_FLAGGED to crossPillarEventBus.

export {
  AttendanceProofRepository,
  buildAttendanceR2Key,
  calculateHaversineMeters,
  evaluateAttendanceGeofence,
  formatDistanceCompact,
  isValidGpsCoordinate,
  sanitizeStorageSegment,
  type AttendanceReviewDecision,
  type AttendanceVerificationStatus,
  type BranchGeofenceConfig,
  type GeofenceEvaluationResult,
  type GeofenceStatus,
  type StoredAttendanceProofRecord,
} from '../../engine/people/attendance-geofence.ts';
