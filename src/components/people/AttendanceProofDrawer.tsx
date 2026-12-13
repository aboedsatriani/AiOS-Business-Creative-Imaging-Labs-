'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  MapPin,
  ShieldAlert,
  Smartphone,
  X,
} from 'lucide-react';

export interface AttendanceProofDetail {
  logId: string;
  employeeId?: string;
  employeeName: string;
  roleTitle: string;
  workDate: string;
  branchName: string;
  clockInTime: string;
  clockInPhotoUrl: string | null;
  clockInLat: number | null;
  clockInLng: number | null;
  clockInDistanceMeters: number | null;
  clockInAccuracyMeters: number | null;
  clockOutTime: string | null;
  clockOutPhotoUrl: string | null;
  geofenceStatus: 'IN_ZONE' | 'OUT_OF_ZONE' | 'REMOTE_ASSIGNMENT' | 'NO_GPS';
  verificationStatus:
    | 'AUTO_VERIFIED'
    | 'NEEDS_REVIEW'
    | 'APPROVED_EXCEPTION'
    | 'FLAGGED_INVALID';
  deviceFingerprint: string | null;
  reviewNote?: string | null;
}

interface AttendanceProofDrawerProps {
  proof: AttendanceProofDetail | null;
  onClose: () => void;
  onReviewDecision: (
    logId: string,
    decision: 'APPROVED_EXCEPTION' | 'FLAGGED_INVALID',
    note: string,
  ) => Promise<void>;
}

const EASE_CALM = [0.22, 1, 0.36, 1] as const;

function getSafePhotoUrl(rawUrl: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return null;
}

function ProofPhotoFrame({
  src,
  alt,
  emptyLabel,
}: {
  src: string | null;
  alt: string;
  emptyLabel: string;
}) {
  const [failed, setFailed] = useState(false);
  const safeUrl = getSafePhotoUrl(src);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <div className="aspect-[3/4] overflow-hidden rounded-xl border border-white/10 bg-[#10182D]">
      {safeUrl && !failed ? (
        <img
          src={safeUrl}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-2 px-3 text-center text-xs text-slate-500">
          <Camera className="h-5 w-5 text-slate-600" />
          <span>{emptyLabel}</span>
        </div>
      )}
    </div>
  );
}

export function AttendanceProofDrawer({
  proof,
  onClose,
  onReviewDecision,
}: AttendanceProofDrawerProps) {
  const prefersReducedMotion = useReducedMotion();
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!proof) return;
    setNote(proof.reviewNote ?? '');
    setErrorMsg(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [proof, onClose]);

  const handleDecision = async (
    decision: 'APPROVED_EXCEPTION' | 'FLAGGED_INVALID',
  ) => {
    if (!proof || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onReviewDecision(proof.logId, decision, note);
      setNote('');
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan keputusan verifikasi.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const hasValidCoords =
    proof != null &&
    typeof proof.clockInLat === 'number' &&
    Number.isFinite(proof.clockInLat) &&
    typeof proof.clockInLng === 'number' &&
    Number.isFinite(proof.clockInLng);

  const mapsUrl = hasValidCoords
    ? `https://www.google.com/maps?q=${encodeURIComponent(`${proof.clockInLat},${proof.clockInLng}`)}`
    : null;

  const isOutOfZone = proof?.geofenceStatus === 'OUT_OF_ZONE';
  const isRemote = proof?.geofenceStatus === 'REMOTE_ASSIGNMENT';

  const statusMeta =
    proof?.verificationStatus === 'APPROVED_EXCEPTION'
      ? { label: 'Disetujui Admin', cls: 'text-[#A8F0D6]' }
      : proof?.verificationStatus === 'FLAGGED_INVALID'
        ? { label: 'Ditolak (Alpha · Sinkron Payroll)', cls: 'text-[#FF7A8A]' }
        : proof?.verificationStatus === 'NEEDS_REVIEW'
          ? { label: 'Menunggu Tinjauan Admin', cls: 'text-[#F2C16B]' }
          : { label: 'Terverifikasi Otomatis', cls: 'text-[#A8F0D6]' };

  return (
    <AnimatePresence>
      {proof && (
        <>
          <motion.div
            key="attendance-proof-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.22 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-[#0A0F1E]/65"
          />

          <motion.aside
            key="attendance-proof-panel"
            role="dialog"
            aria-modal="true"
            aria-label={`Bukti Absensi ${proof.employeeName}`}
            initial={prefersReducedMotion ? { opacity: 0 } : { x: '100%' }}
            animate={prefersReducedMotion ? { opacity: 1 } : { x: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { x: '100%' }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.35,
              ease: EASE_CALM,
            }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[460px] flex-col border-l border-white/10 bg-[#16203A] text-slate-100 shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between border-b border-white/10 px-7 pb-5 pt-8">
              <div className="space-y-1 pr-4">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#8FEAFF]">
                  Verifikasi Visual &amp; Geofence · {proof.workDate}
                </p>
                <h2 className="font-serif text-3xl font-normal text-white">
                  {proof.employeeName}
                </h2>
                <p className="text-xs text-slate-400">
                  {proof.roleTitle} · {proof.branchName}
                </p>
                <p className={`pt-0.5 text-xs font-medium ${statusMeta.cls}`}>
                  {statusMeta.label}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup panel bukti absensi"
                className="rounded-full p-2 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body: Foto Clock-In & Clock-Out + Telemetry Lokasi */}
            <div className="flex-1 space-y-7 overflow-y-auto px-7 py-6">
              {/* Grid Foto Selfie Clock-In vs Clock-Out */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <ProofPhotoFrame
                    src={proof.clockInPhotoUrl}
                    alt={`Clock-in ${proof.employeeName}`}
                    emptyLabel="Belum ada foto masuk"
                  />
                  <p className="text-xs tabular-nums text-slate-300">
                    Masuk:{' '}
                    <strong className="text-white">{proof.clockInTime}</strong>
                  </p>
                </div>

                <div className="space-y-2">
                  <ProofPhotoFrame
                    src={proof.clockOutPhotoUrl}
                    alt={`Clock-out ${proof.employeeName}`}
                    emptyLabel="Belum clock-out"
                  />
                  <p className="text-xs tabular-nums text-slate-300">
                    Pulang:{' '}
                    <strong className="text-white">
                      {proof.clockOutTime ?? 'Aktif Shift'}
                    </strong>
                  </p>
                </div>
              </div>

              {/* Detail Koordinat & Geofence */}
              <div className="space-y-3 border-y border-white/10 py-5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-slate-400">
                    <MapPin className="h-4 w-4 text-[#8FEAFF]" />
                    Jarak dari Titik Outlet
                  </span>
                  <span
                    className={`font-semibold tabular-nums ${
                      isOutOfZone
                        ? 'text-[#FF7A8A]'
                        : isRemote
                          ? 'text-[#F2C16B]'
                          : 'text-[#A8F0D6]'
                    }`}
                  >
                    {proof.clockInDistanceMeters != null
                      ? `${proof.clockInDistanceMeters.toLocaleString('id-ID')} meter (${
                          isOutOfZone
                            ? 'Di Luar Radius'
                            : isRemote
                              ? 'Tugas Luar'
                              : 'Dalam Zona'
                        })`
                      : proof.geofenceStatus === 'REMOTE_ASSIGNMENT'
                        ? 'Tugas Luar'
                        : proof.geofenceStatus}
                  </span>
                </div>

                {hasValidCoords &&
                  proof.clockInLat != null &&
                  proof.clockInLng != null && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="tabular-nums text-slate-400">
                        Koordinat: {proof.clockInLat.toFixed(6)},{' '}
                        {proof.clockInLng.toFixed(6)}
                        {proof.clockInAccuracyMeters != null &&
                          ` (±${Math.round(proof.clockInAccuracyMeters)}m)`}
                      </span>
                      {mapsUrl && (
                        <a
                          href={mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#8FEAFF] hover:underline"
                        >
                          Buka Peta <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  )}

                {proof.deviceFingerprint && (
                  <div className="flex items-start gap-2 pt-1 text-slate-500">
                    <Smartphone className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span className="break-all">{proof.deviceFingerprint}</span>
                  </div>
                )}
              </div>

              {/* Catatan Audit Admin */}
              <div className="space-y-2">
                <label
                  htmlFor="attendance-review-note"
                  className="block text-[11px] uppercase tracking-[0.14em] text-slate-400"
                >
                  Catatan Verifikasi (Opsional)
                </label>
                <input
                  id="attendance-review-note"
                  type="text"
                  maxLength={300}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Dikonfirmasi belanja bahan baku ke pasar induk"
                  className="w-full border-b border-white/15 bg-transparent py-2 text-sm text-white placeholder:text-slate-500 focus:border-[#8FEAFF] focus:outline-none"
                />
              </div>

              {errorMsg && (
                <p
                  role="alert"
                  className="rounded-lg border border-[#FF7A8A]/30 bg-[#FF7A8A]/10 px-3.5 py-2.5 text-xs text-[#FF7A8A]"
                >
                  {errorMsg}
                </p>
              )}
            </div>

            {/* Footer Aksi Admin -> Langsung Sinkron ke Payroll */}
            <div className="flex items-center gap-3 border-t border-white/10 bg-[#10182D]/70 px-7 py-5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDecision('APPROVED_EXCEPTION')}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#A8F0D6] px-4 py-2.5 text-xs font-semibold text-[#10182D] transition-colors hover:bg-[#bdf5e1] disabled:opacity-45"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Setujui Kehadiran</span>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDecision('FLAGGED_INVALID')}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#FF7A8A]/50 px-4 py-2.5 text-xs font-medium text-[#FF7A8A] transition-colors hover:bg-[#FF7A8A]/10 disabled:opacity-45"
              >
                <ShieldAlert className="h-4 w-4" />
                <span>Tolak (Alpha)</span>
              </button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
