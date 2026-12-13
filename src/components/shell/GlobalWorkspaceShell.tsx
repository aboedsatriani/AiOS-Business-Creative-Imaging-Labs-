'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AsyncFloatingPill } from '../mission/AsyncFloatingPill';
import {
  filterCommandItemsByAccess,
  resolveAdaptiveNavItems,
} from '../../engine/ui/adaptive-navigation';
import { AsyncMissionProvider } from '../../providers/AsyncMissionProvider';
import type {
  CommandPaletteItem,
  WorkspaceRhythmKey,
  WorkspaceShellConfig,
} from '../../types/shell.types';
import { IntentCommandBar } from './IntentCommandBar';
import { TopNavigationBar } from './TopNavigationBar';

interface GlobalWorkspaceShellProps {
  config: WorkspaceShellConfig;
  commandCatalog: CommandPaletteItem[];
  navBadges?: Partial<Record<WorkspaceRhythmKey, number>>;
  activePath?: string;
  onNavigate?: (href: string) => void;
  onSelectBranch?: (branchId: string) => void;
  onOpenAccountDrawer?: () => void;
  children: React.ReactNode;
}

export function GlobalWorkspaceShell({
  config,
  commandCatalog,
  navBadges,
  activePath,
  onNavigate,
  onSelectBranch,
  onOpenAccountDrawer,
  children,
}: GlobalWorkspaceShellProps) {
  const [commandOpen, setCommandOpen] = useState(false);

  const navItems = useMemo(
    () => resolveAdaptiveNavItems(config, navBadges),
    [config, navBadges],
  );

  const allowedCommands = useMemo(
    () => filterCommandItemsByAccess(commandCatalog, config),
    [commandCatalog, config],
  );

  // Listener Global Cmd+K (Mac) dan Ctrl+K (Windows/Linux)
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

  return (
    <AsyncMissionProvider>
      <div className="min-h-screen bg-[#10182D] text-slate-100 antialiased selection:bg-[#8FEAFF]/25 selection:text-white">
        <TopNavigationBar
          config={config}
          navItems={navItems}
          onOpenCommandBar={() => setCommandOpen(true)}
          onSelectBranch={onSelectBranch}
          activePath={activePath}
          onNavigate={onNavigate}
          onOpenAccountDrawer={onOpenAccountDrawer}
        />

        <main className="pb-24">{children}</main>

        <IntentCommandBar
          isOpen={commandOpen}
          items={allowedCommands}
          onClose={() => setCommandOpen(false)}
          onNavigate={onNavigate}
        />

        <AsyncFloatingPill />
      </div>
    </AsyncMissionProvider>
  );
}
