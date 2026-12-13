'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  ChevronDown,
  Command,
  Compass,
  LogOut,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAsyncMission } from '../../providers/AsyncMissionProvider';
import type {
  AdaptiveNavItem,
  WorkspaceShellConfig,
} from '../../types/shell.types';
import { AppLink } from '../ui/AppLink';
import { LiveStatusBeacon } from '../ui/commercial/LiveStatusBeacon';

interface TopNavigationBarProps {
  config: WorkspaceShellConfig;
  navItems: AdaptiveNavItem[];
  onOpenCommandBar: () => void;
  onSelectBranch?: (branchId: string) => void;
  activePath?: string;
  onNavigate?: (href: string) => void;
  onOpenAccountDrawer?: () => void;
}

const EASE_CALM = [0.22, 1, 0.36, 1] as const;

function resolveNavIcon(key: string, href: string): LucideIcon {
  const token = `${key} ${href}`.toLowerCase();
  if (token.includes('pulse')) return Activity;
  if (token.includes('people')) return Users;
  if (token.includes('vault')) return Wallet;
  if (token.includes('studio')) return Sparkles;
  return Compass;
}

function resolveCurrentPath(): string {
  if (typeof window === 'undefined') return '/pulse';
  if (window.location.hash && window.location.hash.startsWith('#/')) {
    return window.location.hash.slice(1).split('?')[0] || '/pulse';
  }
  const path = window.location.pathname;
  return path === '/' ? '/pulse' : path;
}

export function TopNavigationBar({
  config,
  navItems,
  onOpenCommandBar,
  onSelectBranch,
  activePath,
  onNavigate,
  onOpenAccountDrawer,
}: TopNavigationBarProps) {
  const [detectedPath, setDetectedPath] = useState<string>(resolveCurrentPath);
  const { activeRunsList } = useAsyncMission();
  const prefersReducedMotion = useReducedMotion();

  const [branchMenuOpen, setBranchMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  useEffect(() => {
    const syncPath = () => setDetectedPath(resolveCurrentPath());
    window.addEventListener('popstate', syncPath);
    window.addEventListener('hashchange', syncPath);
    return () => {
      window.removeEventListener('popstate', syncPath);
      window.removeEventListener('hashchange', syncPath);
    };
  }, []);

  const pathname = activePath ?? detectedPath;

  const handleLinkClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    event.preventDefault();
    setBranchMenuOpen(false);
    setProfileMenuOpen(false);

    if (onNavigate) {
      onNavigate(href);
      return;
    }

    if (typeof window !== 'undefined') {
      if (window.location.pathname !== href) {
        window.history.pushState(null, '', href);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
      setDetectedPath(href);
    }
  };

  const runningJobsCount = activeRunsList.filter(
    (r) =>
      r.phase === 'LOCKING_MATH' ||
      r.phase === 'COMPILING' ||
      r.phase === 'GENERATING' ||
      r.phase === 'RENDERING',
  ).length;

  const isMultiBranch =
    config.subscriptionTier === 'SCALE' && (config.branches?.length ?? 0) > 1;

  const initials = config.user.name
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <header className="sticky top-0 z-30 w-full border-b border-white/[0.08] bg-[#10182D]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6 md:px-8">
        {/* KIRI: Identitas Workspace & Switcher Cabang */}
        <div className="relative flex min-w-0 items-center gap-2.5">
          {isMultiBranch ? (
            <button
              type="button"
              onClick={() => {
                setBranchMenuOpen((v) => !v);
                setProfileMenuOpen(false);
              }}
              className="group inline-flex min-w-0 items-center gap-2.5 rounded-xl border border-white/10 bg-[#16203A]/70 px-2.5 py-1.5 text-left transition-colors hover:border-[#8FEAFF]/35"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#A8F0D6]/25 to-[#8FEAFF]/15 border border-[#A8F0D6]/35 text-[11px] font-bold text-[#A8F0D6]">
                {config.workspaceName.slice(0, 1).toUpperCase()}
              </span>
              <span className="truncate text-sm font-semibold text-white transition-colors group-hover:text-[#8FEAFF]">
                {config.workspaceName}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            </button>
          ) : (
            <AppLink
              href="/pulse"
              onClick={(e) => handleLinkClick(e, '/pulse')}
              className="group inline-flex min-w-0 items-center gap-2.5"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#A8F0D6]/35 bg-gradient-to-br from-[#A8F0D6]/20 to-[#8FEAFF]/10 text-xs font-bold text-[#A8F0D6] shadow-[inset_0_1px_0_rgba(168,240,214,0.3)]">
                {config.workspaceName.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold leading-tight text-white transition-colors group-hover:text-[#8FEAFF]">
                  {config.workspaceName}
                </p>
                <p className="hidden truncate text-[10px] uppercase tracking-[0.14em] text-[#8DA0C1] lg:block">
                  {config.sectorLabel}
                </p>
              </div>
            </AppLink>
          )}

          {/* Dropdown Cabang */}
          <AnimatePresence>
            {branchMenuOpen && config.branches && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.18, ease: EASE_CALM }}
                className="absolute left-0 top-12 w-64 rounded-xl border border-white/10 bg-[#16203A]/95 p-2 shadow-2xl backdrop-blur-md"
              >
                <p className="px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] text-slate-400">
                  Pilih Cabang Aktif
                </p>
                {config.branches.map((branch) => (
                  <button
                    key={branch.id}
                    type="button"
                    onClick={() => {
                      setBranchMenuOpen(false);
                      onSelectBranch?.(branch.id);
                    }}
                    className="w-full rounded-lg px-3 py-2 text-left transition-colors hover:bg-white/[0.06]"
                  >
                    <p className="text-sm font-medium text-white">
                      {branch.name}
                    </p>
                    <p className="text-xs text-slate-400">{branch.city}</p>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* TENGAH: Icon-First Commercial Pill Nav (Pulse, People, Vault, Studio) */}
        <nav
          aria-label="Navigasi Ruang Utama"
          className="hidden items-center gap-1 rounded-full border border-white/10 bg-[#16203A]/75 p-1 md:flex"
        >
          {navItems.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = resolveNavIcon(item.key, item.href);

            return (
              <AppLink
                key={item.key}
                href={item.href}
                onClick={(e) => handleLinkClick(e, item.href)}
                className={`relative flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? 'text-white'
                    : 'text-[#9DB0CE] hover:text-white'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="nav-active-pill"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 420, damping: 32 }
                    }
                    className="absolute inset-0 rounded-full border border-[#8FEAFF]/35 bg-gradient-to-r from-[#A8F0D6]/20 via-[#8FEAFF]/16 to-[#8FEAFF]/10 shadow-[0_0_16px_rgba(143,234,255,0.16)]"
                  />
                )}
                <Icon
                  className={`relative z-10 h-3.5 w-3.5 shrink-0 transition-colors ${
                    isActive ? 'text-[#A8F0D6]' : 'text-[#8DA0C1]'
                  }`}
                  strokeWidth={2}
                />
                <span className="relative z-10 whitespace-nowrap">
                  {item.label}
                </span>

                {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                  <span className="relative z-10 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF7A8A]/20 px-1 text-[10px] font-semibold tabular-nums text-[#FF7A8A]">
                    {item.badgeCount}
                  </span>
                )}
              </AppLink>
            );
          })}
        </nav>

        {/* KANAN: Live AI Beacon + Commercial Cmd+K Bar + Profil */}
        <div className="flex shrink-0 items-center gap-2.5">
          {runningJobsCount > 0 && (
            <div
              title={`${runningJobsCount} formula sedang berjalan di latar belakang`}
              className="hidden sm:block"
            >
              <LiveStatusBeacon
                label={`${runningJobsCount} AI aktif`}
                tone="cyan"
                compact
              />
            </div>
          )}

          {/* Commercial Cmd+K Search Trigger */}
          <button
            type="button"
            onClick={onOpenCommandBar}
            aria-label="Buka Intent Command Bar (Cmd+K)"
            className="group inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#16203A]/85 px-3 py-1.5 text-xs text-[#A9B7D0] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-all hover:border-[#8FEAFF]/45 hover:bg-[#1B2848] hover:text-white"
          >
            <Search className="h-3.5 w-3.5 text-[#8FEAFF]" />
            <span className="hidden lg:inline">Cari formula, SKU, staf...</span>
            <span className="hidden sm:inline lg:hidden">Cari cepat...</span>
            <kbd className="inline-flex items-center gap-0.5 rounded-md border border-white/10 bg-[#10182D] px-1.5 py-0.5 font-sans text-[10px] font-medium text-[#C4D0E6]">
              <Command className="h-2.5 w-2.5" />K
            </kbd>
          </button>

          {/* Menu Profil */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileMenuOpen((v) => !v);
                setBranchMenuOpen(false);
              }}
              aria-label="Menu akun dan pengaturan"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-gradient-to-br from-[#1C2A4B] to-[#16203A] text-xs font-semibold text-[#A8F0D6] transition-all hover:border-[#A8F0D6]/50 hover:shadow-[0_0_16px_rgba(168,240,214,0.16)]"
            >
              {initials || 'U'}
            </button>

            <AnimatePresence>
              {profileMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.18, ease: EASE_CALM }}
                  className="absolute right-0 top-11 w-64 rounded-xl border border-white/10 bg-[#16203A]/95 p-2 shadow-2xl backdrop-blur-md"
                >
                  <div className="border-b border-white/10 px-3 py-2.5">
                    <p className="truncate text-sm font-semibold text-white">
                      {config.user.name}
                    </p>
                    <p className="truncate text-xs text-slate-400">
                      {config.user.email}
                    </p>
                    <p className="mt-1.5 text-[10px] font-medium uppercase tracking-[0.15em] text-[#F2C16B]">
                      {config.subscriptionTier} · {config.memberRole}
                    </p>
                  </div>

                  <div className="py-1">
                    <AppLink
                      href="/onboarding"
                      onClick={(e) => {
                        e.preventDefault();
                        setProfileMenuOpen(false);
                        if (typeof window !== 'undefined') {
                          window.history.pushState(null, '', '/onboarding');
                          window.dispatchEvent(new PopStateEvent('popstate'));
                        }
                      }}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 text-[#8FEAFF]" />
                      Diagnostic Onboarding &amp; DNA
                    </AppLink>
                    <AppLink
                      href="/pricing"
                      onClick={(e) => {
                        e.preventDefault();
                        setProfileMenuOpen(false);
                        if (typeof window !== 'undefined') {
                          window.history.pushState(null, '', '/pricing');
                          window.dispatchEvent(new PopStateEvent('popstate'));
                        }
                      }}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
                    >
                      <Settings className="h-3.5 w-3.5 text-[#A8F0D6]" />
                      Langganan &amp; Upgrade PRO
                    </AppLink>
                  </div>

                  <div className="border-t border-white/10 pt-1">
                    <AppLink
                      href="/api/auth/logout"
                      onClick={(e) => {
                        if (onOpenAccountDrawer) {
                          e.preventDefault();
                          setProfileMenuOpen(false);
                          onOpenAccountDrawer();
                          return;
                        }
                        handleLinkClick(e, '/api/auth/logout');
                      }}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-[#FF7A8A] transition-colors hover:bg-[#FF7A8A]/10"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Akun &amp; Keluar
                    </AppLink>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Navigasi Mobile: Compact Icon-First Strip */}
      <nav
        aria-label="Navigasi Mobile"
        className="flex items-center justify-around border-t border-white/[0.06] bg-[#10182D]/95 px-2 py-1.5 md:hidden"
      >
        {navItems.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = resolveNavIcon(item.key, item.href);

          return (
            <AppLink
              key={item.key}
              href={item.href}
              onClick={(e) => handleLinkClick(e, item.href)}
              className={`relative flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                isActive
                  ? 'bg-[#8FEAFF]/12 text-[#8FEAFF]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{item.label}</span>
              {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                <span className="h-1.5 w-1.5 rounded-full bg-[#FF7A8A]" />
              )}
            </AppLink>
          );
        })}
      </nav>
    </header>
  );
}
