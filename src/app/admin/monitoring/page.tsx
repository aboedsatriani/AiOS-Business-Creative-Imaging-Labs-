'use client';

import React, { useEffect, useState } from 'react';
import { KeyRound, Lock, ShieldAlert } from 'lucide-react';
import { AdminMonitoringClient } from '../../../components/admin/AdminMonitoringClient';
import { AppLink } from '../../../components/ui/AppLink';
import type { AdminMonitoringResponse } from '../../../types/admin-monitoring.types';

export const dynamic = 'force-dynamic';

interface AdminAuthStatus {
  mode: 'ENV_SECRET' | 'CLAIMED_LOCAL' | 'UNCLAIMED_SETUP';
  envConfigured: boolean;
  claimed: boolean;
}

export default function AdminMonitoringPage() {
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState<string>(
    'clipopaentertainment@gmail.com',
  );
  const [initialData, setInitialData] =
    useState<AdminMonitoringResponse | null>(null);

  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [isBusy, setIsBusy] = useState(true);
  const [forbiddenMessage, setForbiddenMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        // 1. Coba sesi OAuth Admin yang sudah terverifikasi via HttpOnly cookie
        const sessionCheck = await fetch('/api/admin/monitoring?page=1&limit=25', {
          cache: 'no-store',
          credentials: 'same-origin',
        });
        if (sessionCheck.ok) {
          const payload = (await sessionCheck.json()) as AdminMonitoringResponse;
          if (active) {
            setInitialData(payload);
            setAdminToken('__oauth_session__');
            setForbiddenMessage(null);
            setIsBusy(false);
          }
          return;
        }

        // 2. Fallback: cek mode autentikasi admin server-side
        const res = await fetch('/api/admin/auth/status', {
          cache: 'no-store',
        });
        if (!res.ok) {
          throw new Error('Halaman ini khusus Administrator sistem.');
        }
        const status = (await res.json()) as AdminAuthStatus;
        if (active) setAuthStatus(status);
      } catch (err) {
        if (active) {
          setForbiddenMessage(
            err instanceof Error
              ? err.message
              : 'Halaman ini khusus Administrator sistem.',
          );
        }
      } finally {
        if (active) setIsBusy(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const navigateBackToPulse = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    window.history.pushState(null, '', '/pulse');
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const loadSnapshotWithToken = async (token: string) => {
    const res = await fetch('/api/admin/monitoring?page=1&limit=25', {
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const payload = (await res.json()) as AdminMonitoringResponse & {
      code?: string;
      error?: string;
    };
    if (res.status === 401 || res.status === 403) {
      setForbiddenMessage(
        payload.error ?? 'Halaman ini khusus Administrator sistem.',
      );
      return;
    }
    if (!res.ok) {
      throw new Error(payload.error ?? `HTTP ${res.status}`);
    }
    setForbiddenMessage(null);
    setAdminToken(token);
    setInitialData(payload);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const isClaimFlow = authStatus?.mode === 'UNCLAIMED_SETUP';
    if (isClaimFlow) {
      if (passcode.trim().length < 10) {
        setFormError('Passcode admin minimal 10 karakter.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setFormError('Konfirmasi passcode tidak cocok.');
        return;
      }
    }

    setIsBusy(true);
    try {
      const endpoint = isClaimFlow
        ? '/api/admin/auth/claim'
        : '/api/admin/auth/login';

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });

      const authPayload = (await res.json()) as {
        token?: string;
        adminEmail?: string;
        code?: string;
        error?: string;
      };

      if (res.status === 403) {
        setPasscode('');
        setForbiddenMessage(
          authPayload.error ?? 'Halaman ini khusus Administrator sistem.',
        );
        return;
      }

      if (!res.ok || !authPayload.token) {
        throw new Error(
          authPayload.error ?? 'Gagal memverifikasi sesi Administrator.',
        );
      }

      if (authPayload.adminEmail) {
        setAdminEmail(authPayload.adminEmail);
      }
      setPasscode('');
      setConfirmPasscode('');
      await loadSnapshotWithToken(authPayload.token);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Verifikasi admin gagal.',
      );
    } finally {
      setIsBusy(false);
    }
  };

  // Hanya merender AdminMonitoringClient setelah Server-Side RBAC mengembalikan snapshot terotorisasi
  if (initialData && adminToken) {
    return (
      <AdminMonitoringClient
        initialData={initialData}
        adminEmail={adminEmail}
        adminBearerToken={adminToken}
      />
    );
  }

  // Tampilan 403 Forbidden · Admin RBAC (zero data leak untuk user Guest / Free / PRO)
  if (forbiddenMessage) {
    return (
      <main className="min-h-screen bg-[#10182D] flex items-center justify-center px-6 text-slate-100">
        <div className="max-w-md text-center space-y-5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FF7A8A]/15 text-[#FF7A8A]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#FF7A8A]">
            403 Forbidden · Admin RBAC
          </p>
          <h1 className="font-serif text-3xl text-white">Akses Ditolak</h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            {forbiddenMessage}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <AppLink
              href="/pulse"
              onClick={navigateBackToPulse}
              className="inline-flex rounded-full border border-white/15 px-5 py-2.5 text-xs text-slate-200 hover:border-[#8FEAFF] hover:text-[#8FEAFF] transition-colors"
            >
              Kembali ke Workspace
            </AppLink>
            <button
              type="button"
              onClick={() => {
                setForbiddenMessage(null);
                setFormError(null);
              }}
              className="inline-flex rounded-full px-4 py-2.5 text-xs text-slate-400 hover:text-white transition-colors"
            >
              Coba Masuk sebagai Admin
            </button>
          </div>
        </div>
      </main>
    );
  }

  const isClaimFlow = authStatus?.mode === 'UNCLAIMED_SETUP';

  return (
    <main className="min-h-screen bg-[#10182D] text-slate-100 antialiased flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="rounded-2xl border border-white/15 bg-[#16203A]/95 p-8 shadow-2xl space-y-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#8FEAFF]">
              {isClaimFlow ? (
                <KeyRound className="h-3.5 w-3.5 text-[#A8F0D6]" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-[#F2C16B]" />
              )}
              Server-Side RBAC Guard
            </span>
            <h1 className="font-serif text-3xl font-normal text-white">
              {isClaimFlow
                ? 'Klaim Akses Admin Pertama'
                : 'Verifikasi Administrator'}
            </h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              {isClaimFlow
                ? 'ADMIN_API_SECRET belum diset di environment. Buat passcode admin satu kali (di-hash scrypt di server) untuk membuka panel monitoring.'
                : 'Rute ini terkunci ketat oleh Server-Side RBAC. Masukkan kredensial Administrator untuk memuat data monitoring.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-passcode"
                className="block text-[11px] uppercase tracking-[0.14em] text-slate-400"
              >
                {isClaimFlow
                  ? 'Passcode Admin Baru (Min. 10 Karakter)'
                  : 'Admin Secret / Passcode'}
              </label>
              <input
                id="admin-passcode"
                type="password"
                required
                autoComplete="off"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Masukkan kredensial admin..."
                className="w-full rounded-xl border border-white/15 bg-[#10182D]/80 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#8FEAFF] focus:outline-none"
              />
            </div>

            {isClaimFlow && (
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-passcode-confirm"
                  className="block text-[11px] uppercase tracking-[0.14em] text-slate-400"
                >
                  Konfirmasi Passcode
                </label>
                <input
                  id="admin-passcode-confirm"
                  type="password"
                  required
                  autoComplete="off"
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="Ulangi passcode..."
                  className="w-full rounded-xl border border-white/15 bg-[#10182D]/80 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#8FEAFF] focus:outline-none"
                />
              </div>
            )}

            {formError && (
              <p className="rounded-xl border border-[#FF7A8A]/40 bg-[#FF7A8A]/10 px-3.5 py-2.5 text-xs text-[#FF7A8A]">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={isBusy}
              className="w-full rounded-full bg-[#A8F0D6] px-5 py-2.5 text-xs font-semibold text-[#10182D] hover:bg-[#bdf5e1] transition-colors disabled:opacity-45"
            >
              {isBusy
                ? 'Memverifikasi RBAC...'
                : isClaimFlow
                  ? 'Klaim & Buka Admin Monitoring'
                  : 'Verifikasi & Masuk'}
            </button>
          </form>

          <div className="pt-1 text-center">
            <AppLink
              href="/pulse"
              onClick={navigateBackToPulse}
              className="inline-flex rounded-full border border-white/15 px-5 py-2 text-xs text-slate-300 hover:border-[#8FEAFF] hover:text-[#8FEAFF] transition-colors"
            >
              Kembali ke Workspace
            </AppLink>
          </div>
        </div>
      </div>
    </main>
  );
}
