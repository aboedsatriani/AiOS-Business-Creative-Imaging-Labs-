import React, { useCallback, useEffect, useState } from 'react';
import { useAsyncMission } from '../../providers/AsyncMissionProvider';
import { useWorkspaceData } from '../../providers/WorkspaceDataProvider';
import type { WorkspacePillar } from '../../types/formula-ui.types';
import { ContextualSlideDrawer } from '../mission/ContextualSlideDrawer';
import { UnifiedMissionCanvas } from '../mission/UnifiedMissionCanvas';
import { PeopleSpace } from './PeopleSpace';
import { PulseSpace } from './PulseSpace';
import { StudioSpace } from './StudioSpace';
import { VaultSpace } from './VaultSpace';

interface NarrativeCommandShellProps {
  onOpenCoreAccount: () => void;
  onOpenClassicShowcase: () => void;
}

function parsePillarFromLocation(): WorkspacePillar | null {
  if (typeof window === 'undefined') return null;
  const raw =
    window.location.hash && window.location.hash !== '#'
      ? window.location.hash.replace(/^#\/?/, '')
      : window.location.pathname.replace(/^\/+/, '');
  const clean = raw.split('?')[0]?.trim().toLowerCase();
  if (
    clean === 'pulse' ||
    clean === 'people' ||
    clean === 'vault' ||
    clean === 'studio'
  ) {
    return clean;
  }
  return null;
}

function parseMissionFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const hashMatch = window.location.hash.match(
    /^#\/mission\/([a-zA-Z0-9._-]+)/,
  );
  if (hashMatch?.[1]) return decodeURIComponent(hashMatch[1]);
  const pathMatch = window.location.pathname.match(
    /^\/mission\/([a-zA-Z0-9._%-]+)/,
  );
  if (pathMatch?.[1]) return decodeURIComponent(pathMatch[1]);
  return null;
}

export const NarrativeCommandShell: React.FC<NarrativeCommandShellProps> = ({
  onOpenClassicShowcase,
}) => {
  const { state, syncStatusMessage } = useWorkspaceData();
  const { activeFormulaId, openMission, closeMission } = useAsyncMission();

  const [activePillar, setActivePillar] = useState<WorkspacePillar>(() => {
    return parsePillarFromLocation() ?? 'pulse';
  });

  // Sync direct /pulse, /people, /vault, /studio, /mission/:formulaId, or hash routes
  useEffect(() => {
    const syncFromLocation = () => {
      const missionId = parseMissionFromLocation();
      if (missionId) {
        openMission(missionId);
        return;
      }
      const pillar = parsePillarFromLocation();
      closeMission();
      if (pillar) {
        setActivePillar(pillar);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    syncFromLocation();
    window.addEventListener('hashchange', syncFromLocation);
    window.addEventListener('popstate', syncFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncFromLocation);
      window.removeEventListener('popstate', syncFromLocation);
    };
  }, [openMission, closeMission]);

  // Auto-guard if preset switches to SOLOPRENEUR while on People
  useEffect(() => {
    if (state.preset === 'SOLOPRENEUR' && activePillar === 'people') {
      setActivePillar('pulse');
    }
  }, [state.preset, activePillar]);

  const handleSelectPillar = useCallback(
    (pillar: WorkspacePillar) => {
      if (activeFormulaId) {
        closeMission();
      }
      setActivePillar(pillar);
      if (typeof window !== 'undefined') {
        window.history.pushState(null, '', `/${pillar}`);
        window.dispatchEvent(new PopStateEvent('popstate'));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [activeFormulaId, closeMission],
  );

  return (
    <div className="w-full bg-[#10182D] text-[#F4F7FC]">
      {syncStatusMessage && (
        <div className="mx-auto max-w-[1180px] px-5 pt-4 sm:px-8">
          <p className="text-xs text-[#F2C16B]">{syncStatusMessage}</p>
        </div>
      )}

      {activeFormulaId ? (
        <UnifiedMissionCanvas />
      ) : activePillar === 'pulse' ? (
        <PulseSpace onNavigatePillar={handleSelectPillar} />
      ) : activePillar === 'people' && state.preset !== 'SOLOPRENEUR' ? (
        <PeopleSpace />
      ) : activePillar === 'vault' ? (
        <VaultSpace />
      ) : (
        <StudioSpace onOpenClassicShowcase={onOpenClassicShowcase} />
      )}

      <ContextualSlideDrawer />
    </div>
  );
};
