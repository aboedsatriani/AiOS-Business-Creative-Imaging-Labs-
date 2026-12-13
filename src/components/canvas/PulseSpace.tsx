import React, { useMemo } from 'react';
import { buildPulseSnapshotFromWorkspace } from '../../app/(workspace)/pulse/page';
import { useWorkspaceData } from '../../providers/WorkspaceDataProvider';
import type { WorkspacePillar } from '../../types/formula-ui.types';
import { PulseCanvasClient } from '../pulse/PulseCanvasClient';

interface PulseSpaceProps {
  onNavigatePillar: (pillar: WorkspacePillar) => void;
}

export const PulseSpace: React.FC<PulseSpaceProps> = ({ onNavigatePillar }) => {
  const {
    state,
    pulseSignals,
    snoozeSignal,
    restoreSnoozedSignals,
    setMaturityStage,
  } = useWorkspaceData();

  const snapshot = useMemo(
    () => buildPulseSnapshotFromWorkspace(state, pulseSignals),
    [state, pulseSignals],
  );

  return (
    <PulseCanvasClient
      snapshot={snapshot}
      onNavigatePillar={onNavigatePillar}
      onSnoozeSignal={snoozeSignal}
      onRestoreSnoozedSignals={restoreSnoozedSignals}
      onDismissSetupGuide={() => setMaturityStage('RUNNING')}
    />
  );
};
