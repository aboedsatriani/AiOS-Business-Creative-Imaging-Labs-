'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Loader2,
  Sparkles,
  Store,
  Users,
  Wand2,
} from 'lucide-react';
import type {
  BusinessSector,
  CostTrackingMethod,
  ProvisionedWorkspaceBlueprint,
  TeamScale,
} from '../../engine/onboarding/workspace-provisioner';
import { useWorkspaceData } from '../../providers/WorkspaceDataProvider';
import { AmbientAuroraBackdrop } from '../visuals/AmbientAuroraBackdrop';

interface DiagnosticOnboardingClientProps {
  onCompleted?: (redirectTo: string) => void;
}

const SECTORS: Array<{
  id: BusinessSector;
  title: string;
  subtitle: string;
  defaultCost: CostTrackingMethod;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'fnb',
    title: 'Kuliner & F&B',
    subtitle: 'Kafe, restoran, bakery, cloud kitchen, minuman kemasan',
    defaultCost: 'recipe_bom',
    icon: Store,
  },
  {
    id: 'retail',
    title: 'Retail & Produk UMKM',
    subtitle: 'Skincare, fesyen, kerajinan, grosir, brand D2C',
    defaultCost: 'sku_unit_cost',
    icon: Building2,
  },
  {
    id: 'service',
    title: 'Jasa, Agensi & Klinik',
    subtitle: 'Klinik kecantikan, konsultan, studio kreatif, layanan B2B',
    defaultCost: 'project_hourly',
    icon: Users,
  },
  {
    id: 'creator',
    title: 'Solopreneur & Personal Brand',
    subtitle: 'Kreator konten, produk digital, usaha mandiri',
    defaultCost: 'simple_margin',
    icon: Wand2,
  },
];

const TEAM_SCALES: Array<{
  id: TeamScale;
  title: string;
  subtitle: string;
  presetLabel: string;
}> = [
  {
    id: 'solo',
    title: 'Sendiri / Solopreneur',
    subtitle: 'Fokus arus kas, HPP cepat & produksi konten tanpa modul HR',
    presetLabel: 'SOLOPRENEUR',
  },
  {
    id: 'micro_team',
    title: 'Tim Inti (2–10 Orang)',
    subtitle: 'Absensi harian, lembur, dan payroll bulanan otomatis',
    presetLabel: 'TEAM',
  },
  {
    id: 'shift_ops',
    title: 'Operasional Shift (11–40 Orang)',
    subtitle: 'Audit beban shift, produktivitas divisi & kesiapan gaji ketat',
    presetLabel: 'TEAM',
  },
  {
    id: 'multi_branch',
    title: 'Multi-Cabang / Skala Ekspansi',
    subtitle: 'Pantau beberapa outlet, konsolidasi kas & kontrol tim lintas cabang',
    presetLabel: 'SCALE',
  },
];

const COST_METHODS: Array<{
  id: CostTrackingMethod;
  label: string;
  desc: string;
}> = [
  {
    id: 'recipe_bom',
    label: 'Resep / Bill of Materials (BOM)',
    desc: 'Hitung HPP dari gramasi bahan baku, kemasan & overhead produksi',
  },
  {
    id: 'sku_unit_cost',
    label: 'Harga Pokok per SKU',
    desc: 'Lacak modal beli/produksi per unit + biaya kanal marketplace',
  },
  {
    id: 'project_hourly',
    label: 'Biaya Proyek / Jam Kerja',
    desc: 'Hitung margin layanan dari alokasi tenaga ahli & beban operasional',
  },
  {
    id: 'simple_margin',
    label: 'Margin Sederhana',
    desc: 'Ringkas: kas masuk, biaya langsung, dan batas laba bersih bulanan',
  },
];

const CHANNEL_OPTIONS = [
  'Toko / Outlet Langsung',
  'WhatsApp & Pesan Langsung',
  'Instagram & TikTok',
  'Marketplace (Shopee / Tokopedia)',
  'Delivery (GoFood / GrabFood)',
  'Klien Korporasi / B2B',
];

const TONE_PRESETS = [
  'Tenang, editorial, dan terpercaya',
  'Hangat, ramah, dan dekat dengan pelanggan',
  'Tegas, modern, dan berbasis data',
  'Mewah, minimalis, dan kuratorial',
];

const GOAL_PRESETS = [
  'Menstabilkan arus kas & memangkas kebocoran biaya operasional',
  'Mencairkan stok mengendap sambil menjaga margin bersih',
  'Meningkatkan penjualan organik & konsistensi konten bulanan',
  'Merapikan jadwal shift, KPI tim, dan proses payroll bulanan',
];

export const DiagnosticOnboardingClient: React.FC<
  DiagnosticOnboardingClientProps
> = ({ onCompleted }) => {
  const { applyProvisionedWorkspace } = useWorkspaceData();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [businessName, setBusinessName] = useState('');
  const [sector, setSector] = useState<BusinessSector>('fnb');
  const [teamScale, setTeamScale] = useState<TeamScale>('micro_team');
  const [costMethod, setCostMethod] = useState<CostTrackingMethod>('recipe_bom');
  const [minMarginPct, setMinMarginPct] = useState<number>(28);
  const [salesChannels, setSalesChannels] = useState<string[]>([
    'Toko / Outlet Langsung',
    'Instagram & TikTok',
  ]);
  const [toneOfVoice, setToneOfVoice] = useState<string>(TONE_PRESETS[0]);
  const [goal90d, setGoal90d] = useState<string>(GOAL_PRESETS[0]);
  const [activeBranch, setActiveBranch] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const stepProgressPct = useMemo(() => (step / 4) * 100, [step]);

  const handleSelectSector = (nextSector: BusinessSector) => {
    setSector(nextSector);
    const spec = SECTORS.find((s) => s.id === nextSector);
    if (spec) {
      setCostMethod(spec.defaultCost);
    }
    if (nextSector === 'creator') {
      setTeamScale('solo');
    }
  };

  const toggleChannel = (channel: string) => {
    setSalesChannels((prev) =>
      prev.includes(channel)
        ? prev.length > 1
          ? prev.filter((item) => item !== channel)
          : prev
        : [...prev, channel],
    );
  };

  const canProceedStep = useMemo(() => {
    if (step === 1) return businessName.trim().length >= 2;
    if (step === 2) return Boolean(teamScale && costMethod);
    if (step === 3) return salesChannels.length > 0 && minMarginPct >= 5;
    return toneOfVoice.trim().length >= 3 && goal90d.trim().length >= 3;
  }, [
    step,
    businessName,
    teamScale,
    costMethod,
    salesChannels,
    minMarginPct,
    toneOfVoice,
    goal90d,
  ]);

  const handleProvision = async () => {
    if (!canProceedStep || isSubmitting) return;
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/onboarding/provision', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: businessName.trim(),
          sector,
          teamScale,
          costMethod,
          minMarginPct,
          salesChannels,
          toneOfVoice: toneOfVoice.trim(),
          goal90d: goal90d.trim(),
          activeBranch: activeBranch.trim() || undefined,
        }),
      });

      const payload = (await res.json()) as {
        provisioned?: boolean;
        blueprint?: ProvisionedWorkspaceBlueprint;
        redirectTo?: string;
        error?: string;
      };

      if (!res.ok || !payload.blueprint) {
        throw new Error(
          payload.error ?? 'Gagal menyiapkan ruang kerja bisnis Anda.',
        );
      }

      applyProvisionedWorkspace({
        businessName: payload.blueprint.businessName,
        sectorLabel: payload.blueprint.sectorLabel,
        packagePreset: payload.blueprint.packagePreset,
        minMarginPct: payload.blueprint.minMarginPct,
        toneOfVoice: payload.blueprint.toneOfVoice,
        activeBranch: payload.blueprint.activeBranch,
        branches: payload.blueprint.branches,
        salesChannels: payload.blueprint.salesChannels,
      });

      const target = payload.redirectTo ?? '/pulse';
      if (onCompleted) {
        onCompleted(target);
      } else if (typeof window !== 'undefined') {
        window.history.pushState(null, '', target);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Terjadi kendala saat menyiapkan Business DNA.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="relative min-h-screen overflow-x-clip bg-[#10182D] text-[#F4F7FC] antialiased">
      <AmbientAuroraBackdrop variant="pulse" />

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[820px] flex-col justify-between px-5 py-10 sm:px-8 sm:py-14">
        {/* Top Progress Header */}
        <header className="space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-2 uppercase tracking-[0.18em] text-[#8FEAFF]">
              <Sparkles className="h-3.5 w-3.5 text-[#A8F0D6]" />
              Diagnostic Onboarding · 3 Menit
            </span>
            <span className="tabular-nums text-[#A5B4CF]">
              Langkah {step} dari 4
            </span>
          </div>

          <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/10">
            <motion.div
              className="h-full bg-gradient-to-r from-[#A8F0D6] to-[#8FEAFF]"
              initial={false}
              animate={{ width: `${stepProgressPct}%` }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </header>

        {/* Step Narrative Body */}
        <section className="my-10">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step-1"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="space-y-8"
              >
                <div className="space-y-2.5">
                  <h1 className="font-display text-3xl font-normal text-white sm:text-5xl">
                    Kenalkan identitas bisnis Anda.
                  </h1>
                  <p className="max-w-xl text-sm leading-relaxed text-[#A5B4CF]">
                    Sistem akan menyusun struktur buku kas, preset operasional,
                    dan formula studio yang langsung selaras dengan bidang usaha
                    Anda.
                  </p>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label
                      htmlFor="onboarding-business-name"
                      className="block text-xs font-medium uppercase tracking-[0.14em] text-[#A5B4CF]"
                    >
                      Nama Bisnis / Brand
                    </label>
                    <input
                      id="onboarding-business-name"
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="Contoh: Kopi & Dapur Nusantara"
                      className="w-full rounded-xl border border-white/15 bg-[#16203A]/85 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-[#8FEAFF] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label
                      htmlFor="onboarding-branch-name"
                      className="block text-xs font-medium uppercase tracking-[0.14em] text-[#A5B4CF]"
                    >
                      Nama Cabang / Studio Utama (Opsional)
                    </label>
                    <input
                      id="onboarding-branch-name"
                      type="text"
                      value={activeBranch}
                      onChange={(e) => setActiveBranch(e.target.value)}
                      placeholder="Contoh: Kemang Selatan"
                      className="w-full rounded-xl border border-white/15 bg-[#16203A]/85 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-[#8FEAFF] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#A5B4CF]">
                    Pilih Bidang Usaha Utama
                  </p>
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    {SECTORS.map((item) => {
                      const Icon = item.icon;
                      const selected = sector === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectSector(item.id)}
                          className={`group rounded-2xl border p-5 text-left transition-all ${
                            selected
                              ? 'border-[#A8F0D6]/70 bg-[#16203A] shadow-[0_0_24px_rgba(168,240,214,0.12)]'
                              : 'border-white/10 bg-[#16203A]/45 hover:border-white/25 hover:bg-[#16203A]/75'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <Icon
                              className={`h-4 w-4 ${selected ? 'text-[#A8F0D6]' : 'text-[#8FEAFF]'}`}
                            />
                            {selected && (
                              <Check className="h-4 w-4 text-[#A8F0D6]" />
                            )}
                          </div>
                          <p className="mt-3 text-sm font-semibold text-white">
                            {item.title}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#A5B4CF]">
                            {item.subtitle}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step-2"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="space-y-8"
              >
                <div className="space-y-2.5">
                  <h1 className="font-display text-3xl font-normal text-white sm:text-5xl">
                    Skala tim &amp; metode pencatatan modal.
                  </h1>
                  <p className="max-w-xl text-sm leading-relaxed text-[#A5B4CF]">
                    Kami menyesuaikan tab navigasi Anda secara adaptif —
                    Solopreneur tampil ringkas tanpa modul HR yang tidak perlu.
                  </p>
                </div>

                <div className="space-y-3">
                  <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#A5B4CF]">
                    Skala Tim Operasional
                  </p>
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    {TEAM_SCALES.map((item) => {
                      const selected = teamScale === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setTeamScale(item.id)}
                          className={`rounded-2xl border p-5 text-left transition-all ${
                            selected
                              ? 'border-[#A8F0D6]/70 bg-[#16203A]'
                              : 'border-white/10 bg-[#16203A]/45 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-white">
                              {item.title}
                            </span>
                            <span className="text-[10px] uppercase tracking-[0.14em] text-[#F2C16B]">
                              {item.presetLabel}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#A5B4CF]">
                            {item.subtitle}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3">
                  <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#A5B4CF]">
                    Metode Perhitungan HPP / Modal Kerja
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {COST_METHODS.map((item) => {
                      const selected = costMethod === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setCostMethod(item.id)}
                          className={`rounded-xl border p-4 text-left transition-colors ${
                            selected
                              ? 'border-[#8FEAFF]/60 bg-[#8FEAFF]/10'
                              : 'border-white/10 bg-[#16203A]/40 hover:border-white/20'
                          }`}
                        >
                          <p className="text-xs font-semibold text-white">
                            {item.label}
                          </p>
                          <p className="mt-1 text-xs text-[#A5B4CF]">
                            {item.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step-3"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="space-y-8"
              >
                <div className="space-y-2.5">
                  <h1 className="font-display text-3xl font-normal text-white sm:text-5xl">
                    Kunci batas aman margin &amp; kanal penjualan.
                  </h1>
                  <p className="max-w-xl text-sm leading-relaxed text-[#A5B4CF]">
                    Batas margin ini menjadi pagar pengaman deterministik setiap
                    kali Anda membuat promo, paket bundle, atau penyesuaian
                    harga.
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#16203A]/75 p-6 space-y-4">
                  <div className="flex items-baseline justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#8FEAFF]">
                        Target Margin Bersih Minimum
                      </p>
                      <p className="mt-1 text-xs text-[#A5B4CF]">
                        Sistem otomatis memblokir rekomendasi diskon yang
                        memotong margin di bawah angka ini.
                      </p>
                    </div>
                    <span className="font-display text-4xl font-medium tabular-nums text-[#A8F0D6]">
                      {minMarginPct}%
                    </span>
                  </div>

                  <input
                    aria-label="Target margin bersih minimum"
                    type="range"
                    min={10}
                    max={65}
                    step={1}
                    value={minMarginPct}
                    onChange={(e) => setMinMarginPct(Number(e.target.value))}
                    className="w-full accent-[#A8F0D6]"
                  />
                  <div className="flex justify-between text-[11px] tabular-nums text-[#6F82A6]">
                    <span>10% (Volume tinggi)</span>
                    <span>28% (UMKM Sehat)</span>
                    <span>65% (Premium / Jasa)</span>
                  </div>
                </div>

                <div className="space-y-3">
                  <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#A5B4CF]">
                    Kanal Penjualan Aktif (Pilih minimal 1)
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    {CHANNEL_OPTIONS.map((channel) => {
                      const active = salesChannels.includes(channel);
                      return (
                        <button
                          key={channel}
                          type="button"
                          onClick={() => toggleChannel(channel)}
                          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#A8F0D6]/65 bg-[#A8F0D6]/15 text-[#A8F0D6]'
                              : 'border-white/10 bg-[#16203A]/50 text-[#A5B4CF] hover:border-white/25 hover:text-white'
                          }`}
                        >
                          {active && <Check className="h-3.5 w-3.5" />}
                          <span>{channel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div
                key="step-4"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="space-y-8"
              >
                <div className="space-y-2.5">
                  <h1 className="font-display text-3xl font-normal text-white sm:text-5xl">
                    Suara merek &amp; prioritas 90 hari ke depan.
                  </h1>
                  <p className="max-w-xl text-sm leading-relaxed text-[#A5B4CF]">
                    Seluruh naskah promosi, SOP tim, dan arahan visual studio
                    akan membaca DNA merek ini secara konsisten.
                  </p>
                </div>

                <div className="space-y-3">
                  <label
                    htmlFor="onboarding-tone"
                    className="block text-xs font-medium uppercase tracking-[0.14em] text-[#A5B4CF]"
                  >
                    Tone of Voice / Gaya Komunikasi Brand
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {TONE_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setToneOfVoice(preset)}
                        className={`rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                          toneOfVoice === preset
                            ? 'border-[#8FEAFF]/65 bg-[#8FEAFF]/12 text-[#8FEAFF]'
                            : 'border-white/10 bg-[#16203A]/45 text-[#A5B4CF] hover:text-white'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <input
                    id="onboarding-tone"
                    type="text"
                    value={toneOfVoice}
                    onChange={(e) => setToneOfVoice(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#16203A]/85 px-4 py-3 text-sm text-white focus:border-[#8FEAFF] focus:outline-none"
                  />
                </div>

                <div className="space-y-3">
                  <label
                    htmlFor="onboarding-goal"
                    className="block text-xs font-medium uppercase tracking-[0.14em] text-[#A5B4CF]"
                  >
                    Target Prioritas 90 Hari
                  </label>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {GOAL_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setGoal90d(preset)}
                        className={`rounded-xl border p-3.5 text-left text-xs leading-relaxed transition-colors ${
                          goal90d === preset
                            ? 'border-[#A8F0D6]/65 bg-[#A8F0D6]/12 text-white'
                            : 'border-white/10 bg-[#16203A]/45 text-[#A5B4CF] hover:text-white'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <textarea
                    id="onboarding-goal"
                    rows={2}
                    value={goal90d}
                    onChange={(e) => setGoal90d(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#16203A]/85 px-4 py-3 text-sm text-white focus:border-[#8FEAFF] focus:outline-none"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {errorMessage && (
            <p className="mt-6 rounded-xl border border-[#FF7A8A]/40 bg-[#FF7A8A]/10 px-4 py-3 text-xs text-[#FF7A8A]">
              {errorMessage}
            </p>
          )}
        </section>

        {/* Bottom Navigation Bar */}
        <footer className="flex items-center justify-between border-t border-white/10 pt-6">
          <button
            type="button"
            onClick={() => {
              if (step > 1) {
                setStep((s) => (s - 1) as 1 | 2 | 3 | 4);
              } else if (onCompleted) {
                onCompleted('/pulse');
              } else if (typeof window !== 'undefined') {
                window.history.pushState(null, '', '/pulse');
                window.dispatchEvent(new PopStateEvent('popstate'));
              }
            }}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-xs text-slate-300 transition-colors hover:border-white/30 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{step === 1 ? 'Lewati ke Pulse' : 'Sebelumnya'}</span>
          </button>

          {step < 4 ? (
            <button
              type="button"
              disabled={!canProceedStep}
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
              className="inline-flex items-center gap-2 rounded-full bg-[#A8F0D6] px-6 py-2.5 text-xs font-semibold text-[#10182D] transition-colors hover:bg-[#8FEAFF] disabled:opacity-40"
            >
              <span>Lanjutkan</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={!canProceedStep || isSubmitting}
              onClick={() => void handleProvision()}
              className="inline-flex items-center gap-2 rounded-full bg-[#A8F0D6] px-6 py-2.5 text-xs font-semibold text-[#10182D] transition-colors hover:bg-[#8FEAFF] disabled:opacity-40"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Menyiapkan Ruang Kerja...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Aktifkan Ruang Kerja Saya</span>
                </>
              )}
            </button>
          )}
        </footer>
      </div>
    </main>
  );
};
