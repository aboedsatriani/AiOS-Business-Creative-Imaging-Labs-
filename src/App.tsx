import { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { VisualProofUpscaler } from './components/VisualProofUpscaler';
import { ModelRegistrySection } from './components/ModelRegistrySection';
import { DualBucketPricingSection } from './components/DualBucketPricingSection';
import { FaqAccordionSection } from './components/FaqAccordionSection';
import { EditorialFooter } from './components/EditorialFooter';
import { SeoToolLandingPage } from './components/SeoToolLandingPage';
import { CoreWorkspaceDrawer } from './components/CoreWorkspaceDrawer';
import { ProductionEngineWorkbench } from './components/ProductionEngineWorkbench';
import { NarrativeCommandShell } from './components/canvas/NarrativeCommandShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FirebaseAuthProvider } from './contexts/FirebaseAuthContext';
import { WorkspaceDataProvider } from './providers/WorkspaceDataProvider';
import WorkspaceLayout from './app/(workspace)/layout';
import AdminMonitoringPage from './app/admin/monitoring/page';
import OnboardingPage from './app/onboarding/page';
import PricingPage from './app/pricing/page';
import CheckoutSuccessPage from './app/checkout/success/page';
import { UpgradeProModal } from './components/billing/UpgradeProModal';
import { StudioMode } from './data/studioRegistry';
import {
  AppHashRoute,
  buildToolHash,
  parseHashRoute,
} from './utils/phase3Helpers';

type StandalonePageRoute =
  | 'admin-monitoring'
  | 'onboarding'
  | 'pricing'
  | 'checkout-success'
  | null;

function resolveStandalonePageRoute(): StandalonePageRoute {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase().split('?')[0];

  if (
    path === '/admin/monitoring' ||
    path.startsWith('/admin/monitoring/') ||
    hash === '#/admin/monitoring' ||
    hash.startsWith('#/admin/monitoring/')
  ) {
    return 'admin-monitoring';
  }
  if (
    path === '/onboarding' ||
    path.startsWith('/onboarding/') ||
    hash === '#/onboarding'
  ) {
    return 'onboarding';
  }
  if (
    path === '/pricing' ||
    path.startsWith('/pricing/') ||
    hash === '#/pricing'
  ) {
    return 'pricing';
  }
  if (
    path === '/checkout/success' ||
    path.startsWith('/checkout/success/') ||
    hash === '#/checkout/success'
  ) {
    return 'checkout-success';
  }
  return null;
}

function isClassicShowcaseHash(hash: string): boolean {
  const clean = hash.trim().toLowerCase();
  return (
    clean.startsWith('#/showcase') ||
    clean === '#action-console' ||
    clean === '#model-registry' ||
    clean === '#pricing' ||
    clean === '#faq'
  );
}

export default function App() {
  const [route, setRoute] = useState<AppHashRoute>(() =>
    typeof window !== 'undefined'
      ? parseHashRoute(window.location.hash)
      : { view: 'home' },
  );
  const [showClassicShowcase, setShowClassicShowcase] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? isClassicShowcaseHash(window.location.hash)
      : false,
  );
  const [standaloneRoute, setStandaloneRoute] = useState<StandalonePageRoute>(
    () => resolveStandalonePageRoute(),
  );
  const [activeMode, setActiveMode] = useState<StudioMode>('image');
  const [navNotice, setNavNotice] = useState<string | null>(null);
  const [isWorkspaceDrawerOpen, setIsWorkspaceDrawerOpen] = useState(false);
  const [upgradeModalState, setUpgradeModalState] = useState<{
    open: boolean;
    message: string | null;
  }>({ open: false, message: null });
  const promptInputRef = useRef<HTMLTextAreaElement | null>(null);
  const pendingScrollTargetRef = useRef<string | null>(null);

  const navigateAppPath = useCallback((targetPath: string) => {
    if (typeof window === 'undefined') return;
    const clean = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
    window.history.pushState(null, '', clean);
    window.dispatchEvent(new PopStateEvent('popstate'));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleRequireAuth = useCallback((redirectIntent: string) => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('redirect_intent', redirectIntent);
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    }
    setIsWorkspaceDrawerOpen(true);
  }, []);

  const scrollToHomeSection = useCallback(
    (sectionId: string, focusPrompt = false) => {
      if (sectionId === 'top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const targetEl = document.getElementById(sectionId);
      if (targetEl) {
        targetEl.scrollIntoView({
          behavior: 'smooth',
          block: sectionId === 'action-console' ? 'center' : 'start',
        });
      }
      if (focusPrompt) {
        window.setTimeout(() => {
          promptInputRef.current?.focus();
        }, 260);
      }
    },
    [],
  );

  // Sync route on browser Back/Forward, pathname pushState, and hash changes
  useEffect(() => {
    const handleLocationChange = () => {
      setStandaloneRoute(resolveStandalonePageRoute());
      const hash = window.location.hash;
      const next = parseHashRoute(hash);
      setRoute(next);
      if (next.view === 'tool') {
        setShowClassicShowcase(true);
      } else if (isClassicShowcaseHash(hash)) {
        setShowClassicShowcase(true);
        if (next.anchorId) {
          pendingScrollTargetRef.current = next.anchorId;
        }
      } else if (
        hash === '' ||
        hash === '#/' ||
        /^#\/(pulse|people|vault|studio|mission\/)/i.test(hash)
      ) {
        setShowClassicShowcase(false);
      }
    };
    window.addEventListener('hashchange', handleLocationChange);
    window.addEventListener('popstate', handleLocationChange);
    return () => {
      window.removeEventListener('hashchange', handleLocationChange);
      window.removeEventListener('popstate', handleLocationChange);
    };
  }, []);

  // Global listener for HTTP 403 PRO_REQUIRED paywall trigger
  useEffect(() => {
    const onProRequired = (event: Event) => {
      const detail = (event as CustomEvent<{ message?: string }>).detail;
      setUpgradeModalState({
        open: true,
        message:
          detail?.message ??
          'Fitur ini memerlukan paket PRO aktif untuk membuka kapasitas penuh workspace.',
      });
    };
    window.addEventListener('cil:pro-required', onProRequired);
    return () => window.removeEventListener('cil:pro-required', onProRequired);
  }, []);

  // Execute pending cross-route scroll after Classic Showcase mounts
  useEffect(() => {
    if (!showClassicShowcase || route.view !== 'home') {
      return;
    }
    const targetId = pendingScrollTargetRef.current;
    if (!targetId) {
      return;
    }
    pendingScrollTargetRef.current = null;
    const focusPrompt = targetId === 'action-console';
    const rafId = window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        scrollToHomeSection(targetId, focusPrompt);
      }, 40);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [route, showClassicShowcase, scrollToHomeSection]);

  const navigateToHomeSection = useCallback(
    (sectionId = 'top', focusPrompt = false) => {
      setNavNotice(null);
      setShowClassicShowcase(true);
      if (route.view === 'home') {
        scrollToHomeSection(sectionId, focusPrompt);
        return;
      }
      pendingScrollTargetRef.current = sectionId;
      window.location.hash = '#/showcase';
    },
    [route.view, scrollToHomeSection],
  );

  const navigateToTool = useCallback((slug: string) => {
    setNavNotice(null);
    setShowClassicShowcase(true);
    const targetHash = buildToolHash(slug);
    if (window.location.hash === targetHash) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.location.hash = targetHash;
  }, []);

  const openClassicShowcase = useCallback(() => {
    setShowClassicShowcase(true);
    if (typeof window !== 'undefined') {
      window.location.hash = '#/showcase';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const returnToNarrativeCanvas = useCallback(() => {
    setShowClassicShowcase(false);
    if (typeof window !== 'undefined') {
      window.location.hash = '#/pulse';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleSelectStudioMode = (mode: StudioMode) => {
    setActiveMode(mode);
    navigateToHomeSection('action-console', true);
  };

  const handleOpenStudio = () => {
    navigateToHomeSection('action-console', true);
  };

  const handleAnchorClick = (label: string, href: string) => {
    if (label === 'Masuk' || href === '/masuk') {
      setIsWorkspaceDrawerOpen(true);
      return;
    }

    if (href.startsWith('#')) {
      const sectionId = href.slice(1);
      navigateToHomeSection(sectionId);
    }
  };

  const isToolRoute = route.view === 'tool';

  if (standaloneRoute === 'admin-monitoring') {
    return (
      <ErrorBoundary>
        <MotionConfig reducedMotion="user">
          <AdminMonitoringPage />
        </MotionConfig>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <FirebaseAuthProvider>
        <WorkspaceDataProvider>
          <MotionConfig reducedMotion="user">
            {standaloneRoute === 'onboarding' ? (
              <OnboardingPage onCompleted={(to) => navigateAppPath(to)} />
            ) : standaloneRoute === 'pricing' ? (
              <PricingPage
                onNavigate={navigateAppPath}
                onRequireAuth={handleRequireAuth}
              />
            ) : standaloneRoute === 'checkout-success' ? (
              <CheckoutSuccessPage onNavigate={navigateAppPath} />
            ) : (
              <WorkspaceLayout
                showShellChrome={!showClassicShowcase && !isToolRoute}
                onOpenAccountDrawer={() => setIsWorkspaceDrawerOpen(true)}
              >
                {!showClassicShowcase && !isToolRoute ? (
                  <NarrativeCommandShell
                    onOpenCoreAccount={() => setIsWorkspaceDrawerOpen(true)}
                    onOpenClassicShowcase={openClassicShowcase}
                  />
                ) : (
                  <div className="min-h-screen w-full flex flex-col">
                    <div className="border-b border-[#A8F0D6]/14 bg-[#16203A] px-5 py-2 text-xs text-[#D6E1F5]">
                      <div className="mx-auto flex max-w-7xl items-center justify-between">
                        <button
                          type="button"
                          onClick={returnToNarrativeCanvas}
                          className="inline-flex items-center gap-2 font-medium text-[#A8F0D6] transition-colors hover:text-[#8FEAFF]"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                          <span>Kembali ke Narrative Command Canvas (Pulse · People · Vault · Studio)</span>
                        </button>
                        <span className="hidden text-[#6F82A6] sm:inline">
                          Creative Imaging Labs™ Multi-Engine Showcase
                        </span>
                      </div>
                    </div>

                    <Navbar
                      activeMode={activeMode}
                      onSelectStudioMode={handleSelectStudioMode}
                      onOpenStudio={handleOpenStudio}
                      onOpenAccountDrawer={() => setIsWorkspaceDrawerOpen(true)}
                      onNavigateHome={() => navigateToHomeSection('top')}
                      onAnchorClick={handleAnchorClick}
                    />

                    <div className="flex-1">
                      {isToolRoute ? (
                        <SeoToolLandingPage
                          tool={route.tool}
                          onNavigateHome={() => navigateToHomeSection('top')}
                          onNavigateHomeSection={(sectionId) =>
                            navigateToHomeSection(sectionId)
                          }
                          onNavigateTool={navigateToTool}
                        />
                      ) : (
                        <>
                          <HeroSection
                            activeMode={activeMode}
                            onModeChange={setActiveMode}
                            promptInputRef={promptInputRef}
                            navNotice={navNotice}
                            onDismissNavNotice={() => setNavNotice(null)}
                          />
                          <VisualProofUpscaler
                            onSelectMode={handleSelectStudioMode}
                          />
                          <ProductionEngineWorkbench
                            onSelectMode={handleSelectStudioMode}
                          />
                          <ModelRegistrySection
                            onNavigateTool={navigateToTool}
                          />
                          <DualBucketPricingSection />
                          <FaqAccordionSection />
                        </>
                      )}
                    </div>

                    <EditorialFooter
                      onNavigateHomeSection={(sectionId) =>
                        navigateToHomeSection(sectionId)
                      }
                      onNavigateTool={navigateToTool}
                    />
                  </div>
                )}
              </WorkspaceLayout>
            )}

            <CoreWorkspaceDrawer
              isOpen={isWorkspaceDrawerOpen}
              onClose={() => setIsWorkspaceDrawerOpen(false)}
            />

            <UpgradeProModal
              isOpen={upgradeModalState.open}
              reasonMessage={upgradeModalState.message}
              onClose={() => setUpgradeModalState({ open: false, message: null })}
              onNavigate={navigateAppPath}
              onRequireAuth={handleRequireAuth}
            />
          </MotionConfig>
        </WorkspaceDataProvider>
      </FirebaseAuthProvider>
    </ErrorBoundary>
  );
}
