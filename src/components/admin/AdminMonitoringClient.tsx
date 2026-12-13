'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldOff,
  UserCheck,
} from 'lucide-react';
import type {
  AdminEntitlementAction,
  AdminMonitoringResponse,
  AdminMonitoringUserRow,
} from '../../types/admin-monitoring.types';
import {
  deriveAdminAnalyticsSegments,
  getUserAvatarMeta,
  type DonutSegmentInput,
} from '../../utils/visualsMath';
import { AmbientAuroraBackdrop } from '../visuals/AmbientAuroraBackdrop';
import { AnimatedCounter } from '../visuals/AnimatedCounter';
import { InteractiveDonutChart } from '../visuals/InteractiveDonutChart';
import { AdminEntitlementModal } from './AdminEntitlementModal';

interface AdminMonitoringClientProps {
  initialData: AdminMonitoringResponse;
  adminEmail: string;
  adminBearerToken?: string;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminMonitoringClient({
  initialData,
  adminEmail,
  adminBearerToken,
}: AdminMonitoringClientProps) {
  const prefersReducedMotion = useReducedMotion();
  const [data, setData] = useState<AdminMonitoringResponse>(initialData);
  const [baselineUsers, setBaselineUsers] = useState<AdminMonitoringUserRow[]>(
    initialData.users.items,
  );
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState<
    'ALL' | 'google' | 'apple'
  >('ALL');
  const [tierFilter, setTierFilter] = useState<'ALL' | 'FREE' | 'PRO'>('ALL');
  const [expiredOnlyFilter, setExpiredOnlyFilter] = useState(false);
  const [page, setPage] = useState(1);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string>(() =>
    new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
  );

  // State Modal Aksi Entitlement
  const [modalUser, setModalUser] = useState<AdminMonitoringUserRow | null>(
    null,
  );
  const [modalAction, setModalAction] = useState<AdminEntitlementAction | null>(
    null,
  );
  const [isMutating, setIsMutating] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Debounce pencarian agar tidak membanjiri API saat mengetik
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 320);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const buildAuthHeaders = useCallback(
    (includeJson = false): Record<string, string> => {
      const headers: Record<string, string> = {};
      if (includeJson) {
        headers['Content-Type'] = 'application/json';
      }
      if (adminBearerToken) {
        headers.Authorization = `Bearer ${adminBearerToken}`;
      }
      return headers;
    },
    [adminBearerToken],
  );

  const fetchSnapshot = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoading(true);
      setFetchError(null);

      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: '25',
        });
        if (providerFilter !== 'ALL') params.set('provider', providerFilter);
        if (tierFilter !== 'ALL') params.set('tier', tierFilter);
        if (debouncedQuery) params.set('q', debouncedQuery);

        const res = await fetch(`/api/admin/monitoring?${params.toString()}`, {
          cache: 'no-store',
          headers: buildAuthHeaders(false),
        });

        const payload = (await res.json()) as AdminMonitoringResponse & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(payload.error ?? `HTTP ${res.status}`);
        }

        setData(payload);
        if (
          providerFilter === 'ALL' &&
          tierFilter === 'ALL' &&
          !debouncedQuery
        ) {
          setBaselineUsers(payload.users.items);
        }
        setLastUpdatedAt(
          new Date().toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        );
      } catch (err) {
        setFetchError(
          err instanceof Error
            ? err.message
            : 'Gagal menyegarkan data monitoring.',
        );
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [page, providerFilter, tierFilter, debouncedQuery, buildAuthHeaders],
  );

  // Muat ulang saat filter/paginasi berubah
  useEffect(() => {
    void fetchSnapshot(false);
  }, [fetchSnapshot]);

  // Auto-refresh setiap 30 detik untuk pemantauan real-time
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      void fetchSnapshot(true);
    }, 30_000);
    return () => clearInterval(interval);
  }, [autoRefresh, fetchSnapshot]);

  const openEntitlementModal = (
    user: AdminMonitoringUserRow,
    action: AdminEntitlementAction,
  ) => {
    setMutationError(null);
    setModalUser(user);
    setModalAction(action);
  };

  const handleConfirmEntitlement = async (payload: {
    userId: string;
    action: AdminEntitlementAction;
    proDays?: number;
    reason: string;
  }) => {
    setIsMutating(true);
    setMutationError(null);

    try {
      const res = await fetch(
        `/api/admin/users/${encodeURIComponent(payload.userId)}/entitlement`,
        {
          method: 'PATCH',
          headers: buildAuthHeaders(true),
          body: JSON.stringify({
            action: payload.action,
            proDays: payload.proDays,
            reason: payload.reason,
          }),
        },
      );

      const json = (await res.json()) as { updated?: boolean; error?: string };
      if (!res.ok || !json.updated) {
        throw new Error(json.error ?? 'Gagal memperbarui entitlement user.');
      }

      setModalUser(null);
      setModalAction(null);
      setToastMessage(
        `Aksi ${payload.action} berhasil disimpan dan tercatat di Audit Log.`,
      );
      setTimeout(() => setToastMessage(null), 5000);
      await fetchSnapshot(true);
    } catch (err) {
      setMutationError(
        err instanceof Error ? err.message : 'Kesalahan jaringan.',
      );
    } finally {
      setIsMutating(false);
    }
  };

  const handleCopyEventId = async (eventId: string) => {
    try {
      await navigator.clipboard.writeText(eventId);
      setCopiedId(eventId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Abaikan jika izin clipboard tidak tersedia
    }
  };

  const totalPages = Math.max(
    1,
    Math.ceil(data.users.total / data.users.limit),
  );
  const { kpi } = data;

  const analytics = useMemo(
    () => deriveAdminAnalyticsSegments(kpi, baselineUsers),
    [kpi, baselineUsers],
  );

  const displayedUsers = useMemo(() => {
    if (!expiredOnlyFilter) return data.users.items;
    return data.users.items.filter(
      (u) => u.tier === 'PRO' && u.effectiveTier !== 'PRO',
    );
  }, [data.users.items, expiredOnlyFilter]);

  const selectedTierRingId: string | null = expiredOnlyFilter
    ? 'PRO_EXPIRED'
    : tierFilter === 'ALL'
      ? null
      : tierFilter;

  const handleSelectOAuthSegment = (seg: DonutSegmentInput) => {
    const nextProvider = seg.id === 'google' || seg.id === 'apple' ? seg.id : 'ALL';
    setProviderFilter((prev) => (prev === nextProvider ? 'ALL' : nextProvider));
    setPage(1);
  };

  const handleSelectTierSegment = (seg: DonutSegmentInput) => {
    if (seg.id === 'PRO_EXPIRED') {
      if (expiredOnlyFilter) {
        setExpiredOnlyFilter(false);
        setTierFilter('ALL');
      } else {
        setExpiredOnlyFilter(true);
        setTierFilter('PRO');
      }
      setPage(1);
      return;
    }

    setExpiredOnlyFilter(false);
    const nextTier = seg.id === 'PRO' || seg.id === 'FREE' ? seg.id : 'ALL';
    setTierFilter((prev) => (prev === nextTier ? 'ALL' : nextTier));
    setPage(1);
  };

  return (
    <div className="min-h-screen bg-[#10182D] text-slate-100 antialiased overflow-x-clip">
      <div className="mx-auto max-w-[1260px] px-5 sm:px-6 py-10 md:py-14 space-y-12">
        {/* HEADER ADMIN + AMBIENT AURORA BACKDROP */}
        <header className="relative isolate flex flex-col md:flex-row md:items-end md:justify-between gap-6 pt-4 pb-8 border-b border-white/10">
          <AmbientAuroraBackdrop variant="admin" className="-inset-x-6 -top-8 bottom-0" />
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#8FEAFF]">
              Internal Operations · Strict RBAC
            </p>
            <h1 className="font-serif text-4xl md:text-5xl font-normal text-white tracking-tight [text-wrap:balance]">
              Admin Monitoring & Entitlements
            </h1>
            <p className="text-xs text-slate-400">
              Masuk sebagai{' '}
              <span className="text-slate-200">{adminEmail}</span> · Diperbarui{' '}
              <span className="tabular-nums text-slate-200">
                {lastUpdatedAt}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs transition-colors ${
                autoRefresh
                  ? 'border-[#A8F0D6]/45 bg-[#A8F0D6]/10 text-[#A8F0D6]'
                  : 'border-white/15 text-slate-400 hover:text-white'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  autoRefresh ? 'bg-[#A8F0D6]' : 'bg-slate-500'
                }`}
              />
              Auto-Refresh 30s
            </button>

            <button
              type="button"
              disabled={isLoading}
              onClick={() => void fetchSnapshot(false)}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-xs text-slate-200 hover:border-[#8FEAFF]/50 hover:text-[#8FEAFF] transition-colors disabled:opacity-45"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
              />
              Segarkan
            </button>
          </div>
        </header>

        {/* NOTIFIKASI TOAST & ERROR */}
        {toastMessage && (
          <div className="flex items-center gap-2.5 rounded-xl border border-[#A8F0D6]/35 bg-[#A8F0D6]/10 px-4 py-3 text-xs text-[#A8F0D6]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {fetchError && (
          <div className="flex items-center gap-2.5 rounded-xl border border-[#FF7A8A]/40 bg-[#FF7A8A]/10 px-4 py-3 text-xs text-[#FF7A8A]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{fetchError}</span>
          </div>
        )}

        {/* ZONA 1: REAL-TIME KPI STRIP (ANIMATED COUNTERS) */}
        <section
          aria-label="Ringkasan KPI Real-Time"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-white/10"
        >
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
              Total User OAuth
            </p>
            <p className="font-serif text-4xl text-white tabular-nums">
              <AnimatedCounter value={kpi.totalUsers} format="number" />
            </p>
            <p className="text-xs text-slate-400 tabular-nums">
              Google{' '}
              <strong className="text-slate-200">
                <AnimatedCounter
                  value={kpi.oauthBreakdown.google}
                  format="number"
                />
              </strong>{' '}
              · Apple{' '}
              <strong className="text-slate-200">
                <AnimatedCounter
                  value={kpi.oauthBreakdown.apple}
                  format="number"
                />
              </strong>
            </p>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
              PRO Aktif & Konversi
            </p>
            <p className="font-serif text-4xl text-[#A8F0D6] tabular-nums">
              <AnimatedCounter value={kpi.activeProUsers} format="number" />
            </p>
            <p className="text-xs text-slate-400 tabular-nums">
              Conversion Rate{' '}
              <strong className="text-[#A8F0D6]">
                <AnimatedCounter
                  value={kpi.conversionRatePct}
                  format="percent"
                  decimals={1}
                />
              </strong>{' '}
              (Free ke PRO)
            </p>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
              Pendapatan Terverifikasi
            </p>
            <p className="font-serif text-3xl text-[#F2C16B] tabular-nums pt-1">
              <AnimatedCounter value={kpi.revenue.idr} format="idr" />
            </p>
            <p className="text-xs text-slate-400 tabular-nums">
              USD{' '}
              <strong className="text-slate-200">
                <AnimatedCounter value={kpi.revenue.usd} format="usd" />
              </strong>{' '}
              · {kpi.paidTransactionsCount} transaksi PAID
            </p>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
              Kesehatan Webhook & Bayar
            </p>
            <p
              className={`font-serif text-4xl tabular-nums ${
                kpi.failedWebhooksCount > 0
                  ? 'text-[#FF7A8A]'
                  : 'text-[#A8F0D6]'
              }`}
            >
              <AnimatedCounter value={kpi.failedWebhooksCount} format="number" />
            </p>
            <p className="text-xs text-slate-400 tabular-nums">
              Webhook gagal · {kpi.failedTransactionsCount} pembayaran
              gagal/kadaluarsa
            </p>
          </div>
        </section>

        {/* ZONA 1.5: VISUAL ANALYTICS STRIP (2 INTERACTIVE DONUTS LINKED TO TABLE FILTERS) */}
        <section
          aria-label="Analitik Visual OAuth dan Konversi Tier"
          className="grid grid-cols-1 lg:grid-cols-2 gap-6"
        >
          <InteractiveDonutChart
            title="OAuth Provider Split"
            subtitle="Distribusi autentikasi Google vs Apple — klik segmen untuk memfilter tabel pengguna."
            segments={analytics.oauthSegments}
            defaultCenterLabel="Total OAuth"
            defaultCenterValue={kpi.totalUsers.toLocaleString('id-ID')}
            defaultCenterSublabel={
              analytics.applePrivateRelayCount > 0
                ? `${analytics.applePrivateRelayCount} Hide My Email`
                : 'Google & Apple'
            }
            selectedSegmentId={providerFilter === 'ALL' ? null : providerFilter}
            onSelectSegment={handleSelectOAuthSegment}
            footerHint={
              analytics.applePrivateRelayCount > 0
                ? `Rasio Apple Hide My Email: ${analytics.applePrivateRelayPct.toFixed(1).replace('.', ',')}% dari akun Apple (${analytics.applePrivateRelayCount} akun). Klik segmen untuk filter.`
                : 'Klik segmen Google atau Apple untuk menyaring direktori akun di bawah.'
            }
          />

          <InteractiveDonutChart
            title="Tier & Conversion Ring"
            subtitle="Perbandingan akun Free, PRO Aktif, dan PRO Expired — klik segmen untuk filter instan."
            segments={analytics.tierSegments}
            defaultCenterLabel="Konversi PRO"
            defaultCenterValue={`${kpi.conversionRatePct.toFixed(1).replace('.', ',')}%`}
            defaultCenterSublabel={`${kpi.activeProUsers} PRO aktif`}
            selectedSegmentId={selectedTierRingId}
            onSelectSegment={handleSelectTierSegment}
            footerHint={
              expiredOnlyFilter
                ? 'Filter aktif: menampilkan akun PRO Expired. Klik segmen lagi untuk reset.'
                : 'Klik segmen Free Tier, PRO Aktif, atau PRO Expired untuk memfilter daftar akun.'
            }
          />
        </section>

        {/* ZONA 2: TABEL USER GOOGLE & APPLE + FILTER + KONTROL MANUAL */}
        <section
          aria-label="Daftar Pengguna OAuth Google dan Apple"
          className="space-y-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl font-normal text-white">
                Direktori Pengguna (Google & Apple)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                Menampilkan {displayedUsers.length} dari {data.users.total}{' '}
                akun terdaftar
                {expiredOnlyFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setExpiredOnlyFilter(false);
                      setTierFilter('ALL');
                    }}
                    className="ml-2 text-[#F2C16B] underline underline-offset-4 hover:text-white transition-colors"
                  >
                    Filter: PRO Expired (Reset)
                  </button>
                )}
              </p>
            </div>

            {/* Kontrol Pencarian & Filter */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex items-center">
                <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-500" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Cari nama atau email..."
                  className="w-56 rounded-full border border-white/15 bg-[#16203A]/70 pl-9 pr-4 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-[#8FEAFF] focus:outline-none"
                />
              </div>

              {/* Filter Provider */}
              <div className="inline-flex rounded-full border border-white/10 bg-[#16203A]/60 p-0.5 text-xs">
                {(['ALL', 'google', 'apple'] as const).map((prov) => (
                  <button
                    key={prov}
                    type="button"
                    onClick={() => {
                      setProviderFilter(prov);
                      setPage(1);
                    }}
                    className={`rounded-full px-3 py-1 capitalize transition-colors whitespace-nowrap ${
                      providerFilter === prov
                        ? 'bg-[#8FEAFF]/15 text-[#8FEAFF]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {prov === 'ALL' ? 'Semua OAuth' : prov}
                  </button>
                ))}
              </div>

              {/* Filter Tier */}
              <div className="inline-flex rounded-full border border-white/10 bg-[#16203A]/60 p-0.5 text-xs">
                {(['ALL', 'FREE', 'PRO'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => {
                      setExpiredOnlyFilter(false);
                      setTierFilter(tier);
                      setPage(1);
                    }}
                    className={`rounded-full px-3 py-1 transition-colors whitespace-nowrap ${
                      !expiredOnlyFilter && tierFilter === tier
                        ? 'bg-[#A8F0D6]/15 text-[#A8F0D6]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tier === 'ALL' ? 'Semua Tier' : tier}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Tabel Borderless */}
          <div className="overflow-x-auto border-y border-white/10">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase tracking-[0.14em] text-slate-400">
                  <th className="py-3.5 pr-4 font-medium">Pengguna</th>
                  <th className="py-3.5 px-4 font-medium">Provider</th>
                  <th className="py-3.5 px-4 font-medium">Status Akses</th>
                  <th className="py-3.5 px-4 font-medium">Berlaku Hingga</th>
                  <th className="py-3.5 px-4 font-medium">Login Terakhir</th>
                  <th className="py-3.5 pl-4 text-right font-medium">
                    Kontrol Admin
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.08] text-sm">
                {displayedUsers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-12 text-center text-xs text-slate-500"
                    >
                      Tidak ada akun yang cocok dengan filter saat ini.
                    </td>
                  </tr>
                ) : (
                  displayedUsers.map((u, idx) => {
                    const isEffectivePro = u.effectiveTier === 'PRO';
                    const isExpiredPro = u.tier === 'PRO' && !isEffectivePro;
                    const avatar = getUserAvatarMeta(
                      u.full_name,
                      u.email,
                      u.oauth_provider,
                    );

                    return (
                      <motion.tr
                        key={`${u.id}-${providerFilter}-${tierFilter}-${expiredOnlyFilter ? 'exp' : 'all'}`}
                        initial={
                          prefersReducedMotion
                            ? { opacity: 1 }
                            : { opacity: 0, y: 6 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : {
                                duration: 0.24,
                                delay: Math.min(idx * 0.03, 0.24),
                                ease: [0.22, 1, 0.36, 1],
                              }
                        }
                        className="hover:bg-white/[0.025] transition-colors"
                      >
                        <td className="py-4 pr-4">
                          <div className="flex items-center gap-3">
                            <span
                              aria-hidden="true"
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold tracking-wide ring-1 ${avatar.bgClass} ${avatar.textClass} ${avatar.ringClass}`}
                            >
                              {avatar.initials}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="font-medium text-white truncate">
                                  {u.full_name || 'Pengguna Tanpa Nama'}
                                </p>
                                {u.role === 'ADMIN' && (
                                  <span className="rounded bg-[#8FEAFF]/15 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-[#8FEAFF]">
                                    ADMIN
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                <p className="text-xs text-slate-400 truncate">
                                  {u.email}
                                </p>
                                {u.is_private_relay && (
                                  <span className="rounded border border-[#F2C16B]/30 bg-[#F2C16B]/10 px-1.5 py-0.5 text-[10px] text-[#F2C16B]">
                                    Hide My Email
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-4 px-4">
                          <span className="inline-flex items-center whitespace-nowrap rounded-full border border-white/10 px-2.5 py-0.5 text-xs capitalize text-slate-300">
                            {u.oauth_provider}
                          </span>
                        </td>

                        <td className="py-4 px-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {u.is_suspended ? (
                              <span className="inline-flex items-center whitespace-nowrap shrink-0 rounded-full bg-[#FF7A8A]/15 px-2.5 py-0.5 text-xs font-medium text-[#FF7A8A]">
                                SUSPENDED
                              </span>
                            ) : isEffectivePro ? (
                              <span className="inline-flex items-center whitespace-nowrap shrink-0 rounded-full bg-[#A8F0D6]/15 px-2.5 py-0.5 text-xs font-medium text-[#A8F0D6]">
                                PRO AKTIF
                              </span>
                            ) : isExpiredPro ? (
                              <span className="inline-flex items-center whitespace-nowrap shrink-0 rounded-full bg-[#F2C16B]/15 px-2.5 py-0.5 text-xs font-medium text-[#F2C16B]">
                                PRO EXPIRED
                              </span>
                            ) : (
                              <span className="inline-flex items-center whitespace-nowrap shrink-0 rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-slate-300">
                                FREE
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-4 px-4 text-xs text-slate-300 tabular-nums whitespace-nowrap">
                          {formatDateTime(u.pro_expires_at)}
                        </td>

                        <td className="py-4 px-4 text-xs text-slate-400 tabular-nums whitespace-nowrap">
                          {formatDateTime(u.last_login_at)}
                        </td>

                        <td className="py-4 pl-4 text-right">
                          <div className="inline-flex items-center justify-end gap-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                openEntitlementModal(u, 'GRANT_PRO')
                              }
                              title="Berikan atau perpanjang PRO"
                              className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-full border border-[#A8F0D6]/40 px-3 py-1 text-xs text-[#A8F0D6] hover:bg-[#A8F0D6]/10 transition-colors"
                            >
                              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                              Grant PRO
                            </button>

                            {isEffectivePro && (
                              <button
                                type="button"
                                onClick={() =>
                                  openEntitlementModal(u, 'REVOKE_PRO')
                                }
                                title="Cabut akses PRO"
                                className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-full border border-[#F2C16B]/40 px-3 py-1 text-xs text-[#F2C16B] hover:bg-[#F2C16B]/10 transition-colors"
                              >
                                <ShieldOff className="h-3.5 w-3.5 shrink-0" />
                                Revoke
                              </button>
                            )}

                            {u.role !== 'ADMIN' && (
                              <button
                                type="button"
                                onClick={() =>
                                  openEntitlementModal(
                                    u,
                                    u.is_suspended ? 'UNSUSPEND' : 'SUSPEND',
                                  )
                                }
                                title={
                                  u.is_suspended
                                    ? 'Pulihkan akun'
                                    : 'Tangguhkan akun'
                                }
                                className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-full border px-3 py-1 text-xs transition-colors ${
                                  u.is_suspended
                                    ? 'border-[#8FEAFF]/40 text-[#8FEAFF] hover:bg-[#8FEAFF]/10'
                                    : 'border-[#FF7A8A]/40 text-[#FF7A8A] hover:bg-[#FF7A8A]/10'
                                }`}
                              >
                                {u.is_suspended ? (
                                  <>
                                    <UserCheck className="h-3.5 w-3.5 shrink-0" />
                                    Pulihkan
                                  </>
                                ) : (
                                  <>
                                    <Ban className="h-3.5 w-3.5 shrink-0" />
                                    Suspend
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Paginasi */}
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="tabular-nums">
              Halaman {page} dari {totalPages}
            </span>
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || isLoading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-full border border-white/15 px-3 py-1.5 hover:border-white/30 disabled:opacity-35"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={page >= totalPages || isLoading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-full border border-white/15 px-3 py-1.5 hover:border-white/30 disabled:opacity-35"
              >
                Berikutnya
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </section>

        {/* ZONA 3: LOG WEBHOOK GAGAL (PAYMENT GATEWAY MONITOR) */}
        <section
          aria-label="Log Webhook Pembayaran Gagal"
          className="space-y-5 pt-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-2xl font-normal text-white">
                Log Webhook Gagal (15 Terbaru)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Mencatat kegagalan pemrosesan callback Xendit, Midtrans, dan
                Stripe untuk tindak lanjut cepat.
              </p>
            </div>
            {data.failedWebhooks.length === 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#A8F0D6]/10 px-3.5 py-1 text-xs text-[#A8F0D6]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Zero Failed Webhooks
              </span>
            )}
          </div>

          {data.failedWebhooks.length > 0 && (
            <div className="divide-y divide-white/10 border-y border-white/10">
              {data.failedWebhooks.map((wh) => (
                <article
                  key={wh.id}
                  className="py-4 flex flex-col md:flex-row md:items-start md:justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs">
                      <span className="rounded bg-[#FF7A8A]/15 px-2 py-0.5 font-medium uppercase tracking-wider text-[#FF7A8A]">
                        {wh.gateway}
                      </span>
                      <span className="font-mono text-slate-200">
                        {wh.event_type}
                      </span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-400 tabular-nums">
                        {formatDateTime(wh.created_at)}
                      </span>
                    </div>

                    <p className="text-xs font-mono text-slate-400 break-all">
                      Event ID: {wh.external_event_id}
                    </p>

                    <p className="text-sm text-[#FF7A8A] leading-relaxed">
                      {wh.error_message ||
                        'Kesalahan tidak tercatat — periksa payload webhook di database.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCopyEventId(wh.external_event_id)}
                    className="inline-flex items-center gap-1.5 self-start rounded-full border border-white/15 px-3 py-1.5 text-xs text-slate-300 hover:border-[#8FEAFF]/50 hover:text-[#8FEAFF] shrink-0 transition-colors"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copiedId === wh.external_event_id
                      ? 'Tersalin'
                      : 'Salin Event ID'}
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Modal Konfirmasi Grant/Revoke PRO & Suspend */}
      <AdminEntitlementModal
        targetUser={modalUser}
        action={modalAction}
        isSubmitting={isMutating}
        errorMessage={mutationError}
        onClose={() => {
          setModalUser(null);
          setModalAction(null);
        }}
        onConfirm={handleConfirmEntitlement}
      />
    </div>
  );
}
