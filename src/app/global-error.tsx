'use client';

import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset?: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  return (
    <html lang="id">
      <body className="m-0 flex min-h-screen items-center justify-center bg-[#10182D] px-6 py-16 text-[#F4F7FC] antialiased">
        <div className="w-full max-w-lg rounded-2xl border border-white/12 bg-[#16203A] p-8 shadow-2xl space-y-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FF7A8A]/15 text-[#FF7A8A]">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#FF7A8A]">
                Pemulihan Aplikasi
              </p>
              <h1 className="text-2xl font-normal text-white">
                Sistem sedang menstabilkan halaman Anda.
              </h1>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[#A5B4CF]">
            Terjadi gangguan tak terduga saat merender workspace. Klik tombol di
            bawah untuk memuat ulang sesi secara aman.
          </p>

          {error?.digest && (
            <p className="rounded-lg border border-white/10 bg-[#10182D]/80 px-3 py-2 font-mono text-[11px] text-slate-400">
              ID Insiden: {error.digest}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (reset) {
                  reset();
                } else if (typeof window !== 'undefined') {
                  window.location.reload();
                }
              }}
              className="inline-flex items-center gap-2 rounded-full bg-[#A8F0D6] px-6 py-2.5 text-xs font-semibold text-[#10182D] transition-colors hover:bg-[#8FEAFF]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Muat Ulang Workspace</span>
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
