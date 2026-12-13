'use client';

import React, { useEffect, useState } from 'react';
import { ShieldAlert, ShieldCheck, X } from 'lucide-react';
import type {
  AdminEntitlementAction,
  AdminMonitoringUserRow,
} from '../../types/admin-monitoring.types';

interface AdminEntitlementModalProps {
  targetUser: AdminMonitoringUserRow | null;
  action: AdminEntitlementAction | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: (payload: {
    userId: string;
    action: AdminEntitlementAction;
    proDays?: number;
    reason: string;
  }) => Promise<void>;
}

const ACTION_COPY: Record<
  AdminEntitlementAction,
  { title: string; subtitle: string; cta: string; toneClass: string }
> = {
  GRANT_PRO: {
    title: 'Aktifkan / Perpanjang Akses PRO',
    subtitle: 'Menambahkan masa aktif PRO secara manual ke akun pengguna.',
    cta: 'Konfirmasi Grant PRO',
    toneClass: 'bg-[#A8F0D6] text-[#10182D] hover:bg-[#bdf5e1]',
  },
  REVOKE_PRO: {
    title: 'Cabut Akses PRO (Turunkan ke FREE)',
    subtitle:
      'Masa aktif PRO akan dihentikan seketika pada verifikasi server berikutnya.',
    cta: 'Cabut Akses PRO',
    toneClass: 'bg-[#F2C16B] text-[#10182D] hover:bg-[#f7cf86]',
  },
  SUSPEND: {
    title: 'Tangguhkan Akun Pengguna',
    subtitle:
      'Pengguna akan diblokir (HTTP 403) pada seluruh endpoint API hingga dipulihkan.',
    cta: 'Tangguhkan Akun',
    toneClass: 'bg-[#FF7A8A] text-[#10182D] hover:bg-[#ff94a1]',
  },
  UNSUSPEND: {
    title: 'Pulihkan Akun Pengguna',
    subtitle:
      'Mengaktifkan kembali akses login dan eksekusi ruang kerja pengguna.',
    cta: 'Pulihkan Akun',
    toneClass: 'bg-[#8FEAFF] text-[#10182D] hover:bg-[#aef0ff]',
  },
};

const QUICK_DAYS = [7, 30, 90, 365];

export function AdminEntitlementModal({
  targetUser,
  action,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: AdminEntitlementModalProps) {
  const [proDays, setProDays] = useState<number>(30);
  const [reason, setReason] = useState<string>('');

  useEffect(() => {
    setProDays(30);
    setReason('');
  }, [targetUser?.id, action]);

  useEffect(() => {
    if (!targetUser || !action) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [targetUser, action, isSubmitting, onClose]);

  if (!targetUser || !action) return null;

  const meta = ACTION_COPY[action];
  const canSubmit = reason.trim().length >= 5 && !isSubmitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    await onConfirm({
      userId: targetUser.id,
      action,
      proDays: action === 'GRANT_PRO' ? proDays : undefined,
      reason: reason.trim(),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={meta.title}
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
    >
      <div
        onClick={() => !isSubmitting && onClose()}
        className="fixed inset-0 bg-[#080D1A]/75 backdrop-blur-sm"
      />

      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-lg rounded-2xl border border-white/15 bg-[#16203A] p-7 shadow-2xl space-y-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-[#8FEAFF]">
              {action === 'SUSPEND' || action === 'REVOKE_PRO' ? (
                <ShieldAlert className="h-3.5 w-3.5 text-[#FF7A8A]" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5 text-[#A8F0D6]" />
              )}
              Admin Entitlement Override
            </span>
            <h2 className="font-serif text-2xl font-normal text-white">
              {meta.title}
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              {meta.subtitle}
            </p>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Tutup dialog"
            className="rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Ringkasan Target User */}
        <div className="rounded-xl border border-white/10 bg-[#10182D]/70 px-4 py-3 text-xs space-y-1">
          <p className="font-medium text-white">
            {targetUser.full_name || 'Tanpa Nama'}{' '}
            <span className="text-slate-400 font-normal">
              ({targetUser.email})
            </span>
          </p>
          <p className="text-slate-400 uppercase tracking-[0.12em]">
            OAuth: {targetUser.oauth_provider} · Tier Efektif:{' '}
            {targetUser.effectiveTier}
          </p>
        </div>

        {/* Durasi Hari Khusus GRANT_PRO */}
        {action === 'GRANT_PRO' && (
          <div className="space-y-3">
            <label className="block text-xs uppercase tracking-[0.14em] text-slate-400">
              Tambahan Durasi Aktif (Hari)
            </label>
            <div className="flex flex-wrap gap-2">
              {QUICK_DAYS.map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setProDays(days)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs tabular-nums transition-colors ${
                    proDays === days
                      ? 'border-[#A8F0D6]/70 bg-[#A8F0D6]/15 text-[#A8F0D6]'
                      : 'border-white/15 text-slate-300 hover:border-white/30'
                  }`}
                >
                  +{days} hari
                </button>
              ))}
            </div>
            <input
              type="number"
              min={1}
              max={3650}
              value={proDays}
              onChange={(e) => setProDays(Math.max(1, Number(e.target.value)))}
              className="w-full border-b border-white/15 bg-transparent py-2 text-sm text-white tabular-nums focus:border-[#8FEAFF] focus:outline-none"
            />
          </div>
        )}

        {/* Alasan Wajib (Audit Log) */}
        <div className="space-y-2">
          <label
            htmlFor="admin-audit-reason"
            className="block text-xs uppercase tracking-[0.14em] text-slate-400"
          >
            Alasan Perubahan (Wajib — Tercatat di Audit Log)
          </label>
          <textarea
            id="admin-audit-reason"
            rows={3}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Contoh: Kompensasi tiket #402 / Verifikasi transfer manual QRIS / Pelanggaran abuse"
            className="w-full rounded-xl border border-white/15 bg-[#10182D]/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#8FEAFF] focus:outline-none"
          />
          <p className="text-[11px] text-slate-500">Minimal 5 karakter.</p>
        </div>

        {errorMessage && (
          <p className="rounded-lg border border-[#FF7A8A]/40 bg-[#FF7A8A]/10 px-3.5 py-2 text-xs text-[#FF7A8A]">
            {errorMessage}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="rounded-full px-4 py-2 text-xs text-slate-400 hover:text-white transition-colors"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className={`rounded-full px-5 py-2.5 text-xs font-semibold transition-colors disabled:opacity-40 ${meta.toneClass}`}
          >
            {isSubmitting ? 'Menyimpan...' : meta.cta}
          </button>
        </div>
      </form>
    </div>
  );
}
