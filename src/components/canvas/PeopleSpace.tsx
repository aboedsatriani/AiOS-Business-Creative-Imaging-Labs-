'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Calculator,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  MapPin,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserCheck,
  X,
} from 'lucide-react';
import { formatIdr } from '../../data/masterFormulaRegistry';
import { useAsyncMission } from '../../providers/AsyncMissionProvider';
import { useWorkspaceData } from '../../providers/WorkspaceDataProvider';
import type { StaffMember } from '../../types/formula-ui.types';
import {
  getUserAvatarMeta,
  type DonutSegmentInput,
} from '../../utils/visualsMath';
import {
  AttendanceProofDrawer,
  type AttendanceProofDetail,
} from '../people/AttendanceProofDrawer';
import { LiveStatusBeacon, SemanticIconTile } from '../ui/commercial';
import { AmbientAuroraBackdrop } from '../visuals/AmbientAuroraBackdrop';
import { AnimatedCounter } from '../visuals/AnimatedCounter';
import { InteractiveDonutChart } from '../visuals/InteractiveDonutChart';
import {
  VelocityStatusBar,
  type VelocityBarTone,
} from '../visuals/VelocityStatusBar';

type PerformanceTier = 'ALL' | 'top' | 'stable' | 'coach';

const CHECKIN_PORTRAIT_FEMALE =
  '/src/assets/images/staff_checkin_female_1797044041240.jpg';
const CHECKIN_PORTRAIT_MALE =
  '/src/assets/images/staff_checkin_male_1797044039609.jpg';

function classifyStaffPerformance(member: {
  productivityScore: number;
  attendanceToday: 'Hadir' | 'Terlambat' | 'Izin';
}): Exclude<PerformanceTier, 'ALL'> {
  if (member.productivityScore < 75 || member.attendanceToday !== 'Hadir') {
    return 'coach';
  }
  if (member.productivityScore >= 88) return 'top';
  return 'stable';
}

function getScoreTone(score: number): VelocityBarTone {
  if (score >= 88) return 'mint';
  if (score >= 75) return 'cyan';
  return 'gold';
}

function formatDistancePill(
  meters: number | null,
  status: AttendanceProofDetail['geofenceStatus'],
): string {
  if (status === 'REMOTE_ASSIGNMENT') {
    return meters != null
      ? `${(meters / 1000).toFixed(1).replace('.', ',')} km · Tugas Luar`
      : 'Tugas Luar';
  }
  if (meters == null) {
    return status === 'NO_GPS' ? 'Tanpa GPS' : 'Dalam Zona';
  }
  if (status === 'OUT_OF_ZONE') {
    return `${meters.toLocaleString('id-ID')}m · Di Luar Zona`;
  }
  return `${meters.toLocaleString('id-ID')}m · Dalam Zona`;
}

function formatShortAnomalyDetail(proof: AttendanceProofDetail): string {
  const firstName = proof.employeeName.split(' ')[0] || proof.employeeName;
  if (proof.geofenceStatus === 'REMOTE_ASSIGNMENT') {
    return `${firstName} · tugas luar`;
  }
  if (proof.clockInDistanceMeters != null && proof.clockInDistanceMeters >= 1000) {
    return `${firstName} · ${(proof.clockInDistanceMeters / 1000).toFixed(1).replace('.', ',')} km`;
  }
  if (proof.clockInDistanceMeters != null) {
    return `${firstName} · ${proof.clockInDistanceMeters}m`;
  }
  return `${firstName} · perlu tinjauan`;
}

function isLikelyFemaleName(name: string): boolean {
  const first = (name.split(/\s+/)[0] ?? '').toLowerCase();
  return [
    'nadia',
    'rina',
    'sari',
    'tara',
    'clara',
    'maya',
    'putri',
    'dewi',
    'intan',
    'citra',
    'laila',
    'hana',
    'fitri',
    'ayu',
  ].includes(first);
}

function buildBaselineProofForStaff(
  member: StaffMember,
  idx: number,
  branchName: string,
): AttendanceProofDetail {
  const today = new Date().toISOString().slice(0, 10);
  const photo = isLikelyFemaleName(member.name)
    ? CHECKIN_PORTRAIT_FEMALE
    : CHECKIN_PORTRAIT_MALE;

  // Deterministic realistic GPS showcase profiles:
  // Late / non-Hadir staff -> OUT_OF_ZONE (1.420m, NEEDS_REVIEW)
  // Second logistics/field staff (idx === 2) -> REMOTE_ASSIGNMENT (NEEDS_REVIEW)
  // All others -> IN_ZONE (12m - 48m, AUTO_VERIFIED)
  if (member.attendanceToday !== 'Hadir') {
    return {
      logId: `proof-${member.id}`,
      employeeId: member.id,
      employeeName: member.name,
      roleTitle: member.role,
      workDate: today,
      branchName,
      clockInTime: '09:18 WIB',
      clockInPhotoUrl: photo,
      clockInLat: -6.248012,
      clockInLng: 106.815241,
      clockInDistanceMeters: 1420,
      clockInAccuracyMeters: 24,
      clockOutTime: null,
      clockOutPhotoUrl: null,
      geofenceStatus: 'OUT_OF_ZONE',
      verificationStatus: 'NEEDS_REVIEW',
      deviceFingerprint: '182.253.112.44 | Mozilla/5.0 (iPhone; CPU iPhone OS 18_1)',
    };
  }

  if (idx === 2) {
    return {
      logId: `proof-${member.id}`,
      employeeId: member.id,
      employeeName: member.name,
      roleTitle: member.role,
      workDate: today,
      branchName,
      clockInTime: '08:54 WIB',
      clockInPhotoUrl: photo,
      clockInLat: -6.238845,
      clockInLng: 106.829112,
      clockInDistanceMeters: 2850,
      clockInAccuracyMeters: 19,
      clockOutTime: null,
      clockOutPhotoUrl: null,
      geofenceStatus: 'REMOTE_ASSIGNMENT',
      verificationStatus: 'NEEDS_REVIEW',
      deviceFingerprint: '114.122.41.90 | Mozilla/5.0 (Linux; Android 14; Pixel 8)',
    };
  }

  const dist = 12 + ((idx * 11) % 34);
  return {
    logId: `proof-${member.id}`,
    employeeId: member.id,
    employeeName: member.name,
    roleTitle: member.role,
    workDate: today,
    branchName,
    clockInTime: `08:${String(42 + (idx % 14)).padStart(2, '0')} WIB`,
    clockInPhotoUrl: photo,
    clockInLat: -6.260712 + idx * 0.00003,
    clockInLng: 106.814218 - idx * 0.00002,
    clockInDistanceMeters: dist,
    clockInAccuracyMeters: 14,
    clockOutTime: idx === 0 ? '17:45 WIB' : null,
    clockOutPhotoUrl: idx === 0 ? photo : null,
    geofenceStatus: 'IN_ZONE',
    verificationStatus: 'AUTO_VERIFIED',
    deviceFingerprint: '103.144.22.18 | Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)',
  };
}

function StaffProofThumbnail({
  photoUrl,
  name,
  memberId,
  verificationStatus,
  onClick,
}: {
  photoUrl: string | null;
  name: string;
  memberId: string;
  verificationStatus: AttendanceProofDetail['verificationStatus'];
  onClick: (e: React.MouseEvent) => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const avatar = getUserAvatarMeta(name, `${memberId}@team.local`, 'google');

  const isAlert =
    verificationStatus === 'NEEDS_REVIEW' ||
    verificationStatus === 'FLAGGED_INVALID';

  const ringTone =
    verificationStatus === 'NEEDS_REVIEW'
      ? 'ring-[#FF7A8A]/75'
      : verificationStatus === 'FLAGGED_INVALID'
        ? 'ring-[#FF7A8A]'
        : 'ring-[#A8F0D6]/50';

  const statusDot = isAlert ? 'bg-[#FF7A8A]' : 'bg-[#A8F0D6]';

  return (
    <span
      role="button"
      tabIndex={0}
      aria-label={`Lihat bukti foto absensi ${name}`}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick(e as unknown as React.MouseEvent);
        }
      }}
      className={`group/thumb relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl ring-1 transition-transform duration-200 hover:scale-105 ${ringTone} ${avatar.bgClass} ${avatar.textClass}`}
    >
      {photoUrl && !imgFailed ? (
        <img
          src={photoUrl}
          alt={`Selfie clock-in ${name}`}
          width={44}
          height={44}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="text-xs font-semibold">{avatar.initials}</span>
      )}
      <span
        aria-hidden="true"
        className="absolute bottom-0.5 right-0.5 flex h-2.5 w-2.5 items-center justify-center"
      >
        {!prefersReducedMotion && (
          <motion.span
            className={`absolute inset-0 rounded-full ${statusDot}`}
            animate={{ scale: [1, 2], opacity: [0.7, 0] }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeOut' }}
          />
        )}
        <span
          className={`relative h-2 w-2 rounded-full ring-2 ring-[#10182D] ${statusDot}`}
        />
      </span>
    </span>
  );
}

export const PeopleSpace: React.FC = () => {
  const {
    state,
    addStaffMember,
    correctStaffShift,
    updatePayrollStatus,
  } = useWorkspaceData();
  const { openMission } = useAsyncMission();

  const [expandedStaffId, setExpandedStaffId] = useState<string | null>(null);
  const [correctedIds, setCorrectedIds] = useState<Record<string, boolean>>({});
  const [selectedDepartment, setSelectedDepartment] = useState<string>('ALL');
  const [selectedPerfTier, setSelectedPerfTier] =
    useState<PerformanceTier>('ALL');
  const [filterNeedsReviewOnly, setFilterNeedsReviewOnly] = useState(false);
  const [showAddStaffForm, setShowAddStaffForm] = useState(false);

  const [proofOverrides, setProofOverrides] = useState<
    Record<string, Partial<AttendanceProofDetail>>
  >({});
  const [liveProofsByEmployee, setLiveProofsByEmployee] = useState<
    Record<string, AttendanceProofDetail>
  >({});
  const [activeProof, setActiveProof] = useState<AttendanceProofDetail | null>(
    null,
  );
  const [reviewBanner, setReviewBanner] = useState<{
    tone: 'mint' | 'coral';
    text: string;
  } | null>(null);

  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState('');
  const [staffDept, setStaffDept] = useState('Operasional');
  const [staffSalary, setStaffSalary] = useState('4800000');
  const [staffOvertime, setStaffOvertime] = useState('4');
  const [staffAttendance, setStaffAttendance] = useState<
    'Hadir' | 'Terlambat' | 'Izin'
  >('Terlambat');

  // Hydrate live photo/GPS attendance proofs from backend if available
  useEffect(() => {
    let active = true;
    const loadProofs = async () => {
      try {
        const res = await fetch('/api/people/attendance/clock', {
          method: 'GET',
          credentials: 'include',
        });
        if (!res.ok || !active) return;
        const json = (await res.json()) as {
          proofs?: Array<{
            id: string;
            employeeId: string;
            branchName: string;
            workDate: string;
            clockInAt: string | null;
            clockInPhotoUrl: string | null;
            clockInLat: number | null;
            clockInLng: number | null;
            clockInDistanceMeters: number | null;
            clockInAccuracyMeters: number | null;
            clockOutAt: string | null;
            clockOutPhotoUrl: string | null;
            geofenceStatus: AttendanceProofDetail['geofenceStatus'];
            verificationStatus: AttendanceProofDetail['verificationStatus'];
            deviceFingerprint: string | null;
            reviewNote: string | null;
          }>;
        };
        if (!active || !Array.isArray(json.proofs) || json.proofs.length === 0) {
          return;
        }
        const map: Record<string, AttendanceProofDetail> = {};
        for (const row of json.proofs) {
          const staff = state.staff.find((s) => s.id === row.employeeId);
          map[row.employeeId] = {
            logId: row.id,
            employeeId: row.employeeId,
            employeeName: staff?.name ?? 'Staf Outlet',
            roleTitle: staff?.role ?? 'Operasional',
            workDate: row.workDate,
            branchName: row.branchName || state.brandDna.activeBranch,
            clockInTime: row.clockInAt
              ? new Date(row.clockInAt).toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                }) + ' WIB'
              : '08:50 WIB',
            clockInPhotoUrl: row.clockInPhotoUrl,
            clockInLat: row.clockInLat,
            clockInLng: row.clockInLng,
            clockInDistanceMeters: row.clockInDistanceMeters,
            clockInAccuracyMeters: row.clockInAccuracyMeters,
            clockOutTime: row.clockOutAt
              ? new Date(row.clockOutAt).toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                }) + ' WIB'
              : null,
            clockOutPhotoUrl: row.clockOutPhotoUrl,
            geofenceStatus: row.geofenceStatus,
            verificationStatus: row.verificationStatus,
            deviceFingerprint: row.deviceFingerprint,
            reviewNote: row.reviewNote,
          };
        }
        setLiveProofsByEmployee(map);
      } catch {
        // Silently keep baseline/demo proofs if offline
      }
    };
    void loadProofs();
    return () => {
      active = false;
    };
  }, [state.staff, state.brandDna.activeBranch]);

  const proofsByStaffId = useMemo<Record<string, AttendanceProofDetail>>(() => {
    const result: Record<string, AttendanceProofDetail> = {};
    state.staff.forEach((member, idx) => {
      const base =
        liveProofsByEmployee[member.id] ??
        buildBaselineProofForStaff(member, idx, state.brandDna.activeBranch);
      const override = proofOverrides[base.logId];
      result[member.id] = override ? { ...base, ...override } : base;
    });
    return result;
  }, [
    state.staff,
    state.brandDna.activeBranch,
    liveProofsByEmployee,
    proofOverrides,
  ]);

  const needsReviewProofs = useMemo(
    () =>
      Object.values(proofsByStaffId).filter(
        (p) => p.verificationStatus === 'NEEDS_REVIEW',
      ),
    [proofsByStaffId],
  );

  const presentToday = state.staff.filter((m) => {
    const proof = proofsByStaffId[m.id];
    if (proof?.verificationStatus === 'FLAGGED_INVALID') return false;
    return m.attendanceToday === 'Hadir';
  }).length;

  const attendancePct =
    state.staff.length > 0
      ? Math.round((presentToday / state.staff.length) * 100)
      : 0;
  const avgScore =
    state.staff.length > 0
      ? Math.round(
          state.staff.reduce((s, m) => s + m.productivityScore, 0) /
            state.staff.length,
        )
      : 0;
  const totalOvertime = state.staff.reduce((s, m) => s + m.overtimeHours, 0);

  const performanceSegments = useMemo<DonutSegmentInput[]>(() => {
    const counts = { top: 0, stable: 0, coach: 0 };
    for (const member of state.staff) {
      counts[classifyStaffPerformance(member)] += 1;
    }

    if (state.staff.length === 0) {
      return [
        {
          id: 'empty-team',
          label: 'Belum ada staf',
          value: 1,
          displayValue: '0 staf',
          sublabel: 'Tambahkan anggota tim untuk melihat peta performa',
          color: '#6F82A6',
        },
      ];
    }

    return [
      {
        id: 'top',
        label: 'Top Performer',
        value: counts.top,
        displayValue: `${counts.top} staf`,
        sublabel: 'Skor >= 88 & hadir tepat waktu',
        color: '#A8F0D6',
        glowColor: 'rgba(168, 240, 214, 0.36)',
      },
      {
        id: 'stable',
        label: 'Stabil',
        value: counts.stable,
        displayValue: `${counts.stable} staf`,
        sublabel: 'Skor 75–87 & ritme terjaga',
        color: '#8FEAFF',
        glowColor: 'rgba(143, 234, 255, 0.35)',
      },
      {
        id: 'coach',
        label: 'Perlu Pendampingan',
        value: counts.coach,
        displayValue: `${counts.coach} staf`,
        sublabel: 'Terlambat/izin atau skor < 75',
        color: '#F2C16B',
        glowColor: 'rgba(242, 193, 107, 0.36)',
      },
    ];
  }, [state.staff]);

  const departments = useMemo(() => {
    const unique = Array.from(new Set(state.staff.map((m) => m.department)));
    return ['ALL', ...unique];
  }, [state.staff]);

  const filteredStaff = useMemo(
    () =>
      state.staff.filter((m) => {
        const matchDept =
          selectedDepartment === 'ALL' || m.department === selectedDepartment;
        const matchTier =
          selectedPerfTier === 'ALL' ||
          classifyStaffPerformance(m) === selectedPerfTier;
        const proof = proofsByStaffId[m.id];
        const matchReview =
          !filterNeedsReviewOnly ||
          proof?.verificationStatus === 'NEEDS_REVIEW';
        return matchDept && matchTier && matchReview;
      }),
    [
      state.staff,
      selectedDepartment,
      selectedPerfTier,
      filterNeedsReviewOnly,
      proofsByStaffId,
    ],
  );

  const handleShiftFix = (staffId: string) => {
    correctStaffShift(staffId);
    setCorrectedIds((prev) => ({ ...prev, [staffId]: true }));
  };

  const handleReviewDecision = async (
    logId: string,
    decision: 'APPROVED_EXCEPTION' | 'FLAGGED_INVALID',
    note: string,
  ): Promise<void> => {
    const targetProof = Object.values(proofsByStaffId).find(
      (p) => p.logId === logId,
    );

    const res = await fetch(
      `/api/people/attendance/${encodeURIComponent(logId)}/review`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          decision,
          note: note.trim() || undefined,
        }),
      },
    );

    if (!res.ok) {
      const errJson = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      throw new Error(
        errJson?.error ?? 'Gagal menyimpan keputusan verifikasi absensi.',
      );
    }

    setProofOverrides((prev) => ({
      ...prev,
      [logId]: {
        verificationStatus: decision,
        reviewNote: note.trim() || null,
      },
    }));

    if (targetProof?.employeeId && decision === 'APPROVED_EXCEPTION') {
      const member = state.staff.find((s) => s.id === targetProof.employeeId);
      if (member && member.attendanceToday !== 'Hadir') {
        correctStaffShift(member.id);
        setCorrectedIds((prev) => ({ ...prev, [member.id]: true }));
      }
      setReviewBanner({
        tone: 'mint',
        text: `Kehadiran ${targetProof.employeeName} disetujui admin & tersinkron ke payroll.`,
      });
    } else if (targetProof) {
      setReviewBanner({
        tone: 'coral',
        text: `Bukti ${targetProof.employeeName} ditolak (Alpha) — potongan prorata otomatis tersinkron ke kalkulasi Payroll.`,
      });
    }
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    const salary = Number(staffSalary.replace(/[^\d]/g, '')) || 0;
    const overtime = Number(staffOvertime) || 0;
    if (!staffName.trim() || !staffRole.trim()) return;
    addStaffMember({
      name: staffName.trim(),
      role: staffRole.trim(),
      department: staffDept.trim() || 'Operasional',
      baseSalary: salary,
      overtimeHours: overtime,
      attendanceToday: staffAttendance,
      deductions: staffAttendance === 'Terlambat' ? 90_000 : 0,
    });
    setStaffName('');
    setStaffRole('');
    setStaffOvertime('0');
    setStaffAttendance('Hadir');
    setShowAddStaffForm(false);
  };

  const perfTierLabelMap: Record<Exclude<PerformanceTier, 'ALL'>, string> = {
    top: 'Top Performer',
    stable: 'Stabil',
    coach: 'Perlu Pendampingan',
  };

  const anomalySummaryText = useMemo(() => {
    if (needsReviewProofs.length === 0) return '';
    const highlights = needsReviewProofs
      .slice(0, 2)
      .map(formatShortAnomalyDetail)
      .join(' & ');
    const extra =
      needsReviewProofs.length > 2
        ? ` +${needsReviewProofs.length - 2} lainnya`
        : '';
    return `${needsReviewProofs.length} absensi di luar radius outlet (${highlights}${extra})`;
  }, [needsReviewProofs]);

  return (
    <div className="relative overflow-x-clip">
      <AmbientAuroraBackdrop accent="cyan-mint" />
      <main className="relative z-10 mx-auto w-full max-w-[1240px] space-y-6 px-4 pb-24 pt-6 sm:px-6 md:px-8 md:pt-8">
        {/* ================================================================ */}
        {/* 1. COMPACT COMMERCIAL HEADER + QUICK ICON ACTIONS               */}
        {/* ================================================================ */}
        <section className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#16203A]/75 px-5 py-4 backdrop-blur-md lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <LiveStatusBeacon
                label={
                  needsReviewProofs.length > 0
                    ? `${needsReviewProofs.length} Perlu Verifikasi GPS`
                    : 'Geofence & Absensi Aktif'
                }
                tone={needsReviewProofs.length > 0 ? 'coral' : 'mint'}
                compact
              />
              <span className="text-[11px] font-medium tabular-nums text-[#8DA0C1]">
                {state.brandDna.activeBranch} · {presentToday}/{state.staff.length} Hadir
              </span>
            </div>
            <h1 className="font-display text-2xl font-medium text-[#F4F7FC] sm:text-3xl">
              Ritme Tim, Absensi &amp; Payroll
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
            <button
              type="button"
              onClick={() => setShowAddStaffForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#A8F0D6]/25 bg-[#10182D]/70 px-3.5 py-2 text-xs font-medium text-[#A8F0D6] transition-colors hover:border-[#A8F0D6]/55 hover:bg-[#1B2848]"
            >
              {showAddStaffForm ? (
                <>
                  <X className="h-3.5 w-3.5" />
                  <span>Tutup Form</span>
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tambah Staf</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => openMission('ops.role_sop_onboarding_kit')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-[#10182D]/70 px-3.5 py-2 text-xs font-medium text-[#D6E1F5] transition-colors hover:border-[#8FEAFF]/45 hover:text-white"
            >
              <FileText className="h-3.5 w-3.5 text-[#8FEAFF]" />
              <span>SOP Posisi</span>
            </button>
            <button
              type="button"
              onClick={() => openMission('ops.productivity_pulse_audit')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#A8F0D6] px-3.5 py-2 text-xs font-semibold text-[#10182D] transition-colors hover:bg-[#8FEAFF]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Audit Tim</span>
            </button>
          </div>
        </section>

        {/* ================================================================ */}
        {/* LEVEL 1: ANOMALY SIGNAL STRIP (ONLY WHEN NEEDS_REVIEW > 0)      */}
        {/* ================================================================ */}
        {needsReviewProofs.length > 0 && (
          <section
            aria-label="Sinyal anomali absensi geofence"
            className="flex flex-col gap-3 rounded-2xl border border-[#FF7A8A]/25 bg-gradient-to-r from-[#FF7A8A]/[0.1] via-[#16203A]/85 to-[#16203A]/75 px-5 py-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-center gap-3.5">
              <SemanticIconTile icon={ShieldAlert} tone="coral" size="md" interactive={false} />
              <div className="space-y-0.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FF7A8A]">
                  Tinjauan Foto &amp; Geofence Hari Ini
                </p>
                <p className="text-sm font-medium text-[#F4F7FC]">
                  {anomalySummaryText}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFilterNeedsReviewOnly((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-2 self-start rounded-xl px-4 py-2 text-xs font-semibold transition-colors sm:self-auto ${
                filterNeedsReviewOnly
                  ? 'border border-[#A8F0D6]/40 bg-[#A8F0D6]/15 text-[#A8F0D6]'
                  : 'bg-[#FF7A8A] text-[#10182D] hover:bg-[#ff96a3]'
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              <span>
                {filterNeedsReviewOnly
                  ? 'Tampilkan Semua Staf'
                  : 'Tinjau Bukti Foto'}
              </span>
            </button>
          </section>
        )}

        {reviewBanner && (
          <div
            role="status"
            className={`mt-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
              reviewBanner.tone === 'mint'
                ? 'border-[#A8F0D6]/25 bg-[#A8F0D6]/10 text-[#A8F0D6]'
                : 'border-[#FF7A8A]/25 bg-[#FF7A8A]/10 text-[#FF7A8A]'
            }`}
          >
            <span>{reviewBanner.text}</span>
            <button
              type="button"
              onClick={() => setReviewBanner(null)}
              aria-label="Tutup notifikasi verifikasi"
              className="rounded p-1 hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {showAddStaffForm && (
          <form
            onSubmit={handleAddStaff}
            className="mt-6 grid gap-4 rounded-xl border border-[#A8F0D6]/18 bg-[#16203A] p-5 sm:grid-cols-12"
          >
            <div className="sm:col-span-3">
              <label
                htmlFor="staff-name"
                className="block text-[11px] text-[#A5B4CF]"
              >
                Nama Staf
              </label>
              <input
                id="staff-name"
                type="text"
                required
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder="Contoh: Raka Pratama"
                className="mt-1.5 w-full rounded-lg border border-[#A8F0D6]/14 bg-[#10182D] px-3 py-2 text-xs text-[#F4F7FC] placeholder-[#6F82A6] focus:border-[#8FEAFF] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="staff-role"
                className="block text-[11px] text-[#A5B4CF]"
              >
                Peran
              </label>
              <input
                id="staff-role"
                type="text"
                required
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value)}
                placeholder="Barista / Admin"
                className="mt-1.5 w-full rounded-lg border border-[#A8F0D6]/14 bg-[#10182D] px-3 py-2 text-xs text-[#F4F7FC] placeholder-[#6F82A6] focus:border-[#8FEAFF] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="staff-dept"
                className="block text-[11px] text-[#A5B4CF]"
              >
                Divisi
              </label>
              <input
                id="staff-dept"
                type="text"
                value={staffDept}
                onChange={(e) => setStaffDept(e.target.value)}
                placeholder="Operasional"
                className="mt-1.5 w-full rounded-lg border border-[#A8F0D6]/14 bg-[#10182D] px-3 py-2 text-xs text-[#F4F7FC] focus:border-[#8FEAFF] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="staff-salary"
                className="block text-[11px] text-[#A5B4CF]"
              >
                Gaji Pokok (Rp)
              </label>
              <input
                id="staff-salary"
                type="number"
                min={0}
                required
                value={staffSalary}
                onChange={(e) => setStaffSalary(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#A8F0D6]/14 bg-[#10182D] px-3 py-2 text-xs tabular-nums text-[#F4F7FC] focus:border-[#8FEAFF] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-1">
              <label
                htmlFor="staff-ot"
                className="block text-[11px] text-[#A5B4CF]"
              >
                Lembur (j)
              </label>
              <input
                id="staff-ot"
                type="number"
                min={0}
                max={120}
                value={staffOvertime}
                onChange={(e) => setStaffOvertime(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#A8F0D6]/14 bg-[#10182D] px-3 py-2 text-xs tabular-nums text-[#F4F7FC] focus:border-[#8FEAFF] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="staff-att"
                className="block text-[11px] text-[#A5B4CF]"
              >
                Absensi Hari Ini
              </label>
              <div className="mt-1.5 flex gap-2">
                <select
                  id="staff-att"
                  value={staffAttendance}
                  onChange={(e) =>
                    setStaffAttendance(
                      e.target.value as 'Hadir' | 'Terlambat' | 'Izin',
                    )
                  }
                  className="w-full rounded-lg border border-[#A8F0D6]/14 bg-[#10182D] px-2.5 py-2 text-xs text-[#F4F7FC] focus:border-[#8FEAFF] focus:outline-none"
                >
                  <option value="Hadir">Hadir</option>
                  <option value="Terlambat">Terlambat</option>
                  <option value="Izin">Izin</option>
                </select>
                <button
                  type="submit"
                  className="shrink-0 rounded-lg bg-[#A8F0D6] px-3.5 py-2 text-xs font-semibold text-[#10182D] hover:bg-[#8FEAFF]"
                >
                  Simpan
                </button>
              </div>
            </div>
          </form>
        )}

        {/* ================================================================ */}
        {/* 2. TEAM OPERATIONAL VISUAL STRIP (DONUT + KPI & PAYROLL STRIP)  */}
        {/* ================================================================ */}
        <section
          aria-label="Visualisasi performa tim dan kesiapan payroll"
          className="mt-8 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12"
        >
          {/* Left: Performance Distribution Donut */}
          <div className="lg:col-span-6">
            <InteractiveDonutChart
              title="Distribusi Performa Tim"
              subtitle="Klik segmen kategori performa untuk memfilter daftar anggota tim di bawah."
              segments={performanceSegments}
              defaultCenterLabel="Skor Rata-Rata"
              defaultCenterValue={`${avgScore}`}
              defaultCenterSublabel={`${state.staff.length} anggota aktif`}
              selectedSegmentId={
                selectedPerfTier === 'ALL' ? null : selectedPerfTier
              }
              onSelectSegment={(seg) => {
                if (
                  seg.id !== 'top' &&
                  seg.id !== 'stable' &&
                  seg.id !== 'coach'
                ) {
                  return;
                }
                const nextTier: PerformanceTier = seg.id;
                setSelectedPerfTier((prev) =>
                  prev === nextTier ? 'ALL' : nextTier,
                );
              }}
              footerHint={
                selectedPerfTier === 'ALL'
                  ? 'Klik Top Performer, Stabil, atau Perlu Pendampingan untuk menyaring tim.'
                  : `Filter performa aktif: ${perfTierLabelMap[selectedPerfTier]} · Klik lagi untuk reset.`
              }
            />
          </div>

          {/* Right: Live Icon Metrics + Gold Payroll Readiness Card */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-6">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-[#16203A]/80 p-4 backdrop-blur-md">
                <div className="flex items-center justify-between gap-2">
                  <SemanticIconTile icon={UserCheck} tone="mint" size="sm" interactive={false} />
                  <span className="text-[10px] font-medium uppercase tracking-wider text-[#8DA0C1]">
                    Hadir
                  </span>
                </div>
                <p className="mt-3 font-display text-2xl font-medium tabular-nums text-[#A8F0D6]">
                  <AnimatedCounter value={attendancePct} suffix="%" />
                </p>
                <p className="mt-0.5 text-[11px] tabular-nums text-[#9DB0CE]">
                  {presentToday}/{state.staff.length} staf
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#16203A]/80 p-4 backdrop-blur-md">
                <div className="flex items-center justify-between gap-2">
                  <SemanticIconTile icon={TrendingUp} tone="cyan" size="sm" interactive={false} />
                  <span className="text-[10px] font-medium uppercase tracking-wider text-[#8DA0C1]">
                    KPI Tim
                  </span>
                </div>
                <p className="mt-3 font-display text-2xl font-medium tabular-nums text-[#8FEAFF]">
                  <AnimatedCounter value={avgScore} suffix="/100" />
                </p>
                <div className="mt-1.5">
                  <VelocityStatusBar
                    value={avgScore}
                    tone={getScoreTone(avgScore)}
                    ariaLabel={`Skor produktivitas rata-rata ${avgScore} dari 100`}
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#16203A]/80 p-4 backdrop-blur-md">
                <div className="flex items-center justify-between gap-2">
                  <SemanticIconTile icon={Clock} tone="gold" size="sm" interactive={false} />
                  <span className="text-[10px] font-medium uppercase tracking-wider text-[#8DA0C1]">
                    Lembur
                  </span>
                </div>
                <p className="mt-3 font-display text-2xl font-medium tabular-nums text-[#F2C16B]">
                  <AnimatedCounter value={totalOvertime} suffix=" jam" />
                </p>
                <p className="mt-0.5 text-[11px] text-[#9DB0CE]">
                  Periode berjalan
                </p>
              </div>
            </div>

            {/* Gold-accented Payroll Readiness Card with Calculator/Shield Icon Tile */}
            <div className="flex flex-1 flex-col justify-between gap-4 rounded-2xl border border-[#F2C16B]/28 bg-gradient-to-br from-[#F2C16B]/[0.1] via-[#16203A]/85 to-[#16203A]/75 p-5 backdrop-blur-md">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <SemanticIconTile
                      icon={
                        state.payrollRun.status === 'POSTED'
                          ? ShieldCheck
                          : Calculator
                      }
                      tone={
                        state.payrollRun.status === 'POSTED' ? 'mint' : 'gold'
                      }
                      size="md"
                      interactive={false}
                    />
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#F2C16B]">
                        Payroll {state.payrollRun.periodLabel}
                      </p>
                      <p className="text-[11px] tabular-nums text-[#A9B7D0]">
                        H-{state.payrollRun.daysUntilPayday} menuju gajian ·{' '}
                        {state.payrollRun.staffCount} staf
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      state.payrollRun.status === 'POSTED'
                        ? 'border-[#A8F0D6]/35 bg-[#A8F0D6]/12 text-[#A8F0D6]'
                        : 'border-[#F2C16B]/35 bg-[#F2C16B]/12 text-[#F2C16B]'
                    }`}
                  >
                    {state.payrollRun.status}
                  </span>
                </div>

                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-display text-2xl font-medium tabular-nums text-[#F4F7FC] sm:text-3xl">
                    <AnimatedCounter
                      value={state.payrollRun.totalNetPay}
                      format="idr"
                    />
                  </p>
                  <p className="text-xs tabular-nums text-[#A5B4CF]">
                    Lembur{' '}
                    <span className="font-medium text-[#F2C16B]">
                      {formatIdr(state.payrollRun.totalOvertimePay)}
                    </span>
                  </p>
                </div>

                <VelocityStatusBar
                  value={state.payrollRun.attendanceCompletenessPct}
                  tone={
                    state.payrollRun.status === 'POSTED' ? 'mint' : 'gold'
                  }
                  label="Verifikasi Absensi Payroll"
                  valueLabel={`${state.payrollRun.attendanceCompletenessPct}%`}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {state.payrollRun.status !== 'POSTED' &&
                  state.staff.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        updatePayrollStatus('POSTED', {
                          totalNetPay: state.payrollRun.totalNetPay,
                          totalOvertimePay: state.payrollRun.totalOvertimePay,
                        })
                      }
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#F2C16B]/35 bg-[#10182D]/75 px-3.5 py-2 text-xs font-semibold text-[#F2C16B] transition-colors hover:border-[#A8F0D6] hover:text-[#A8F0D6]"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Kunci &amp; Posting Kas</span>
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => openMission('ops.payroll_auto_run')}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#A8F0D6] px-4 py-2 text-xs font-semibold text-[#10182D] transition-colors hover:bg-[#8FEAFF]"
                >
                  <Calculator className="h-3.5 w-3.5" />
                  <span>
                    {state.payrollRun.status === 'POSTED'
                      ? 'Ringkasan Payroll'
                      : 'Siapkan Payroll'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================ */}
        {/* LEVEL 2: BORDERLESS STAFF ROWS + PHOTO THUMBNAIL + GPS DISTANCE */}
        {/* ================================================================ */}
        <section className="mt-10 space-y-5">
          {/* Department & Performance Filter Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              {departments.map((dept) => {
                const active = selectedDepartment === dept;
                return (
                  <button
                    key={dept}
                    type="button"
                    onClick={() => setSelectedDepartment(dept)}
                    className={`transition-colors ${
                      active
                        ? 'font-medium text-[#A8F0D6] underline underline-offset-4'
                        : 'text-[#6F82A6] hover:text-[#D6E1F5]'
                    }`}
                  >
                    {dept === 'ALL'
                      ? `Semua Divisi (${state.staff.length})`
                      : dept}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              {filterNeedsReviewOnly && (
                <button
                  type="button"
                  onClick={() => setFilterNeedsReviewOnly(false)}
                  className="text-[#FF7A8A] transition-colors hover:text-[#ffb0ba]"
                >
                  Filter: Perlu Tinjauan Foto · Reset ×
                </button>
              )}
              {selectedPerfTier !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setSelectedPerfTier('ALL')}
                  className="text-[#8FEAFF] transition-colors hover:text-[#A8F0D6]"
                >
                  Filter: {perfTierLabelMap[selectedPerfTier]} · Reset ×
                </button>
              )}
              <span className="tabular-nums text-[#6F82A6]">
                Menampilkan {filteredStaff.length} anggota tim
              </span>
            </div>
          </div>

          <div className="grid grid-cols-12 border-b border-[#A8F0D6]/14 pb-3 text-[11px] font-medium uppercase tracking-[0.12em] text-[#6F82A6]">
            <div className="col-span-6 sm:col-span-4">
              Bukti Foto &amp; Anggota
            </div>
            <div className="hidden sm:col-span-2 sm:block">Divisi</div>
            <div className="col-span-3 sm:col-span-3">
              Geofence &amp; Status
            </div>
            <div className="col-span-3 text-right sm:col-span-3">
              Produktivitas &amp; Lembur
            </div>
          </div>

          <div className="space-y-3">
            {filteredStaff.length === 0 && (
              <div className="rounded-2xl border border-white/10 bg-[#16203A]/55 py-10 text-center">
                <p className="text-sm font-medium text-[#D6E1F5]">
                  {state.staff.length > 0
                    ? 'Tidak ada anggota staf pada kombinasi filter ini.'
                    : 'Belum ada anggota staf tersimpan di workspace ini.'}
                </p>
                <p className="mt-1 text-xs text-[#8DA0C1]">
                  {state.staff.length > 0
                    ? 'Reset filter untuk menampilkan seluruh tim.'
                    : 'Tambahkan staf pertama untuk pelacakan absensi & payroll.'}
                </p>
                {state.staff.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => setShowAddStaffForm(true)}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#A8F0D6] px-4 py-2 text-xs font-semibold text-[#10182D] hover:bg-[#8FEAFF]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Tambah Staf Pertama</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDepartment('ALL');
                      setSelectedPerfTier('ALL');
                      setFilterNeedsReviewOnly(false);
                    }}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-[#A8F0D6]/25 px-4 py-2 text-xs font-medium text-[#A8F0D6] hover:bg-[#16203A]"
                  >
                    Tampilkan Semua Staf
                  </button>
                )}
              </div>
            )}

            {filteredStaff.map((member) => {
              const expanded = expandedStaffId === member.id;
              const highOvertime = member.overtimeHours >= 9;
              const proof = proofsByStaffId[member.id];
              const isOutOfZone = proof?.geofenceStatus === 'OUT_OF_ZONE';
              const isRemote = proof?.geofenceStatus === 'REMOTE_ASSIGNMENT';
              const isFlaggedInvalid =
                proof?.verificationStatus === 'FLAGGED_INVALID';
              const isApprovedException =
                proof?.verificationStatus === 'APPROVED_EXCEPTION';

              const distanceLabel = proof
                ? formatDistancePill(
                    proof.clockInDistanceMeters,
                    proof.geofenceStatus,
                  )
                : member.attendanceToday;

              const distanceColorClass = isFlaggedInvalid
                ? 'border-[#FF7A8A]/40 bg-[#FF7A8A]/12 text-[#FF7A8A]'
                : isApprovedException
                  ? 'border-[#A8F0D6]/35 bg-[#A8F0D6]/10 text-[#A8F0D6]'
                  : isOutOfZone
                    ? 'border-[#FF7A8A]/35 bg-[#FF7A8A]/10 text-[#FF7A8A]'
                    : isRemote
                      ? 'border-[#F2C16B]/35 bg-[#F2C16B]/10 text-[#F2C16B]'
                      : 'border-[#A8F0D6]/25 bg-[#A8F0D6]/8 text-[#A8F0D6]';

              return (
                <div
                  key={member.id}
                  className="overflow-hidden rounded-2xl border border-white/10 bg-[#16203A]/75 backdrop-blur-md transition-colors hover:border-white/20"
                >
                  <div className="grid w-full grid-cols-12 items-center gap-3 px-4 py-3.5">
                    {/* Col 1: 44x44 Photo Thumbnail + Name + Role */}
                    <div className="col-span-7 flex min-w-0 items-center gap-3 sm:col-span-4">
                      <StaffProofThumbnail
                        photoUrl={proof?.clockInPhotoUrl ?? null}
                        name={member.name}
                        memberId={member.id}
                        verificationStatus={
                          proof?.verificationStatus ?? 'AUTO_VERIFIED'
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          if (proof) setActiveProof(proof);
                        }}
                      />

                      <button
                        type="button"
                        onClick={() => {
                          if (proof) setActiveProof(proof);
                        }}
                        className="min-w-0 text-left"
                      >
                        <p className="truncate text-sm font-semibold text-[#F4F7FC] transition-colors hover:text-[#A8F0D6]">
                          {member.name}
                        </p>
                        <p className="truncate text-xs text-[#8DA0C1]">
                          {member.role}
                          <span className="sm:hidden"> · {member.department}</span>
                        </p>
                      </button>
                    </div>

                    {/* Col 2: Department Badge */}
                    <div className="hidden sm:col-span-2 sm:block">
                      <span className="inline-flex rounded-lg border border-white/10 bg-[#10182D]/70 px-2.5 py-1 text-[11px] font-medium text-[#A9B7D0]">
                        {member.department}
                      </span>
                    </div>

                    {/* Col 3: GPS Distance Pill (opens AttendanceProofDrawer) */}
                    <div className="col-span-5 flex justify-end sm:col-span-3 sm:justify-start">
                      <button
                        type="button"
                        data-proof-trigger="true"
                        onClick={() => {
                          if (proof) setActiveProof(proof);
                        }}
                        className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium tabular-nums transition-opacity hover:opacity-90 ${distanceColorClass}`}
                      >
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">
                          {isFlaggedInvalid
                            ? 'Ditolak (Alpha)'
                            : isApprovedException
                              ? `${distanceLabel} · OK`
                              : distanceLabel}
                        </span>
                      </button>
                    </div>

                    {/* Col 4: KPI Velocity Bar + Quick Icon Triggers */}
                    <div className="col-span-12 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-2.5 sm:col-span-3 sm:justify-end sm:border-t-0 sm:pt-0">
                      <div className="flex flex-1 items-center gap-2.5 sm:flex-initial">
                        <div className="w-20">
                          <VelocityStatusBar
                            value={member.productivityScore}
                            tone={getScoreTone(member.productivityScore)}
                            ariaLabel={`Produktivitas ${member.name} ${member.productivityScore} dari 100`}
                          />
                        </div>
                        <div className="shrink-0 text-xs tabular-nums">
                          <span className="font-semibold text-[#F4F7FC]">
                            {member.productivityScore}
                          </span>
                          <span className="mx-1 text-[#6F82A6]">·</span>
                          <span
                            className={
                              highOvertime
                                ? 'font-medium text-[#F2C16B]'
                                : 'text-[#8DA0C1]'
                            }
                          >
                            {member.overtimeHours}j
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {proof && (
                          <button
                            type="button"
                            onClick={() => setActiveProof(proof)}
                            aria-label={`Tinjau foto & GPS ${member.name}`}
                            title="Tinjau Bukti Foto"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#10182D]/70 text-[#8FEAFF] transition-colors hover:border-[#8FEAFF]/45 hover:bg-[#8FEAFF]/12"
                          >
                            <Camera className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          data-staff-accordion="true"
                          aria-expanded={expanded}
                          aria-label={`Buka rincian 7 hari ${member.name}`}
                          title="Log 7 Hari"
                          onClick={() =>
                            setExpandedStaffId(expanded ? null : member.id)
                          }
                          className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                            expanded
                              ? 'border-[#8FEAFF]/45 bg-[#8FEAFF]/12 text-[#8FEAFF]'
                              : 'border-white/10 bg-[#10182D]/70 text-[#9DB0CE] hover:border-white/25 hover:text-white'
                          }`}
                        >
                          {expanded ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  <AnimatePresence initial={false}>
                    {expanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.18 }}
                        className="overflow-hidden bg-[#16203A]/45"
                      >
                        <div className="grid gap-6 border-t border-[#A8F0D6]/8 px-5 py-5 sm:px-6 md:grid-cols-12">
                          {/* 7-day attendance rhythm */}
                          <div className="md:col-span-5">
                            <p className="text-[11px] font-medium uppercase tracking-wider text-[#6F82A6]">
                              Kehadiran 7 Hari Terakhir
                            </p>
                            <div className="mt-3 grid grid-cols-7 gap-2 text-center text-xs tabular-nums">
                              {member.attendance7d.map((d) => (
                                <div
                                  key={d.day}
                                  className="rounded-lg border border-[#A8F0D6]/10 bg-[#10182D]/70 py-2"
                                >
                                  <p className="text-[10px] text-[#6F82A6]">
                                    {d.day}
                                  </p>
                                  <p
                                    className={`mt-1 text-[11px] font-medium ${
                                      d.status === 'Hadir'
                                        ? 'text-[#A8F0D6]'
                                        : d.status === 'Terlambat'
                                          ? 'text-[#F2C16B]'
                                          : 'text-[#6F82A6]'
                                    }`}
                                  >
                                    {d.hours > 0 ? `${d.hours}j` : 'Off'}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* KPI & 1-on-1 notes */}
                          <div className="space-y-3 text-xs md:col-span-4">
                            <div>
                              <p className="uppercase tracking-wider text-[#6F82A6]">
                                Ringkasan KPI
                              </p>
                              <p className="mt-1 leading-relaxed text-[#D6E1F5]">
                                {member.kpiNote}
                              </p>
                            </div>
                            <div>
                              <p className="uppercase tracking-wider text-[#6F82A6]">
                                Catatan 1-on-1
                              </p>
                              <p className="mt-1 leading-relaxed text-[#A5B4CF]">
                                {member.oneOnOneNote}
                              </p>
                            </div>
                          </div>

                          {/* Direct contextual actions */}
                          <div className="flex flex-col justify-between gap-3 md:col-span-3">
                            <div className="text-xs tabular-nums">
                              <p className="text-[#6F82A6]">Gaji Pokok</p>
                              <p className="mt-0.5 font-medium text-[#F4F7FC]">
                                {formatIdr(member.baseSalary)}
                              </p>
                            </div>

                            <div className="flex flex-col gap-2">
                              {proof && (
                                <button
                                  type="button"
                                  onClick={() => setActiveProof(proof)}
                                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#8FEAFF]/30 px-3 py-2 text-xs font-medium text-[#8FEAFF] transition-colors hover:border-[#A8F0D6] hover:text-[#A8F0D6]"
                                >
                                  <Camera className="h-3.5 w-3.5" />
                                  <span>Tinjau Foto &amp; GPS</span>
                                </button>
                              )}

                              {member.attendanceToday !== 'Hadir' &&
                              !correctedIds[member.id] ? (
                                <button
                                  type="button"
                                  onClick={() => handleShiftFix(member.id)}
                                  className="rounded-lg bg-[#A8F0D6] px-3 py-2 text-xs font-semibold text-[#10182D] transition-colors hover:bg-[#8FEAFF]"
                                >
                                  Setujui Koreksi Shift
                                </button>
                              ) : correctedIds[member.id] ? (
                                <span className="inline-flex items-center gap-1.5 text-xs text-[#A8F0D6]">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>Koreksi shift diterapkan</span>
                                </span>
                              ) : null}

                              <button
                                type="button"
                                onClick={() =>
                                  openMission(
                                    'ops.productivity_pulse_audit',
                                    member.id,
                                  )
                                }
                                className="rounded-lg border border-[#A8F0D6]/20 px-3 py-2 text-xs text-[#D6E1F5] transition-colors hover:border-[#8FEAFF]/50 hover:text-[#F4F7FC]"
                              >
                                Audit Beban Shift Staf Ini →
                              </button>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* ================================================================ */}
      {/* LEVEL 3: CONTEXTUAL SLIDE DRAWER — PHOTO & GPS PROOF            */}
      {/* ================================================================ */}
      <AttendanceProofDrawer
        proof={activeProof}
        onClose={() => setActiveProof(null)}
        onReviewDecision={handleReviewDecision}
      />
    </div>
  );
};
