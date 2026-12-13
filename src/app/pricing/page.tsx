'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  Loader2,
  QrCode,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AmbientAuroraBackdrop } from '../../components/visuals/AmbientAuroraBackdrop';
import {
  WORKSPACE_PRICING_PLANS,
  formatPlanPrice,
  type BillingCurrency,
  type BillingCycle,
  type CheckoutGateway,
  type CheckoutPaymentMethod,
} from '../../data/pricingPlans';

interface PricingPageProps {
  onNavigate?: (path: string) => void;
  onRequireAuth?: (redirectIntent: string) => void;
}

export default function PricingPage({
  onNavigate,
  onRequireAuth,
}: PricingPageProps) {
  const [currency, setCurrency] = useState<BillingCurrency>('IDR');
  const [cycle, setCycle] = useState<BillingCycle>('annual');
  const [idrGateway, setIdrGateway] = useState<'xendit' | 'midtrans'>('xendit');
  const [idrMethod, setIdrMethod] = useState<'QRIS' | 'VA' | 'EWALLET'>('QRIS');
  const [submittingCode, setSubmittingCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const navigateTo = (path: string) => {
    if (onNavigate) {
      onNavigate(path);
    } else if (typeof window !== 'undefined') {
      window.history.pushState(null, '', path);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  const handleCheckout = async (planCode: string) => {
    setErrorMessage(null);
    setSubmittingCode(planCode);
    const gateway: CheckoutGateway = currency === 'IDR' ? idrGateway : 'stripe';
    const paymentMethod: CheckoutPaymentMethod =
      currency === 'IDR' ? idrMethod : 'CARD';

    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': `pricing:${planCode}:${gateway}:${Math.floor(Date.now() / 30_000)}`,
        },
        body: JSON.stringify({ planCode, gateway, paymentMethod }),
      });

      const payload = (await res.json()) as {
        code?: string;
        error?: string;
        checkoutUrl?: string;
      };

      if (res.status === 401 || payload.code === 'UNAUTHENTICATED') {
        const intent = `/pricing?plan=${encodeURIComponent(planCode)}`;
        if (onRequireAuth) {
          onRequireAuth(intent);
        } else {
          setErrorMessage(
            'Silakan masuk dengan Google atau Apple terlebih dahulu untuk melanjutkan aktivasi paket.',
          );
        }
        return;
      }

      if (!res.ok || !payload.checkoutUrl) {
        throw new Error(
          payload.error ?? 'Gagal membuat tautan pembayaran. Silakan coba lagi.',
        );
      }

      const target = payload.checkoutUrl;
      if (target.startsWith('/') || target.startsWith(window.location.origin)) {
        const rel = target.startsWith('/')
          ? target
          : target.slice(window.location.origin.length);
        navigateTo(rel);
      } else {
        window.location.assign(target);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal menghubungi server billing.',
      );
    } finally {
      setSubmittingCode(null);
    }
  };

  return (
    <main className="relative min-h-screen overflow-x-clip bg-[#10182D] text-[#F4F7FC] antialiased">
      <AmbientAuroraBackdrop variant="pulse" />

      <div className="relative z-10 mx-auto w-full max-w-[1160px] px-5 pb-24 pt-10 sm:px-8 sm:pt-14">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <button
            type="button"
            onClick={() => navigateTo('/pulse')}
            className="inline-flex items-center gap-2 text-xs text-slate-300 transition-colors hover:text-[#A8F0D6]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Workspace Pulse</span>
          </button>

          <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-[#8FEAFF]">
            <Sparkles className="h-3.5 w-3.5 text-[#A8F0D6]" />
            Langganan Skala Workspace
          </span>
        </div>

        {/* Hero Heading */}
        <section className="mx-auto mt-12 max-w-2xl text-center space-y-4">
          <h1 className="font-display text-4xl font-normal text-white sm:text-5xl [text-wrap:balance]">
            Pilih ruang kerja yang bertumbuh bersama ritme tim Anda.
          </h1>
          <p className="text-sm leading-relaxed text-[#A5B4CF]">
            Satu langganan transparan mencakup manajemen kas, HPP deterministik,
            payroll otomatis, dan studio produksi multi-modal — tanpa kerumitan
            perhitungan manual.
          </p>

          {/* Controls: Billing Cycle + Currency */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
            <div className="inline-flex rounded-full border border-white/15 bg-[#16203A] p-1 text-xs">
              {(['monthly', 'annual'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCycle(c)}
                  className={`rounded-full px-4 py-2 transition-colors ${
                    cycle === c
                      ? 'bg-[#A8F0D6] font-semibold text-[#10182D]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {c === 'monthly' ? 'Tagihan Bulanan' : 'Tahunan · Hemat 20%'}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-full border border-white/15 bg-[#16203A] p-1 text-xs">
              {(['IDR', 'USD'] as const).map((curr) => (
                <button
                  key={curr}
                  type="button"
                  onClick={() => setCurrency(curr)}
                  className={`rounded-full px-4 py-2 tabular-nums transition-colors ${
                    currency === curr
                      ? 'bg-[#8FEAFF]/20 font-medium text-[#8FEAFF]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {curr === 'IDR' ? 'IDR (Indonesia)' : 'USD (Global)'}
                </button>
              ))}
            </div>
          </div>

          {/* Payment Method Picker for IDR */}
          {currency === 'IDR' ? (
            <div className="flex flex-wrap items-center justify-center gap-4 pt-2 text-xs text-slate-300">
              <div className="inline-flex items-center gap-2">
                <QrCode className="h-3.5 w-3.5 text-[#A8F0D6]" />
                <span>Metode:</span>
                {(['QRIS', 'VA', 'EWALLET'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setIdrMethod(m)}
                    className={`rounded-md border px-2.5 py-1 transition-colors ${
                      idrMethod === m
                        ? 'border-[#A8F0D6]/60 bg-[#A8F0D6]/12 text-[#A8F0D6]'
                        : 'border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {m === 'VA' ? 'Virtual Account' : m === 'EWALLET' ? 'E-Wallet' : 'QRIS'}
                  </button>
                ))}
              </div>
              <div className="inline-flex items-center gap-2">
                <span className="text-slate-500">Gateway:</span>
                {(['xendit', 'midtrans'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setIdrGateway(g)}
                    className={`capitalize transition-colors ${
                      idrGateway === g
                        ? 'font-medium text-[#8FEAFF] underline underline-offset-4'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="inline-flex items-center gap-2 pt-2 text-xs text-slate-300">
              <CreditCard className="h-3.5 w-3.5 text-[#8FEAFF]" />
              <span>Pembayaran internasional aman via Stripe (Visa, Mastercard, Apple Pay)</span>
            </p>
          )}
        </section>

        {errorMessage && (
          <div className="mx-auto mt-6 max-w-2xl rounded-xl border border-[#FF7A8A]/40 bg-[#FF7A8A]/10 px-4 py-3 text-center text-xs text-[#FF7A8A]">
            {errorMessage}
          </div>
        )}

        {/* 3 Workspace Plans */}
        <section className="mt-12 grid gap-6 lg:grid-cols-3">
          {WORKSPACE_PRICING_PLANS.map((plan) => {
            const planCode = plan.planCodes[currency][cycle];
            const monthlyEquivalent =
              currency === 'IDR'
                ? cycle === 'monthly'
                  ? plan.priceMonthlyIdr
                  : Math.round(plan.priceAnnualIdr / 12)
                : cycle === 'monthly'
                  ? plan.priceMonthlyUsd
                  : Math.round(plan.priceAnnualUsd / 12);
            const billedTotal =
              currency === 'IDR'
                ? cycle === 'monthly'
                  ? plan.priceMonthlyIdr
                  : plan.priceAnnualIdr
                : cycle === 'monthly'
                  ? plan.priceMonthlyUsd
                  : plan.priceAnnualUsd;
            const busy = submittingCode === planCode;

            return (
              <article
                key={plan.tierKey}
                className={`flex flex-col justify-between rounded-2xl border p-7 transition-colors ${
                  plan.recommended
                    ? 'border-[#A8F0D6]/60 bg-[#16203A]/95 shadow-[0_0_40px_rgba(168,240,214,0.1)]'
                    : 'border-white/12 bg-[#16203A]/60'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-3xl text-white">
                      {plan.name}
                    </h2>
                    {plan.recommended && (
                      <span className="rounded-full bg-[#A8F0D6]/15 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#A8F0D6]">
                        Paling Populer
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs font-medium text-[#8FEAFF]">
                    {plan.scaleBadge}
                  </p>
                  <p className="mt-3 text-xs leading-relaxed text-[#A5B4CF]">
                    {plan.tagline}
                  </p>

                  <div className="mt-6 border-y border-white/10 py-5">
                    <p className="font-display text-4xl font-medium tabular-nums text-white">
                      {formatPlanPrice(currency, monthlyEquivalent)}
                      <span className="font-sans text-xs font-normal text-slate-400">
                        {' '}
                        / bulan
                      </span>
                    </p>
                    <p className="mt-1 text-xs tabular-nums text-slate-400">
                      {cycle === 'annual'
                        ? `Ditagih ${formatPlanPrice(currency, billedTotal)} per tahun`
                        : 'Ditagih bulanan · Dapat dibatalkan kapan saja'}
                    </p>
                  </div>

                  <ul className="mt-6 space-y-3 text-xs leading-relaxed text-slate-200">
                    {plan.capabilities.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#A8F0D6]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={Boolean(submittingCode)}
                  onClick={() => void handleCheckout(planCode)}
                  className={`mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
                    plan.recommended
                      ? 'bg-[#A8F0D6] text-[#10182D] hover:bg-[#8FEAFF]'
                      : 'border border-white/15 bg-white/[0.04] text-white hover:border-[#8FEAFF]/60 hover:bg-white/[0.08]'
                  }`}
                >
                  {busy ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Menyiapkan Pembayaran...</span>
                    </>
                  ) : (
                    <>
                      <span>Pilih Paket {plan.name}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </article>
            );
          })}
        </section>

        {/* Trust Footer */}
        <footer className="mt-12 flex flex-wrap items-center justify-center gap-6 border-t border-white/10 pt-8 text-xs text-[#A5B4CF]">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#A8F0D6]" />
            Verifikasi webhook kriptografis (Xendit · Midtrans · Stripe)
          </span>
          <span>·</span>
          <span>Aktivasi PRO instan tanpa perlu unggah bukti transfer</span>
          <span>·</span>
          <span>Faktur pajak &amp; ringkasan transaksi dikirim otomatis ke email</span>
        </footer>
      </div>
    </main>
  );
}
