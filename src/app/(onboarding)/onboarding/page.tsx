'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Compass,
  Layers,
  Loader2,
  Sparkles,
} from 'lucide-react';
import type { BusinessSector } from '../../../core/contracts/architecture.contract';

// ============================================================================
// Diagnostic Onboarding (4 Langkah) — Living Narrative Canvas
// Terhubung langsung ke POST /api/onboarding/provision
// TODO(ANTIGRAVITY): Sambungkan guard Next.js App Router (redirect jika user
// belum login OAuth atau sudah memiliki workspace aktif di Supabase).
// ============================================================================

type TeamScaleOption = 'solo' | 'micro_team' | 'shift_ops' | 'multi_branch';
type CostMethodOption =
  | 'recipe_bom'
  | 'sku_unit_cost'
  | 'project_hourly'
  | 'simple_margin';

interface OnboardingFormState {
  businessName: string;
  sector: BusinessSector;
  activeBranch: string;
  teamScale: TeamScaleOption;
  costMethod: CostMethodOption;
  minMarginPct: number;
  salesChannels: string[];
  toneOfVoice: string;
  goal90d: string;
}

const SECTORS: Array<{
  id: BusinessSector;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'fnb',
    title: 'F&B & Kuliner',
    subtitle: 'Resep BOM, outlet shift, food delivery & margin menu',
  },
  {
    id: 'retail',
    title: 'Retail & Produk UMKM',
    subtitle: 'Katalog SKU, stok gudang, marketplace & promo clearance',
  },
  {
    id: 'service',
    title: 'Jasa, Agensi & Klinik',
    subtitle: 'Proyek klien, jam tim, retainer & SOP layanan',
  },
  {
    id: 'creator',
    title: 'Solopreneur & Personal Brand',
    subtitle: 'Produk digital, endorsement & studio konten mandiri',
  },
];

const TEAM_SCALES: Array<{
  id: TeamScaleOption;
  label: string;
  desc: string;
}> = [
  { id: 'solo', label: 'Mandiri (1 orang)', desc: 'Fokus kas & studio konten' },
  { id: 'micro_team', label: 'Tim Inti (2–10 staf)', desc: 'Absensi harian & payroll dasar' },
  { id: 'shift_ops', label: 'Operasional Shift (11–30 staf)', desc: 'Geofence outlet & lembur otomatis' },
  { id: 'multi_branch', label: 'Multi-Cabang (30+ staf)', desc: 'Konsolidasi kas & KPI per cabang' },
];

const COST_METHODS: Array<{
  id: CostMethodOption;
  label: string;
  desc: string;
}> = [
  { id: 'recipe_bom', label: 'Resep / Bill of Materials (BOM)', desc: 'Ideal untuk F&B & manufaktur ringan' },
  { id: 'sku_unit_cost', label: 'Moving Average HPP per SKU', desc: 'Ideal untuk retail, skincare & distribusi' },
  { id: 'project_hourly', label: 'Biaya Proyek & Jam Kerja', desc: 'Ideal untuk agensi, konsultan & klinik' },
  { id: 'simple_margin', label: 'Margin Sederhana', desc: 'Ringkas untuk solopreneur & produk digital' },
];

const CHANNEL_OPTIONS = [
  'Outlet / POS Kasir',
  'Instagram & WhatsApp',
  'Shopee / Tokopedia',
  'TikTok Shop',
  'GoFood / GrabFood',
  'Website / Direct B2B',
];

const GOALS_90D = [
  {
    id: 'STABILIZE_CASHFLOW',
    label: 'Menutup kebocoran kas & menjaga margin sehat',
  },
  {
    id: 'LIQUIDATE_SLOW_STOCK',
    label: 'Mencairkan stok mengendap dengan kampanye visual',
  },
  {
    id: 'SCALE_MULTI_BRANCH',
    label: 'Menstandarkan SOP shift, geofence & payroll tim',
  },
  {
    id: 'CONSISTENT_CONTENT',
    label: 'Produksi konten komersial rutin sesuai DNA brand',
  },
];

const STEP_META = [
  { number: 1, title: 'Identitas & Sektor', icon: Building2 },
  { number: 2, title: 'Skala Tim & HPP', icon: Layers },
  { number: 3, title: 'Kanal & Suara Brand', icon: Compass },
  { number: 4, title: 'Target 90 Hari', icon: Sparkles },
];

export default function DiagnosticOnboardingPage({
  onProvisioned,
}: {
  onProvisioned?: (redirectTo: string) => void;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [provisionedSummary, setProvisionedSummary] = useState<{
    workspaceName: string;
    redirectTo: string;
  } | null>(null);

  const [form, setForm] = useState<OnboardingFormState>({
    businessName: '',
    sector: 'retail',
    activeBranch: 'Outlet Utama',
    teamScale: 'micro_team',
    costMethod: 'sku_unit_cost',
    minMarginPct: 28,
    salesChannels: ['Instagram & WhatsApp', 'Shopee / Tokopedia'],
    toneOfVoice: 'Tenang, editorial, terpercaya',
    goal90d: 'STABILIZE_CASHFLOW',
  });

  const toggleChannel = (channel: string) => {
    setForm((prev) => {
      const exists = prev.salesChannels.includes(channel);
      if (exists && prev.salesChannels.length <= 1) return prev;
      return {
        ...prev,
        salesChannels: exists
          ? prev.salesChannels.filter((item) => item !== channel)
          : [...prev.salesChannels, channel],
      };
    });
  };

  const canProceed =
    step === 1
      ? form.businessName.trim().length >= 2
      : step === 2
        ? form.minMarginPct >= 5 && form.minMarginPct <= 90
        : step === 3
          ? form.salesChannels.length > 0 && form.toneOfVoice.trim().length >= 3
          : Boolean(form.goal90d);

  const handleSubmit = async () => {
    if (submitting || !canProceed) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/onboarding/provision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          businessName: form.businessName.trim(),
          sector: form.sector,
          activeBranch: form.activeBranch.trim() || 'Outlet Utama',
          teamScale: form.teamScale,
          costMethod: form.costMethod,
          minMarginPct: form.minMarginPct,
          salesChannels: form.salesChannels,
          toneOfVoice: form.toneOfVoice.trim(),
          goal90d: form.goal90d,
          redirectIntent: '/pulse',
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        redirectTo?: string;
        workspace?: { name?: string };
      };

      if (!response.ok) {
        throw new Error(
          data.error || 'Gagal menyiapkan ruang kerja bisnis Anda.',
        );
      }

      const target = data.redirectTo || '/pulse';
      setProvisionedSummary({
        workspaceName: data.workspace?.name || form.businessName.trim(),
        redirectTo: target,
      });

      // TODO(ANTIGRAVITY): Gunakan next/navigation useRouter().replace(target)
      // setelah auth session & Supabase workspace cache ter-revalidate penuh.
      if (onProvisioned) {
        onProvisioned(target);
      } else if (typeof window !== 'undefined') {
        window.location.assign(target);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Terjadi gangguan jaringan saat menyiapkan workspace.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#10182D] text-slate-100 selection:bg-[#A8F0D6]/25">
      <div className="mx-auto flex min-h-screen max-w-3xl flex-col justify-between px-6 py-10 md:px-10 md:py-14">
        {/* Header & Progress Stepper */}
        <header className="space-y-8">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#8FEAFF]">
                Diagnostic Setup · Creative Imaging Labs™
              </p>
              <h1 className="mt-2 font-serif text-3xl font-normal tracking-tight text-white md:text-4xl">
                Kalibrasi DNA Bisnis Anda
              </h1>
            </div>
            <span className="text-xs tabular-nums text-slate-400">
              Langkah <strong className="text-white">{step}</strong> / 4
            </span>
          </div>

          <nav aria-label="Tahap diagnostic onboarding" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {STEP_META.map((item) => {
              const Icon = item.icon;
              const active = step === item.number;
              const done = step > item.number;
              return (
                <button
                  key={item.number}
                  type="button"
                  disabled={item.number > step}
                  onClick={() => setStep(item.number)}
                  className={`flex items-center gap-2.5 border-b pb-3 text-left transition-colors ${
                    active
                      ? 'border-[#A8F0D6] text-white'
                      : done
                        ? 'border-[#8FEAFF]/40 text-slate-300 hover:text-white'
                        : 'border-white/10 text-slate-500'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active
                        ? 'text-[#A8F0D6]'
                        : done
                          ? 'text-[#8FEAFF]'
                          : 'text-slate-600'
                    }`}
                  />
                  <span className="truncate text-xs font-medium">
                    {item.title}
                  </span>
                </button>
              );
            })}
          </nav>
        </header>

        {/* Main Diagnostic Step Surface */}
        <main className="my-10 flex-1">
          {provisionedSummary ? (
            <div className="rounded-2xl border border-[#A8F0D6]/25 bg-[#16203A]/85 p-8 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#A8F0D6]" />
              <h2 className="mt-4 font-serif text-3xl text-white">
                Ruang Kerja {provisionedSummary.workspaceName} Siap
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                Chart of Accounts, guardrail margin, dan misi harian telah
                dikalibrasi. Mengalihkan ke {provisionedSummary.redirectTo}...
              </p>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.section
                key={step}
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.24 }}
                className="space-y-8 rounded-2xl border border-white/10 bg-[#16203A]/70 p-6 md:p-8"
              >
                {step === 1 && (
                  <div className="space-y-6">
                    <div>
                      <label
                        htmlFor="onboarding-business-name"
                        className="block text-[11px] uppercase tracking-[0.16em] text-slate-400"
                      >
                        Nama Bisnis atau Brand
                      </label>
                      <input
                        id="onboarding-business-name"
                        type="text"
                        maxLength={100}
                        value={form.businessName}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            businessName: e.target.value,
                          }))
                        }
                        placeholder="Contoh: Kopi Senja Kemang atau Lumina Atelier"
                        className="mt-2 w-full border-b border-white/15 bg-transparent py-2.5 text-lg text-white placeholder:text-slate-500 focus:border-[#8FEAFF] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="onboarding-branch-name"
                        className="block text-[11px] uppercase tracking-[0.16em] text-slate-400"
                      >
                        Nama Cabang / Outlet Utama
                      </label>
                      <input
                        id="onboarding-branch-name"
                        type="text"
                        maxLength={80}
                        value={form.activeBranch}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            activeBranch: e.target.value,
                          }))
                        }
                        placeholder="Contoh: Outlet Pusat Jakarta"
                        className="mt-2 w-full border-b border-white/15 bg-transparent py-2 text-sm text-white placeholder:text-slate-500 focus:border-[#8FEAFF] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-3">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        Pilih Sektor Utama
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {SECTORS.map((item) => {
                          const selected = form.sector === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({ ...prev, sector: item.id }))
                              }
                              className={`rounded-xl border p-4 text-left transition-colors ${
                                selected
                                  ? 'border-[#A8F0D6] bg-[#A8F0D6]/10'
                                  : 'border-white/10 bg-[#10182D]/60 hover:border-white/25'
                              }`}
                            >
                              <p className="text-sm font-semibold text-white">
                                {item.title}
                              </p>
                              <p className="mt-1 text-xs text-slate-400">
                                {item.subtitle}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-7">
                    <div className="space-y-3">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        Skala Tim Operasional
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {TEAM_SCALES.map((item) => {
                          const selected = form.teamScale === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  teamScale: item.id,
                                }))
                              }
                              className={`rounded-xl border p-4 text-left transition-colors ${
                                selected
                                  ? 'border-[#8FEAFF] bg-[#8FEAFF]/10'
                                  : 'border-white/10 bg-[#10182D]/60 hover:border-white/25'
                              }`}
                            >
                              <p className="text-sm font-semibold text-white">
                                {item.label}
                              </p>
                              <p className="mt-1 text-xs text-slate-400">
                                {item.desc}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        Metode Perhitungan HPP (COGS)
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {COST_METHODS.map((item) => {
                          const selected = form.costMethod === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  costMethod: item.id,
                                }))
                              }
                              className={`rounded-xl border p-4 text-left transition-colors ${
                                selected
                                  ? 'border-[#A8F0D6] bg-[#A8F0D6]/10'
                                  : 'border-white/10 bg-[#10182D]/60 hover:border-white/25'
                              }`}
                            >
                              <p className="text-sm font-semibold text-white">
                                {item.label}
                              </p>
                              <p className="mt-1 text-xs text-slate-400">
                                {item.desc}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
                      <div>
                        <p className="text-sm font-medium text-white">
                          Batas Guardrail Margin Bersih Minimum
                        </p>
                        <p className="text-xs text-slate-400">
                          Sistem memberi sinyal otomatis jika margin turun di bawah batas ini.
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <input
                          type="range"
                          min={10}
                          max={70}
                          value={form.minMarginPct}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              minMarginPct: Number(e.target.value),
                            }))
                          }
                          aria-label="Persentase margin bersih minimum"
                          className="accent-[#F2C16B]"
                        />
                        <span className="w-14 text-right font-serif text-2xl tabular-nums text-[#F2C16B]">
                          {form.minMarginPct}%
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-7">
                    <div className="space-y-3">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        Kanal Penjualan Aktif
                      </p>
                      <div className="flex flex-wrap gap-2.5">
                        {CHANNEL_OPTIONS.map((channel) => {
                          const selected = form.salesChannels.includes(channel);
                          return (
                            <button
                              key={channel}
                              type="button"
                              onClick={() => toggleChannel(channel)}
                              className={`rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
                                selected
                                  ? 'border-[#A8F0D6] bg-[#A8F0D6]/15 text-[#A8F0D6]'
                                  : 'border-white/15 bg-[#10182D]/60 text-slate-300 hover:border-white/30'
                              }`}
                            >
                              {channel}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="onboarding-tone"
                        className="block text-[11px] uppercase tracking-[0.16em] text-slate-400"
                      >
                        Tone of Voice Brand (Dipakai Smart Prompt Compiler)
                      </label>
                      <input
                        id="onboarding-tone"
                        type="text"
                        maxLength={140}
                        value={form.toneOfVoice}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            toneOfVoice: e.target.value,
                          }))
                        }
                        placeholder="Contoh: Hangat, premium, ringkas & persuasif"
                        className="mt-2 w-full border-b border-white/15 bg-transparent py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#8FEAFF] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {step === 4 && (
                  <div className="space-y-6">
                    <div className="space-y-3">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        Prioritas Utama 90 Hari Mendatang
                      </p>
                      <div className="space-y-2.5">
                        {GOALS_90D.map((goal) => {
                          const selected = form.goal90d === goal.id;
                          return (
                            <button
                              key={goal.id}
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({ ...prev, goal90d: goal.id }))
                              }
                              className={`flex w-full items-center justify-between rounded-xl border px-4 py-3.5 text-left transition-colors ${
                                selected
                                  ? 'border-[#A8F0D6] bg-[#A8F0D6]/10 text-white'
                                  : 'border-white/10 bg-[#10182D]/60 text-slate-300 hover:border-white/25'
                              }`}
                            >
                              <span className="text-sm">{goal.label}</span>
                              {selected && (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#A8F0D6]" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-[#10182D]/70 p-4 text-xs text-slate-300">
                      <p className="uppercase tracking-[0.14em] text-[#8FEAFF]">
                        Ringkasan Provisioning Otomatis
                      </p>
                      <p className="mt-2 leading-relaxed">
                        Workspace <strong className="text-white">{form.businessName || 'Bisnis Anda'}</strong>{' '}
                        ({form.activeBranch}) akan dipersiapkan dengan struktur COA{' '}
                        <strong className="text-white">{form.sector.toUpperCase()}</strong>,
                        batas margin <strong className="tabular-nums text-[#F2C16B]">{form.minMarginPct}%</strong>,
                        serta {form.salesChannels.length} kanal aktif.
                      </p>
                    </div>
                  </div>
                )}

                {errorMsg && (
                  <p
                    role="alert"
                    className="rounded-lg border border-[#FF7A8A]/35 bg-[#FF7A8A]/10 px-4 py-3 text-xs text-[#FF7A8A]"
                  >
                    {errorMsg}
                  </p>
                )}
              </motion.section>
            </AnimatePresence>
          )}
        </main>

        {/* Footer Controls */}
        {!provisionedSummary && (
          <footer className="flex items-center justify-between border-t border-white/10 pt-6">
            <button
              type="button"
              disabled={step === 1 || submitting}
              onClick={() => setStep((prev) => Math.max(1, prev - 1))}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-white/30 hover:text-white disabled:opacity-35"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Sebelumnya</span>
            </button>

            {step < 4 ? (
              <button
                type="button"
                disabled={!canProceed}
                onClick={() => setStep((prev) => Math.min(4, prev + 1))}
                className="inline-flex items-center gap-2 rounded-full bg-[#A8F0D6] px-5 py-2.5 text-xs font-semibold text-[#10182D] transition-colors hover:bg-[#8FEAFF] disabled:opacity-40"
              >
                <span>Lanjutkan</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!canProceed || submitting}
                onClick={() => void handleSubmit()}
                className="inline-flex items-center gap-2 rounded-full bg-[#A8F0D6] px-6 py-2.5 text-xs font-semibold text-[#10182D] transition-colors hover:bg-[#8FEAFF] disabled:opacity-45"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Menyiapkan Workspace...</span>
                  </>
                ) : (
                  <>
                    <span>Aktifkan Ruang Kerja</span>
                    <Sparkles className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            )}
          </footer>
        )}
      </div>
    </div>
  );
}
