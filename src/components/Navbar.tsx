import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  ChevronDown,
  Coins,
  Film,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Menu,
  User,
  X,
} from 'lucide-react';
import { AppLink } from './ui/AppLink';
import { useFirebaseAuth } from '../contexts/FirebaseAuthContext';
import {
  STUDIO_ENGINE_NAV_ITEMS,
  StudioMode,
} from '../data/studioRegistry';

interface NavbarProps {
  activeMode: StudioMode;
  onSelectStudioMode: (mode: StudioMode) => void;
  onOpenStudio: () => void;
  onOpenAccountDrawer: () => void;
  onNavigateHome: () => void;
  onAnchorClick: (label: string, href: string) => void;
}

const ANCHOR_LINKS = [
  { label: 'Model Registry', href: '#model-registry' },
  { label: 'Teams & UMKM', href: '#workspace-teams' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'FAQ', href: '#faq' },
] as const;

function EngineIcon({ mode }: { mode: StudioMode }) {
  switch (mode) {
    case 'image':
      return <ImageIcon className="h-4 w-4 text-[#A8F0D6]" aria-hidden="true" />;
    case 'video':
      return <Film className="h-4 w-4 text-[#8FEAFF]" aria-hidden="true" />;
    case 'compare':
      return <Layers className="h-4 w-4 text-[#F2C16B]" aria-hidden="true" />;
    case 'upscale':
      return <Maximize2 className="h-4 w-4 text-[#A8F0D6]" aria-hidden="true" />;
  }
}

export function Navbar({
  activeMode,
  onSelectStudioMode,
  onOpenStudio,
  onOpenAccountDrawer,
  onNavigateHome,
  onAnchorClick,
}: NavbarProps) {
  const { firebaseUser, userProfile } = useFirebaseAuth();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 18);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsDropdownOpen(false);
        setIsMobileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleEnginePick = (mode: StudioMode) => {
    onSelectStudioMode(mode);
    setIsDropdownOpen(false);
    setIsMobileMenuOpen(false);
  };

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-colors duration-200 ${
        isScrolled || isMobileMenuOpen
          ? 'bg-[#10182D]/85 backdrop-blur-xl border-b border-[rgba(168,240,214,0.12)]'
          : 'bg-transparent border-b border-transparent'
      }`}
    >
      <div className="mx-auto flex h-16 sm:h-[72px] max-w-[1280px] items-center justify-between gap-6 px-5 sm:px-8">
        {/* Left: Editorial Brand Mark */}
        <AppLink
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            onNavigateHome();
            setIsMobileMenuOpen(false);
          }}
          className="group flex flex-col justify-center shrink-0 whitespace-nowrap focus-visible:rounded-md"
        >
          <span className="font-display-editorial text-[21px] sm:text-[24px] font-semibold leading-none text-[#F4F7FB] tracking-[-0.02em] transition-colors group-hover:text-[#A8F0D6]">
            Creative Imaging Labs™
          </span>
          <span className="mt-1 text-[10.5px] font-medium tracking-[0.06em] text-[#A8B5CF] leading-none">
            AI Production Studio
          </span>
        </AppLink>

        {/* Center: Studio & Engines Dropdown + Editorial Anchor Links */}
        <nav
          aria-label="Navigasi utama"
          className="hidden lg:flex items-center gap-6 xl:gap-7"
        >
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setIsDropdownOpen((prev) => !prev)}
              aria-expanded={isDropdownOpen}
              aria-haspopup="menu"
              aria-controls="studio-engines-menu"
              className="inline-flex items-center gap-1.5 py-2 text-sm font-medium text-[#A8B5CF] hover:text-[#F4F7FB] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Studio &amp; Engines</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-150 ${
                  isDropdownOpen ? 'rotate-180 text-[#A8F0D6]' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            <AnimatePresence>
              {isDropdownOpen && (
                <motion.div
                  id="studio-engines-menu"
                  role="menu"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute left-0 top-full mt-2.5 w-[356px] rounded-2xl bg-[#15203B]/95 p-2 backdrop-blur-2xl border border-[rgba(168,240,214,0.14)] shadow-[0_24px_60px_-18px_rgba(4,9,22,0.85)]"
                >
                  <div className="flex flex-col gap-0.5">
                    {STUDIO_ENGINE_NAV_ITEMS.map((item) => {
                      const isSelected = activeMode === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="menuitem"
                          onClick={() => handleEnginePick(item.id)}
                          className={`group flex w-full items-start gap-3 rounded-xl px-3.5 py-3 text-left transition-colors duration-150 cursor-pointer ${
                            isSelected
                              ? 'bg-[#1B294A] text-[#F4F7FB]'
                              : 'hover:bg-[#1B294A]/70 text-[#F4F7FB]'
                          }`}
                        >
                          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#10182D]/80 border border-[rgba(168,240,214,0.10)]">
                            <EngineIcon mode={item.id} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-2 text-[13.5px] font-semibold text-[#F4F7FB]">
                              <span>{item.title}</span>
                              {isSelected && (
                                <span className="text-[11px] font-medium text-[#A8F0D6]">
                                  Aktif
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 block text-xs leading-relaxed text-[#A8B5CF]">
                              {item.description}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-1.5 border-t border-[rgba(168,240,214,0.10)] pt-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsDropdownOpen(false);
                        onAnchorClick('Production Workbench', '#production-engine');
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-medium text-[#A8F0D6] hover:bg-[#1B294A]/70 transition-colors cursor-pointer"
                    >
                      <span>Production Workbench (0 Kredit)</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {ANCHOR_LINKS.map((link) => (
            <AppLink
              key={link.href}
              href={link.href}
              onClick={() => onAnchorClick(link.label, link.href)}
              className="py-2 text-sm font-medium text-[#A8B5CF] hover:text-[#F4F7FB] transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              {link.label}
            </AppLink>
          ))}
        </nav>

        {/* Right: Account / Sign in + Mint Pastel Primary CTA */}
        <div className="hidden lg:flex items-center gap-4 shrink-0">
          {firebaseUser ? (
            <button
              type="button"
              onClick={onOpenAccountDrawer}
              data-testid="navbar-account-btn"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[rgba(168,240,214,0.18)] bg-[#15203B]/75 px-3.5 py-1.5 text-xs font-medium text-[#F4F7FB] hover:border-[rgba(168,240,214,0.38)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Coins className="h-3.5 w-3.5 text-[#F2C16B]" aria-hidden="true" />
              <span className="tabular-nums font-semibold text-[#F2C16B]">
                {userProfile?.credit_balance ?? 0} cr
              </span>
              <span aria-hidden="true" className="text-[#6F7F9E]">
                ·
              </span>
              <span className="max-w-[110px] truncate text-[#A8B5CF]">
                {userProfile?.full_name || firebaseUser.displayName || 'Akun'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAccountDrawer}
              data-testid="navbar-signin-btn"
              className="inline-flex items-center gap-1.5 px-2 py-2 text-sm font-medium text-[#A8B5CF] hover:text-[#F4F7FB] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <User className="h-4 w-4 text-[#A8F0D6]" aria-hidden="true" />
              <span>Masuk</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenStudio}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#A8F0D6] hover:bg-[#8FEAFF] px-5 py-2.5 text-sm font-semibold text-[#10182D] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Buka Studio</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mobile Hamburger Button */}
        <button
          type="button"
          onClick={() => setIsMobileMenuOpen((prev) => !prev)}
          aria-expanded={isMobileMenuOpen}
          aria-controls="mobile-navigation-drawer"
          aria-label={isMobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
          className="flex h-11 w-11 items-center justify-center rounded-xl text-[#F4F7FB] hover:bg-[#15203B]/80 transition-colors lg:hidden cursor-pointer"
        >
          {isMobileMenuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Responsive Mobile Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            id="mobile-navigation-drawer"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="lg:hidden border-t border-[rgba(168,240,214,0.12)] bg-[#10182D]/96 backdrop-blur-2xl"
          >
            <div className="mx-auto max-w-[1280px] px-5 pt-4 pb-6 space-y-5">
              <div>
                <p className="px-2 pb-2 text-xs font-medium text-[#6F7F9E]">
                  Studio &amp; Engines
                </p>
                <div className="grid grid-cols-1 gap-1">
                  {STUDIO_ENGINE_NAV_ITEMS.map((item) => {
                    const isSelected = activeMode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleEnginePick(item.id)}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left min-h-[48px] transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#15203B] text-[#F4F7FB]'
                            : 'text-[#A8B5CF] hover:bg-[#15203B]/60 hover:text-[#F4F7FB]'
                        }`}
                      >
                        <EngineIcon mode={item.id} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-[#F4F7FB]">
                            {item.title}
                          </span>
                          <span className="block text-xs text-[#A8B5CF] truncate">
                            {item.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-[rgba(168,240,214,0.10)] pt-4 flex flex-col gap-1">
                {ANCHOR_LINKS.map((link) => (
                  <AppLink
                    key={link.href}
                    href={link.href}
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      onAnchorClick(link.label, link.href);
                    }}
                    className="flex min-h-[44px] items-center rounded-xl px-3 text-sm font-medium text-[#A8B5CF] hover:bg-[#15203B]/60 hover:text-[#F4F7FB] transition-colors"
                  >
                    {link.label}
                  </AppLink>
                ))}
              </div>

              <div className="border-t border-[rgba(168,240,214,0.10)] pt-4 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onOpenAccountDrawer();
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[rgba(168,240,214,0.18)] px-5 text-sm font-medium text-[#F4F7FB] hover:bg-[#15203B] transition-colors cursor-pointer"
                >
                  {firebaseUser ? (
                    <>
                      <Coins className="h-4 w-4 text-[#F2C16B]" aria-hidden="true" />
                      <span className="tabular-nums font-semibold text-[#F2C16B]">
                        {userProfile?.credit_balance ?? 0} cr
                      </span>
                      <span>· Akun &amp; Ledger</span>
                    </>
                  ) : (
                    <span>Masuk</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onOpenStudio();
                  }}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[#A8F0D6] hover:bg-[#8FEAFF] px-5 text-sm font-semibold text-[#10182D] transition-colors cursor-pointer"
                >
                  <span>Buka Studio</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
