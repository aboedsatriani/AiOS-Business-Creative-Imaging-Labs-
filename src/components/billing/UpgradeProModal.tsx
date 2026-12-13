'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, Loader2, ShieldCheck, Sparkles, X } from 'lucide-react';
import {
  WORKSPACE_PRICING_PLANS,
  formatPlanPrice,
  type BillingCurrency,
  type BillingCycle,
} from '../../data/pricingPlans';

interface UpgradeProModalProps {
  isOpen: boolean;
  reasonMessage?: string | null;
  onClose: () => void;
  onNavigate?: (path: string) => void;
  onRequireAuth?: (redirectIntent: string) => void;
}

export const UpgradeProModal: React.FC<UpgradeProModalProps> = ({
  isOpen,
  reasonMessage,
  onClose,
  onNavigate,
  onRequireAuth,
}) => {
  const [currency, setCurrency] = useState<BillingCurrency>('IDR');
  const [cycle, setCycle] = useState<BillingCycle>('annual');
  const [submittingCode, setSubmittingCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleCheckout = async (planCode: string) => {
    setErrorMessage(null);
    setSubmittingCode(planCode);
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': `modal:${planCode}:${Math.floor(Date.now() / 30_000)}`,
        },
        body: JSON.stringify({
          planCode,
          gateway: currency === 'IDR' ? 'xendit' : 'stripe',
          paymentMethod: currency === 'IDR' ? 'QRIS' : 'CARD',
        }),
      });

      const payload = (await res.json()) as {
        code?: string;
        error?: string;
        checkoutUrl?: string;
        redirectIntent?: string;
      };

      if (res.status === 401 || payload.code === 'UNAUTHENTICATED') {
        const intent = `/pricing?plan=${encodeURIComponent(planCode)}`;
        onClose();
        if (onRequireAuth) {
          onRequireAuth(intent);
        } else if (typeof window !== 'undefined') {
          window.history.pushState(
            null,
            '',
            `/pricing?redirect_intent=${encodeURIComponent(intent)}`,
          );
          window.dispatchEvent(new PopStateEvent('popstate'));
        }
        return;
      }

      if (!res.ok || !payload.checkoutUrl) {
        throw new Error(
          payload.error ?? 'Gagal membuat sesi pembayaran workspace.',
        );
      }

      const targetUrl = payload.checkoutUrl;
      onClose();
      if (targetUrl.startsWith('/') || targetUrl.startsWith(window.location.origin)) {
        const relativePath = targetUrl.startsWith('/')
          ? targetUrl
          : targetUrl.slice(window.location.origin.length);
        if (onNavigate) {
          onNavigate(relativePath);
        } else {
          window.history.pushState(null, '', relativePath);
          window.dispatchEvent(new PopStateEvent('popstate'));
        }
      } else {
        window.location.assign(targetUrl);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Checkout tidak dapat diproses.',
      );
    } finally {
      setSubmittingCode(null);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080D1A]/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="upgrade-pro-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22 }}
            className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#A8F0D6]/20 bg-[#16203A] p-6 text-[#F4F7FC] shadow-2xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-5">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-[#F2C16B]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Buka Kapasitas Ruang Kerja PRO
                </span>
                <h2
                  id="upgrade-pro-modal-title"
                  className="font-display text-2xl font-normal text-white sm:text-3xl"
                >
                  Tingkatkan skala operasional &amp; produksi tim Anda.
                </h2>
                {reasonMessage && (
                  <p className="text-xs text-[#8FEAFF]">{reasonMessage}</p>
                )}
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup jendela upgrade"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Currency & Cycle Controls */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-full border border-white/10 bg-[#10182D] p-1 text-xs">
                {(['monthly', 'annual'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCycle(c)}
                    className={`rounded-full px-3.5 py-1.5 transition-colors ${
                      cycle === c
                        ? 'bg-[#A8F0D6] font-semibold text-[#10182D]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {c === 'monthly' ? 'Bulanan' : 'Tahunan (Hemat 20%)'}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-full border border-white/10 bg-[#10182D] p-1 text-xs">
                {(['IDR', 'USD'] as const).map((curr) => (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => setCurrency(curr)}
                    className={`rounded-full px-3.5 py-1.5 tabular-nums transition-colors ${
                      currency === curr
                        ? 'bg-[#8FEAFF]/20 font-medium text-[#8FEAFF]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {curr === 'IDR' ? 'IDR (QRIS / VA)' : 'USD (Stripe)'}
                  </button>
                ))}
              </div>
            </div>

            {/* Plan Cards */}
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {WORKSPACE_PRICING_PLANS.map((plan) => {
                const planCode = plan.planCodes[currency][cycle];
                const rawPrice =
                  currency === 'IDR'
                    ? cycle === 'monthly'
                      ? plan.priceMonthlyIdr
                      : Math.round(plan.priceAnnualIdr / 12)
                    : cycle === 'monthly'
                      ? plan.priceMonthlyUsd
                      : Math.round(plan.priceAnnualUsd / 12);
                const busy = submittingCode === planCode;

                return (
                  <div
                    key={plan.tierKey}
                    className={`flex flex-col justify-between rounded-xl border p-5 ${
                      plan.recommended
                        ? 'border-[#A8F0D6]/55 bg-[#10182D]/95'
                        : 'border-white/10 bg-[#10182D]/60'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-2xl text-white">
                          {plan.name}
                        </h3>
                        {plan.recommended && (
                          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#A8F0D6]">
                            Rekomendasi
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-[#8FEAFF]">
                        {plan.scaleBadge}
                      </p>

                      <p className="mt-4 font-display text-3xl font-medium tabular-nums text-white">
                        {formatPlanPrice(currency, rawPrice)}
                        <span className="font-sans text-xs font-normal text-slate-400">
                          /bln
                        </span>
                      </p>

                      <ul className="mt-4 space-y-2 text-xs text-slate-300">
                        {plan.capabilities.slice(0, 3).map((cap) => (
                          <li key={cap} className="flex items-start gap-2">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A8F0D6]" />
                            <span>{cap}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      disabled={Boolean(submittingCode)}
                      onClick={() => void handleCheckout(planCode)}
                      className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                        plan.recommended
                          ? 'bg-[#A8F0D6] text-[#10182D] hover:bg-[#8FEAFF]'
                          : 'border border-white/15 bg-white/[0.04] text-white hover:border-[#8FEAFF]/50'
                      }`}
                    >
                      {busy ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Menyiapkan Checkout...</span>
                        </>
                      ) : (
                        <>
                          <span>Aktifkan {plan.name}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {errorMessage && (
              <p className="mt-4 rounded-xl border border-[#FF7A8A]/40 bg-[#FF7A8A]/10 px-4 py-2.5 text-xs text-[#FF7A8A]">
                {errorMessage}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#A8F0D6]" />
                Aktivasi otomatis via webhook terenkripsi · Tanpa biaya tersembunyi
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onNavigate) {
                    onNavigate('/pricing');
                  } else if (typeof window !== 'undefined') {
                    window.history.pushState(null, '', '/pricing');
                    window.dispatchEvent(new PopStateEvent('popstate'));
                  }
                }}
                className="text-[#8FEAFF] hover:text-[#A8F0D6]"
              >
                Lihat perbandingan paket lengkap →
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
