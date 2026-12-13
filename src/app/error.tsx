'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, ArrowLeft, RefreshCw } from 'lucide-react';

interface AppErrorProps {
  error: Error & { digest?: string };
  reset?: () => void;
}

export default function AppError({ error, reset }: AppErrorProps) {
  useEffect(() => {
    // Log minimal digest only; never render raw stack traces in UI
    if (error?.digest) {
      console.error('[WorkspaceErrorBoundary]', error.digest);
    }
  }, [error]);

  const handleBackToPulse = () => {
    if (typeof window !== 'undefined') {
      window.location.assign('/pulse');
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#10182D] px-6 py-16 text-[#F4F7FC] antialiased">
      <div className="w-full max-w-lg rounded-2xl border border-white/12 bg-[#16203A]/90 p-8 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FF7A8A]/15 text-[#FF7A8A]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#FF7A8A]">
              Gangguan Sesi Workspace
            </p>
            <h1 className="font-display text-2xl font-normal text-white">
              Tampilan mengalami kendala sementara.
            </h1>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-[#A5B4CF]">
          Data bisnis, transaksi, dan aset Anda tetap aman di server. Coba muat
          ulang komponen ini atau kembali ke ringkasan Pulse untuk melanjutkan
          pekerjaan.
        </p>

        {error?.digest && (
          <p className="rounded-lg border border-white/10 bg-[#10182D]/70 px-3 py-2 font-mono text-[11px] text-slate-400">
            Kode Referensi: {error.digest}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          {reset && (
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-2 rounded-full bg-[#A8F0D6] px-5 py-2.5 text-xs font-semibold text-[#10182D] transition-colors hover:bg-[#8FEAFF]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Coba Muat Ulang</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleBackToPulse}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-xs text-slate-200 transition-colors hover:border-[#8FEAFF] hover:text-[#8FEAFF]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Pulse</span>
          </button>
        </div>
      </div>
    </main>
  );
}
