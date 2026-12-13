import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Building2,
  ChevronDown,
  Command,
  CreditCard,
  Layers,
  LogIn,
  LogOut,
  SlidersHorizontal,
} from 'lucide-react';
import { useFirebaseAuth } from '../../contexts/FirebaseAuthContext';
import { useAsyncMission } from '../../providers/AsyncMissionProvider';
import { useWorkspaceData } from '../../providers/WorkspaceDataProvider';
import type {
  PackagePreset,
  WorkspacePillar,
} from '../../types/formula-ui.types';

interface NarrativeTopBarProps {
  activePillar: WorkspacePillar;
  onSelectPillar: (pillar: WorkspacePillar) => void;
  onOpenIntentBar: () => void;
  onOpenCoreAccount: () => void;
  onOpenClassicShowcase: () => void;
}

const PRESET_OPTIONS: Array<{
  id: PackagePreset;
  label: string;
  desc: string;
}> = [
  {
    id: 'SOLOPRENEUR',
    label: 'Solopreneur',
    desc: 'Fokus kas & studio (People disembunyikan)',
  },
  {
    id: 'GROWTH',
    label: 'Growth UMKM',
    desc: '4 pilar lengkap + payroll tim',
  },
  {
    id: 'SCALE',
    label: 'Scale Multi-Cabang',
    desc: '4 pilar + switcher cabang aktif',
  },
];

export const NarrativeTopBar: React.FC<NarrativeTopBarProps> = ({
  activePillar,
  onSelectPillar,
  onOpenIntentBar,
  onOpenCoreAccount,
  onOpenClassicShowcase,
}) => {
  const { firebaseUser: user, signInWithGoogle, signOutUser } = useFirebaseAuth();
  const {
    state,
    setPackagePreset,
    setActiveBranch,
    setMaturityStage,
  } = useWorkspaceData();
  const { activeFormulaId, closeMission } = useAsyncMission();

  const [menuOpen, setMenuOpen] = useState(false);
  const [branchMenuOpen, setBranchMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const branchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      if (branchRef.current && !branchRef.current.contains(e.target as Node)) {
        setBranchMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const visibleTabs: Array<{ id: WorkspacePillar; label: string }> = [
    { id: 'pulse', label: 'Pulse' },
    ...(state.preset === 'SOLOPRENEUR'
      ? []
      : [{ id: 'people' as const, label: 'People' }]),
    { id: 'vault', label: 'Vault' },
    { id: 'studio', label: 'Studio' },
  ];

  const handleTabClick = (pillar: WorkspacePillar) => {
    if (activeFormulaId) {
      closeMission();
    }
    onSelectPillar(pillar);
  };

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-[#A8F0D6]/10 bg-[#10182D]/90 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between gap-4 px-5 sm:px-8">
        {/* Left: Workspace identity + optional Scale Branch Switcher */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => handleTabClick('pulse')}
            className="truncate text-left focus:outline-none"
          >
            <span className="font-display text-lg font-medium tracking-tight text-[#F4F7FC] sm:text-xl">
              {state.brandDna.businessName}
            </span>
          </button>

          {state.preset === 'SCALE' && (
            <div ref={branchRef} className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setBranchMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#A8F0D6]/14 px-2.5 py-1 text-xs text-[#A5B4CF] transition-colors hover:border-[#A8F0D6]/30 hover:text-[#F4F7FC]"
              >
                <Building2 className="h-3.5 w-3.5 text-[#8FEAFF]" />
                <span className="max-w-[140px] truncate">
                  {state.brandDna.activeBranch}
                </span>
                <ChevronDown className="h-3 w-3" />
              </button>

              <AnimatePresence>
                {branchMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.12 }}
                    className="absolute left-0 top-full z-50 mt-2 w-56 rounded-xl border border-[#A8F0D6]/15 bg-[#16203A] p-1.5 shadow-2xl"
                  >
                    {state.brandDna.branches.map((branch) => {
                      const active = branch === state.brandDna.activeBranch;
                      return (
                        <button
                          key={branch}
                          type="button"
                          onClick={() => {
                            setActiveBranch(branch);
                            setBranchMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                            active
                              ? 'bg-[#10182D] font-medium text-[#A8F0D6]'
                              : 'text-[#D6E1F5] hover:bg-[#10182D]/60'
                          }`}
                        >
                          <span>{branch}</span>
                          {active && <span className="text-[10px]">Aktif</span>}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* Center: Clean text-only rhythm tabs with luminous underline */}
        <nav
          aria-label="Ruang Utama Workspace"
          className="flex h-full items-center gap-5 sm:gap-8"
        >
          {visibleTabs.map((tab) => {
            const isActive = !activeFormulaId && activePillar === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabClick(tab.id)}
                className={`relative flex h-full items-center text-sm font-medium transition-colors ${
                  isActive
                    ? 'text-[#F4F7FC]'
                    : 'text-[#6F82A6] hover:text-[#D6E1F5]'
                }`}
              >
                <span>{tab.label}</span>
                {isActive && (
                  <motion.span
                    layoutId="narrative-active-tab-line"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#A8F0D6] shadow-[0_0_12px_rgba(168,240,214,0.65)]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Intent Bar trigger (Cmd+K), Workspace Menu */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onOpenIntentBar}
            aria-label="Buka Intent Bar"
            className="inline-flex items-center gap-2 rounded-lg border border-[#A8F0D6]/14 bg-[#16203A]/70 px-2.5 py-1.5 text-xs text-[#A5B4CF] transition-colors hover:border-[#8FEAFF]/40 hover:text-[#F4F7FC]"
          >
            <Command className="h-3.5 w-3.5 text-[#8FEAFF]" />
            <span className="hidden md:inline">Perintah</span>
            <kbd className="hidden rounded bg-[#10182D] px-1.5 py-0.5 font-mono text-[10px] text-[#6F82A6] sm:inline">
              ⌘K
            </kbd>
          </button>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Pengaturan Workspace"
              className="inline-flex items-center gap-2 rounded-lg border border-[#A8F0D6]/14 px-2.5 py-1.5 text-xs text-[#D6E1F5] transition-colors hover:border-[#A8F0D6]/35 hover:bg-[#16203A]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#A8F0D6]" />
              <span className="hidden lg:inline">
                {user?.displayName?.split(' ')[0] || state.preset}
              </span>
            </button>

            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.14 }}
                  className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-xl border border-[#A8F0D6]/16 bg-[#16203A] p-3 text-xs shadow-2xl"
                >
                  <div className="border-b border-[#A8F0D6]/10 pb-3">
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#6F82A6]">
                      Package Preset
                    </p>
                    <div className="mt-2 space-y-1">
                      {PRESET_OPTIONS.map((opt) => {
                        const selected = state.preset === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setPackagePreset(opt.id);
                              if (
                                opt.id === 'SOLOPRENEUR' &&
                                activePillar === 'people'
                              ) {
                                onSelectPillar('pulse');
                              }
                            }}
                            className={`flex w-full flex-col rounded-lg px-2.5 py-2 text-left transition-colors ${
                              selected
                                ? 'bg-[#10182D] text-[#A8F0D6]'
                                : 'text-[#D6E1F5] hover:bg-[#10182D]/60'
                            }`}
                          >
                            <span className="font-medium">{opt.label}</span>
                            <span className="text-[11px] text-[#6F82A6]">
                              {opt.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="border-b border-[#A8F0D6]/10 py-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[#A5B4CF]">Mode Panduan Awal</span>
                      <button
                        type="button"
                        onClick={() =>
                          setMaturityStage(
                            state.maturityStage === 'SETUP'
                              ? 'RUNNING'
                              : 'SETUP',
                          )
                        }
                        className="font-medium text-[#8FEAFF] hover:text-[#A8F0D6]"
                      >
                        {state.maturityStage === 'SETUP' ? 'Aktif' : 'Ringkas'}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenCoreAccount();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[#D6E1F5] hover:bg-[#10182D]"
                    >
                      <CreditCard className="h-3.5 w-3.5 text-[#F2C16B]" />
                      <span>Akun &amp; Kredit Studio</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenClassicShowcase();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[#D6E1F5] hover:bg-[#10182D]"
                    >
                      <Layers className="h-3.5 w-3.5 text-[#8FEAFF]" />
                      <span>Workbench Multi-Model &amp; Showcase</span>
                    </button>

                    {user ? (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          void signOutUser();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[#FF7A8A] hover:bg-[#10182D]"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Keluar ({user.email})</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          void signInWithGoogle();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[#A8F0D6] hover:bg-[#10182D]"
                      >
                        <LogIn className="h-3.5 w-3.5" />
                        <span>Masuk Google (Sinkron Cloud)</span>
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
};
