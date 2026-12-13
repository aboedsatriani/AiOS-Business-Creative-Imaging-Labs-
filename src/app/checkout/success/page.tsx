'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AmbientAuroraBackdrop } from '../../../components/visuals/AmbientAuroraBackdrop';

interface CheckoutStatusPayload {
  txId: string;
  status: string;
  planCode: string;
  planName: string;
  currency: 'IDR' | 'USD';
  amount: number;
  gateway: string;
  effectiveTier: 'FREE' | 'PRO';
  proExpiresAt: string | null;
}

export default function CheckoutSuccessPage({
  onNavigate,
}: {
  onNavigate?: (path: string) => void;
}) {
  const [txId, setTxId] = useState<string>('');
  const [sandboxMode, setSandboxMode] = useState<boolean>(false);
  const [statusData, setStatusData] = useState<CheckoutStatusPayload | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pollCount, setPollCount] = useState(0);

  const navigateTo = (path: string) => {
    if (onNavigate) {
      onNavigate(path);
    } else if (typeof window !== 'undefined') {
      window.history.pushState(null, '', path);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    setTxId(params.get('txId') ?? '');
    setSandboxMode(params.get('sandbox') === '1');
  }, []);

  const fetchStatus = useCallback(async (id: string) => {
    if (!id) {
      setIsLoading(false);
      return;
    }
    try {
      const res = await fetch(
        `/api/billing/checkout/status?txId=${encodeURIComponent(id)}`,
        {
          cache: 'no-store',
          credentials: 'same-origin',
        },
      );
      const data = (await res.json()) as CheckoutStatusPayload & {
        error?: string;
      };
      if (!res.ok) {
        setErrorMessage(data.error ?? 'Gagal memeriksa status transaksi.');
      } else {
        setErrorMessage(null);
        setStatusData(data);
      }
    } catch {
      setErrorMessage('Koneksi sementara terganggu. Mencoba memeriksa ulang...');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!txId) return;
    void fetchStatus(txId);
  }, [txId, fetchStatus]);

  // Poll server every 2.5s while status is PENDING (stops automatically once PAID or after 24 polls)
  useEffect(() => {
    if (!txId || !statusData || statusData.status === 'PAID' || pollCount >= 24) {
      return;
    }
    const timer = window.setTimeout(() => {
      setPollCount((c) => c + 1);
      void fetchStatus(txId);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [txId, statusData, pollCount, fetchStatus]);

  const isActivated =
    statusData?.status === 'PAID' || statusData?.effectiveTier === 'PRO';

  const formattedAmount = statusData
    ? statusData.currency === 'IDR'
      ? `Rp${Math.round(statusData.amount).toLocaleString('id-ID')}`
      : `$${statusData.amount.toFixed(2)} USD`
    : '-';

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-x-clip bg-[#10182D] px-5 py-16 text-[#F4F7FC] antialiased">
      <AmbientAuroraBackdrop variant="pulse" />

      <div className="relative z-10 w-full max-w-xl rounded-2xl border border-white/12 bg-[#16203A]/90 p-8 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          {isLoading ? (
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#8FEAFF]/15 text-[#8FEAFF]">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : isActivated ? (
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#A8F0D6]/15 text-[#A8F0D6]">
              <CheckCircle2 className="h-6 w-6" />
            </div>
          ) : (
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F2C16B]/15 text-[#F2C16B]">
              <Clock className="h-5 w-5" />
            </div>
          )}

          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#8FEAFF]">
              {isActivated
                ? 'Langganan PRO Aktif'
                : 'Sinkronisasi Konfirmasi Pembayaran'}
            </p>
            <h1 className="font-display text-2xl font-normal text-white sm:text-3xl">
              {isLoading
                ? 'Memeriksa status transaksi...'
                : isActivated
                  ? 'Ruang kerja PRO Anda telah terbuka penuh.'
                  : 'Menunggu konfirmasi webhook pembayaran.'}
            </h1>
          </div>
        </div>

        {errorMessage && (
          <p className="rounded-xl border border-[#FF7A8A]/40 bg-[#FF7A8A]/10 px-4 py-3 text-xs text-[#FF7A8A]">
            {errorMessage}
          </p>
        )}

        {statusData && (
          <div className="space-y-3 rounded-xl border border-white/10 bg-[#10182D]/70 p-5 text-xs tabular-nums">
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">ID Transaksi</span>
              <span className="font-mono text-white">{statusData.txId}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">Paket Ruang Kerja</span>
              <span className="font-medium text-[#A8F0D6]">
                {statusData.planName} ({statusData.planCode})
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">Nominal &amp; Gateway</span>
              <span className="text-white">
                {formattedAmount} · {statusData.gateway.toUpperCase()}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">Status Transaksi</span>
              <span
                className={
                  isActivated
                    ? 'font-semibold text-[#A8F0D6]'
                    : 'font-semibold text-[#F2C16B]'
                }
              >
                {statusData.status}
              </span>
            </div>
            {statusData.proExpiresAt && (
              <div className="flex justify-between gap-4">
                <span className="text-slate-400">Masa Aktif PRO Hingga</span>
                <span className="text-[#8FEAFF]">
                  {new Date(statusData.proExpiresAt).toLocaleDateString(
                    'id-ID',
                    {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    },
                  )}
                </span>
              </div>
            )}
          </div>
        )}

        {!isActivated && !isLoading && (
          <div className="space-y-2 text-xs leading-relaxed text-[#A5B4CF]">
            <p>
              Halaman ini otomatis memeriksa konfirmasi pembayaran setiap
              beberapa detik. Jika Anda membayar lewat Virtual Account atau
              QRIS, instruksi juga telah dikirim ke email Anda.
            </p>
            {sandboxMode && (
              <p className="text-[#F2C16B]">
                Mode preview/sandbox aktif: aktivasi otomatis akan terkonfirmasi
                segera setelah webhook gateway (`POST /api/webhooks/:gateway`)
                diterima server.
              </p>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {!isActivated && txId ? (
            <button
              type="button"
              onClick={() => void fetchStatus(txId)}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2.5 text-xs text-slate-200 hover:border-[#8FEAFF] hover:text-[#8FEAFF]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Periksa Status Sekarang</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-[#A8F0D6]">
              <ShieldCheck className="h-4 w-4" />
              <span>Terverifikasi server-side</span>
            </span>
          )}

          <button
            type="button"
            onClick={() => navigateTo('/pulse')}
            className="inline-flex items-center gap-2 rounded-full bg-[#A8F0D6] px-6 py-2.5 text-xs font-semibold text-[#10182D] transition-colors hover:bg-[#8FEAFF]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {isActivated
                ? 'Masuk ke Pulse dengan Akses PRO'
                : 'Kembali ke Workspace Pulse'}
            </span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </main>
  );
}
