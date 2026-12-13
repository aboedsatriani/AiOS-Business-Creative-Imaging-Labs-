'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  computeFormulaDeterministicMath,
  formatIdrCompact,
  getMasterFormulaById,
  getSlowMovingItems,
} from '../data/masterFormulaRegistry';
import type {
  ActiveMissionJob,
  ActiveMissionRun,
  BoundContextPreviewItem,
  DeterministicSnapshot,
  FormulaInputField,
  MasterFormulaContract,
  MissionJobStatus,
  MissionSseEvent,
  ResolvedFormulaContract,
  StartMissionPayload,
  WorkspaceOperationalState,
} from '../types/formula-ui.types';
import { useWorkspaceData } from './WorkspaceDataProvider';

function mapFormulaInputsToCanonicalFields(
  formula: MasterFormulaContract,
  boundEntityId?: string,
): FormulaInputField[] {
  const fields: FormulaInputField[] = [];

  if (formula.contextBinding.entityType === 'catalog_item') {
    fields.push({
      key: '__entityId',
      label: formula.contextBinding.entityLabel || 'Pilih Produk Katalog',
      type: 'entity_picker',
      entity: 'catalog_item',
      default: boundEntityId,
    });
  } else if (formula.contextBinding.entityType === 'staff_member') {
    fields.push({
      key: '__entityId',
      label: formula.contextBinding.entityLabel || 'Pilih Anggota Tim',
      type: 'entity_picker',
      entity: 'staff_member',
      default: boundEntityId,
    });
  }

  for (const spec of formula.userInputs.slice(0, 3)) {
    if (
      (spec.type === 'select' || spec.type === 'segmented') &&
      spec.options
    ) {
      fields.push({
        key: spec.id,
        label: spec.label,
        type: 'select',
        options: spec.options,
        default: String(spec.defaultValue),
      });
    } else if (spec.type === 'toggle') {
      fields.push({
        key: spec.id,
        label: spec.label,
        type: 'boolean',
        helper: spec.helperText ?? 'Aktifkan dalam kalkulasi otomatis',
        default: Boolean(spec.defaultValue),
      });
    } else if (spec.type === 'number') {
      fields.push({
        key: spec.id,
        label: spec.label,
        type: 'number',
        suffix: spec.unit,
        min: spec.min,
        max: spec.max,
        step: spec.step,
        default: Number(spec.defaultValue),
      });
    } else {
      fields.push({
        key: spec.id,
        label: spec.label,
        type: 'text',
        placeholder: spec.helperText,
        default: String(spec.defaultValue),
      });
    }
  }

  return fields;
}

export function toResolvedFormulaContract(
  formula: MasterFormulaContract,
  state?: WorkspaceOperationalState,
  boundEntityId?: string,
): ResolvedFormulaContract {
  const slowItems = state ? getSlowMovingItems(state.catalogItems) : [];
  const boundContext: BoundContextPreviewItem[] = state
    ? [
        {
          label: 'Identitas & Brand DNA',
          value: `${state.brandDna.businessName} · ${state.brandDna.activeBranch}`,
          source: 'Brand DNA',
          tone: 'cyan',
        },
        {
          label: 'Saldo Kas & Margin',
          value: `${formatIdrCompact(state.cashBalance)} · ${state.monthlyNetMarginPct}%`,
          source: 'Vault Ledger',
          tone:
            state.monthlyNetMarginPct >= state.benchmarkMarginPct
              ? 'mint'
              : 'gold',
        },
        {
          label:
            formula.pillar === 'people'
              ? 'Kesiapan Tim & Payroll'
              : 'Sinyal Katalog Aktif',
          value:
            formula.pillar === 'people'
              ? `${state.staff.length} staf · Status ${state.payrollRun.status}`
              : `${slowItems.length} SKU mengendap · ${state.catalogItems.length} SKU`,
          source: formula.pillar === 'people' ? 'People Pulse' : 'Vault Katalog',
          tone:
            formula.pillar === 'people'
              ? 'gold'
              : slowItems.length > 0
                ? 'coral'
                : 'mint',
        },
      ]
    : [];

  const durationMatch = formula.estimatedDuration.match(/\d+/);
  const estimatedSeconds = durationMatch ? Number(durationMatch[0]) : 15;

  const isVisual =
    formula.outputAspectRatio === '1:1' ||
    formula.outputAspectRatio === '4:5' ||
    formula.outputAspectRatio === '9:16';

  return {
    formula_id: formula.id,
    version: '1.0.0',
    pillar: formula.pillar,
    trigger_button: {
      label: formula.title,
      subtitle: formula.outcomeSummary,
      category: `${formula.pillar.toUpperCase()} FORMULA`,
      estimated_seconds: estimatedSeconds,
      user_inputs: mapFormulaInputsToCanonicalFields(formula, boundEntityId),
    },
    bound_context_preview: boundContext,
    output_contract: {
      expected_media_slots: isVisual ? 2 : 0,
      expected_aspect_ratio:
        formula.outputAspectRatio === '1:1' ||
        formula.outputAspectRatio === '4:5' ||
        formula.outputAspectRatio === '9:16'
          ? formula.outputAspectRatio
          : '4:5',
    },
    outcome_summary: formula.outcomeSummary,
    estimated_duration: formula.estimatedDuration,
    output_aspect_ratio: formula.outputAspectRatio,
    data_sources: formula.dataSources,
  };
}

function mapRunPhaseToJobStatus(
  phase: ActiveMissionRun['phase'],
): MissionJobStatus {
  switch (phase) {
    case 'LOCKING_MATH':
      return 'DETERMINISTIC_LOCKED';
    case 'COMPILING':
      return 'COMPILING';
    case 'GENERATING':
    case 'RENDERING':
      return 'STREAMING';
    case 'COMPLETED':
      return 'COMPLETED';
    case 'FAILED':
      return 'FAILED';
  }
}

function mapRunToActiveJob(run: ActiveMissionRun): ActiveMissionJob {
  const formula = getMasterFormulaById(run.formulaId);
  const stageIndex =
    run.phase === 'LOCKING_MATH' || run.phase === 'COMPILING'
      ? 0
      : run.phase === 'GENERATING' || run.phase === 'RENDERING'
        ? run.progressPct >= 75
          ? 2
          : 1
        : 2;

  const cleanInputs: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(run.inputs ?? {})) {
    if (
      typeof v === 'string' ||
      typeof v === 'number' ||
      typeof v === 'boolean'
    ) {
      cleanInputs[k] = v;
    }
  }

  return {
    jobId: run.runId,
    idempotencyKey: `${run.formulaId}:${run.startedAt}`,
    formulaId: run.formulaId,
    formulaTitle: run.formulaLabel,
    pillar: run.pillar ?? formula?.pillar ?? 'studio',
    status: mapRunPhaseToJobStatus(run.phase),
    stageIndex,
    stageLabel: run.narrativeStage,
    progressPercent: run.progressPct,
    deterministicResult: run.deterministic
      ? {
          ...run.deterministic,
          summary: run.deterministic.summary ?? run.deterministic.headline,
          mathSteps:
            run.deterministic.mathSteps ??
            run.deterministic.formulaExpressionAudit
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean),
          metrics: run.deterministic.metrics.map((m, idx) => ({
            id: m.id ?? `m_${idx}`,
            label: m.label,
            valueFormatted: m.valueFormatted ?? m.value,
            tone: m.tone,
            benchmarkNote: m.benchmarkNote,
          })),
        }
      : {
          headline: run.formulaLabel,
          summary: run.narrativeStage,
          metrics: [],
          mathSteps: [],
        },
    streamedText: run.streamedPreview ?? '',
    outputBlocks: run.deliverables.map((d) => ({
      id: d.id,
      title: d.title,
      format:
        d.format ??
        (d.kind === 'image'
          ? 'visual'
          : d.kind === 'video'
            ? 'video'
            : d.kind === 'audio'
              ? 'audio'
              : 'copy'),
      content: d.content ?? d.textContent ?? '',
      aspectRatio: d.aspectRatio,
      metaLine: d.metaLine,
      previewImageUrl: d.previewImageUrl ?? d.signedUrl,
    })),
    inputs: cleanInputs,
    boundEntityId: run.boundEntityId,
    startedAt: run.startedAt,
    completedAt: run.completedAt,
    errorMessage: run.errorMessage,
    backgrounded: run.isMinimized,
    actionAppliedMessage: run.actionAppliedMessage,
  };
}

interface AsyncMissionContextValue {
  // Canonical BullMQ / SSE Store API
  runs: Record<string, ActiveMissionRun>;
  activeRunsList: ActiveMissionRun[];
  startFormulaRun: (payload: StartMissionPayload) => Promise<string | null>;
  minimizeMission: (runId: string) => void;
  restoreMission: (runId: string) => void;
  dismissMission: (runId: string) => void;
  getLatestRunForFormula: (formulaId: string) => ActiveMissionRun | undefined;

  // Unified Narrative Command Canvas bridge API (backed by `runs`)
  jobs: ActiveMissionJob[];
  activeFormulaId: string | null;
  activeBoundEntityId: string | undefined;
  activeJob: ActiveMissionJob | null;
  runningCount: number;
  openMission: (formulaId: string, boundEntityId?: string) => void;
  closeMission: () => void;
  sendToBackground: () => void;
  focusJob: (jobId: string) => void;
  dismissJob: (jobId: string) => void;
  startMission: {
    (payload: StartMissionPayload): Promise<string | null>;
    (
      formulaId: string,
      inputs: Record<string, string | number | boolean>,
      boundEntityId?: string,
    ): Promise<string | null>;
  };
  retryMission: (jobId: string) => Promise<void>;
  markActionApplied: (jobId: string, message: string) => void;
}

const AsyncMissionContext = createContext<AsyncMissionContextValue | null>(
  null,
);

export function AsyncMissionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { state } = useWorkspaceData();
  const [runs, setRuns] = useState<Record<string, ActiveMissionRun>>({});
  const [activeFormulaId, setActiveFormulaId] = useState<string | null>(null);
  const [activeBoundEntityId, setActiveBoundEntityId] = useState<
    string | undefined
  >(undefined);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);

  const streamsRef = useRef<Map<string, EventSource>>(new Map());

  const closeStream = useCallback((runId: string) => {
    const stream = streamsRef.current.get(runId);
    if (stream) {
      stream.close();
      streamsRef.current.delete(runId);
    }
  }, []);

  useEffect(() => {
    const streams = streamsRef.current;
    return () => {
      streams.forEach((es) => es.close());
      streams.clear();
    };
  }, []);

  const attachSseStream = useCallback(
    (runId: string, streamUrl?: string) => {
      closeStream(runId);
      const safeUrl =
        streamUrl && streamUrl.startsWith('/api/formulas/runs/')
          ? streamUrl
          : `/api/formulas/runs/${encodeURIComponent(runId)}/stream`;
      const es = new EventSource(safeUrl);
      streamsRef.current.set(runId, es);

      es.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data) as MissionSseEvent;

          setRuns((prev) => {
            const current = prev[runId];
            if (!current) return prev;

            if (parsed.type === 'stage') {
              return {
                ...prev,
                [runId]: {
                  ...current,
                  phase: parsed.phase,
                  narrativeStage: parsed.narrativeStage,
                  progressPct: Math.max(current.progressPct, parsed.progressPct),
                },
              };
            }

            if (parsed.type === 'chunk') {
              return {
                ...prev,
                [runId]: {
                  ...current,
                  phase: 'GENERATING',
                  streamedPreview: (current.streamedPreview ?? '') + parsed.text,
                  progressPct: Math.max(
                    current.progressPct,
                    parsed.progressPct ?? Math.min(92, current.progressPct + 1),
                  ),
                },
              };
            }

            if (parsed.type === 'deliverable') {
              const exists = current.deliverables.some(
                (d) => d.id === parsed.item.id,
              );
              return {
                ...prev,
                [runId]: {
                  ...current,
                  phase: 'GENERATING',
                  progressPct: Math.max(current.progressPct, parsed.progressPct),
                  deliverables: exists
                    ? current.deliverables.map((d) =>
                        d.id === parsed.item.id ? parsed.item : d,
                      )
                    : [...current.deliverables, parsed.item],
                },
              };
            }

            if (parsed.type === 'completed') {
              closeStream(runId);
              return {
                ...prev,
                [runId]: {
                  ...current,
                  phase: 'COMPLETED',
                  narrativeStage: parsed.narrativeStage,
                  progressPct: 100,
                  completedAt: parsed.completedAt ?? Date.now(),
                  deliverables: parsed.deliverables ?? current.deliverables,
                },
              };
            }

            if (parsed.type === 'failed') {
              closeStream(runId);
              return {
                ...prev,
                [runId]: {
                  ...current,
                  phase: 'FAILED',
                  narrativeStage:
                    'Eksekusi dihentikan dengan pemulihan otomatis.',
                  errorMessage: parsed.message,
                  autoRecovered: parsed.autoRecovered,
                },
              };
            }

            return prev;
          });
        } catch {
          // Abaikan heartbeat / komentar SSE non-JSON
        }
      };

      es.onerror = () => {
        setRuns((prev) => {
          const current = prev[runId];
          if (
            !current ||
            current.phase === 'COMPLETED' ||
            current.phase === 'FAILED'
          ) {
            closeStream(runId);
          }
          return prev;
        });
      };
    },
    [closeStream],
  );

  const startFormulaRun = useCallback(
    async ({
      formula,
      inputs,
      boundEntityId,
    }: StartMissionPayload): Promise<string | null> => {
      const tempId = `pending-${Date.now()}`;
      const resolvedEntityId =
        boundEntityId ??
        (typeof inputs.__entityId === 'string' && inputs.__entityId
          ? inputs.__entityId
          : undefined);

      const normalizedInputs: Record<string, string | number | boolean> = {};
      for (const [k, v] of Object.entries(inputs)) {
        if (k === '__entityId') continue;
        if (
          typeof v === 'string' ||
          typeof v === 'number' ||
          typeof v === 'boolean'
        ) {
          normalizedInputs[k] = v;
        }
      }

      // Stage 1 (0ms): Instant deterministic math lock from live workspace state
      const rawMath = computeFormulaDeterministicMath(
        formula.formula_id,
        normalizedInputs,
        state,
        resolvedEntityId,
      );
      const deterministicSnapshot: DeterministicSnapshot = {
        ...rawMath,
        metrics: rawMath.metrics.map((m) => ({
          ...m,
          value: m.valueFormatted,
        })),
        formulaExpressionAudit: rawMath.mathSteps
          .map((step, i) => `${i + 1}. ${step}`)
          .join('\n'),
      };

      const startedAt = Date.now();

      setRuns((prev) => ({
        ...prev,
        [tempId]: {
          runId: tempId,
          formulaId: formula.formula_id,
          formulaLabel: formula.trigger_button.label,
          pillar: formula.pillar,
          phase: 'LOCKING_MATH',
          narrativeStage: 'Menghitung & mengunci angka deterministik bisnis...',
          progressPct: 12,
          deterministic: deterministicSnapshot,
          deliverables: [],
          streamedPreview: '',
          inputs,
          boundEntityId: resolvedEntityId,
          isMinimized: false,
          startedAt,
        },
      }));

      setActiveFormulaId(formula.formula_id);
      setActiveBoundEntityId(resolvedEntityId);
      setActiveRunId(tempId);

      const boundItem = resolvedEntityId
        ? state.catalogItems.find((c) => c.id === resolvedEntityId)
        : undefined;
      const boundStaff = resolvedEntityId
        ? state.staff.find((s) => s.id === resolvedEntityId)
        : undefined;
      const boundEntitySummary = boundItem
        ? `SKU ${boundItem.sku} (${boundItem.name}), harga jual Rp${boundItem.sellingPrice.toLocaleString('id-ID')}, stok ${boundItem.stockUnits} unit (${boundItem.stockStatus})`
        : boundStaff
          ? `Staf ${boundStaff.name} (${boundStaff.role}, departemen ${boundStaff.department}), lembur ${boundStaff.overtimeHours} jam`
          : undefined;

      const slowMovingItems = getSlowMovingItems(state.catalogItems).map(
        (item) => ({
          id: item.id,
          name: item.name,
          priceIdr: item.sellingPrice,
          unitHpp:
            item.hppBreakdown.materials +
            item.hppBreakdown.packaging +
            item.hppBreakdown.overhead,
          stockQty: item.stockUnits,
          daysIdle: item.daysIdle,
        }),
      );

      const targetCatalogItem = boundItem ?? state.catalogItems[0];
      const workspaceContext = {
        workspaceId: state.brandDna.businessName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-'),
        minProfitMarginPct: Math.max(15, Math.min(40, state.benchmarkMarginPct)),
        slowMovingItems,
        selectedItem: targetCatalogItem
          ? {
              id: targetCatalogItem.id,
              name: targetCatalogItem.name,
              priceIdr: targetCatalogItem.sellingPrice,
              unitHpp: targetCatalogItem.hppBreakdown.materials,
              packagingCostIdr: targetCatalogItem.hppBreakdown.packaging,
            }
          : undefined,
      };

      try {
        const res = await fetch('/api/formulas/run', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': `${formula.formula_id}:${startedAt}`,
          },
          body: JSON.stringify({
            formulaId: formula.formula_id,
            version: formula.version,
            inputs: normalizedInputs,
            brandDna: state.brandDna,
            workspaceContext,
            deterministic: deterministicSnapshot,
            deterministicSummary: `${deterministicSnapshot.headline}. ${deterministicSnapshot.summary ?? ''}`,
            deterministicMetrics: deterministicSnapshot.metrics.map((m) => ({
              label: m.label,
              valueFormatted: m.value,
            })),
            boundEntitySummary,
          }),
        });

        const data = (await res.json()) as {
          runId?: string;
          streamUrl?: string;
          deterministic?: DeterministicSnapshot | null;
          isPureDeterministic?: boolean;
          immediateDeliverables?: ActiveMissionRun['deliverables'];
          code?: string;
          error?: string;
        };

        if (res.status === 403 && data.code === 'PRO_REQUIRED') {
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('cil:pro-required', {
                detail: {
                  formulaId: formula.formula_id,
                  formulaTitle: formula.trigger_button.label,
                  message:
                    data.error ??
                    'Fitur ini memerlukan ruang kerja PRO aktif.',
                },
              }),
            );
          }
          throw new Error(
            data.error ?? 'Fitur ini memerlukan ruang kerja PRO aktif.',
          );
        }

        if (!res.ok || !data.runId) {
          throw new Error(data.error ?? 'Gagal memulai eksekusi formula.');
        }

        const realRunId = data.runId;
        const finishedImmediately = Boolean(data.isPureDeterministic);

        setRuns((prev) => {
          const next = { ...prev };
          delete next[tempId];
          next[realRunId] = {
            runId: realRunId,
            formulaId: formula.formula_id,
            formulaLabel: formula.trigger_button.label,
            pillar: formula.pillar,
            phase: finishedImmediately ? 'COMPLETED' : 'COMPILING',
            narrativeStage: finishedImmediately
              ? 'Kalkulasi selesai dan siap ditinjau.'
              : 'Menyelaraskan Brand DNA & menyusun konteks formula...',
            progressPct: finishedImmediately ? 100 : 28,
            deterministic: data.deterministic ?? deterministicSnapshot,
            deliverables: data.immediateDeliverables ?? [],
            streamedPreview: '',
            inputs,
            boundEntityId: resolvedEntityId,
            isMinimized: false,
            startedAt,
            completedAt: finishedImmediately ? Date.now() : undefined,
          };
          return next;
        });

        setActiveRunId((curr) => (curr === tempId ? realRunId : curr));

        if (!finishedImmediately) {
          attachSseStream(realRunId, data.streamUrl);
        }

        return realRunId;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Gagal menghubungi server.';
        setRuns((prev) => ({
          ...prev,
          [tempId]: {
            ...prev[tempId],
            phase: 'FAILED',
            narrativeStage: 'Permintaan tidak dapat diproses.',
            errorMessage: msg,
            autoRecovered: true,
          },
        }));
        return null;
      }
    },
    [attachSseStream, state],
  );

  const startMission = useCallback(
    async (
      arg1: StartMissionPayload | string,
      inputs?: Record<string, string | number | boolean>,
      boundEntityId?: string,
    ): Promise<string | null> => {
      if (typeof arg1 !== 'string') {
        return startFormulaRun(arg1);
      }
      const formula = getMasterFormulaById(arg1);
      if (!formula) return null;
      return startFormulaRun({
        formula: toResolvedFormulaContract(formula, state, boundEntityId),
        inputs: inputs ?? {},
        boundEntityId,
      });
    },
    [startFormulaRun, state],
  );

  const minimizeMission = useCallback((runId: string) => {
    setRuns((prev) =>
      prev[runId]
        ? { ...prev, [runId]: { ...prev[runId], isMinimized: true } }
        : prev,
    );
  }, []);

  const restoreMission = useCallback((runId: string) => {
    setRuns((prev) => {
      const target = prev[runId];
      if (!target) return prev;
      setActiveFormulaId(target.formulaId);
      setActiveBoundEntityId(target.boundEntityId);
      setActiveRunId(target.runId);
      return { ...prev, [runId]: { ...target, isMinimized: false } };
    });
  }, []);

  const dismissMission = useCallback(
    (runId: string) => {
      closeStream(runId);
      setRuns((prev) => {
        const next = { ...prev };
        delete next[runId];
        return next;
      });
      setActiveRunId((curr) => (curr === runId ? null : curr));
    },
    [closeStream],
  );

  const activeRunsList = useMemo(
    () => Object.values(runs).sort((a, b) => b.startedAt - a.startedAt),
    [runs],
  );

  const getLatestRunForFormula = useCallback(
    (formulaId: string) =>
      activeRunsList.find((r) => r.formulaId === formulaId),
    [activeRunsList],
  );

  const openMission = useCallback((formulaId: string, boundEntityId?: string) => {
    setActiveFormulaId(formulaId);
    setActiveBoundEntityId(boundEntityId);

    setRuns((prev) => {
      const matching = Object.values(prev)
        .filter(
          (run) =>
            run.formulaId === formulaId &&
            (!boundEntityId || run.boundEntityId === boundEntityId),
        )
        .sort((a, b) => b.startedAt - a.startedAt)[0];

      if (matching) {
        setActiveRunId(matching.runId);
        return {
          ...prev,
          [matching.runId]: { ...matching, isMinimized: false },
        };
      }
      setActiveRunId(null);
      return prev;
    });
  }, []);

  const closeMission = useCallback(() => {
    setActiveFormulaId(null);
    setActiveBoundEntityId(undefined);
    setActiveRunId(null);
  }, []);

  const sendToBackground = useCallback(() => {
    if (activeRunId) {
      minimizeMission(activeRunId);
    }
    setActiveFormulaId(null);
    setActiveBoundEntityId(undefined);
    setActiveRunId(null);
  }, [activeRunId, minimizeMission]);

  const markActionApplied = useCallback((jobId: string, message: string) => {
    setRuns((prev) =>
      prev[jobId]
        ? { ...prev, [jobId]: { ...prev[jobId], actionAppliedMessage: message } }
        : prev,
    );
  }, []);

  const retryMission = useCallback(
    async (jobId: string) => {
      const target = runs[jobId];
      if (!target) return;
      const formula = getMasterFormulaById(target.formulaId);
      dismissMission(jobId);
      if (!formula) return;
      await startFormulaRun({
        formula: toResolvedFormulaContract(
          formula,
          state,
          target.boundEntityId,
        ),
        inputs: target.inputs ?? {},
        boundEntityId: target.boundEntityId,
      });
    },
    [dismissMission, runs, startFormulaRun, state],
  );

  const jobs = useMemo(
    () => activeRunsList.map(mapRunToActiveJob),
    [activeRunsList],
  );

  const runningCount = useMemo(
    () =>
      activeRunsList.filter(
        (r) =>
          r.phase === 'LOCKING_MATH' ||
          r.phase === 'COMPILING' ||
          r.phase === 'GENERATING' ||
          r.phase === 'RENDERING',
      ).length,
    [activeRunsList],
  );

  const activeJob = useMemo(() => {
    if (!activeRunId || !runs[activeRunId]) return null;
    return mapRunToActiveJob(runs[activeRunId]);
  }, [activeRunId, runs]);

  return (
    <AsyncMissionContext.Provider
      value={{
        runs,
        activeRunsList,
        startFormulaRun,
        minimizeMission,
        restoreMission,
        dismissMission,
        getLatestRunForFormula,
        jobs,
        activeFormulaId,
        activeBoundEntityId,
        activeJob,
        runningCount,
        openMission,
        closeMission,
        sendToBackground,
        focusJob: restoreMission,
        dismissJob: dismissMission,
        startMission,
        retryMission,
        markActionApplied,
      }}
    >
      {children}
    </AsyncMissionContext.Provider>
  );
}

export function useAsyncMission() {
  const ctx = useContext(AsyncMissionContext);
  if (!ctx) {
    throw new Error(
      'useAsyncMission wajib berada di dalam AsyncMissionProvider.',
    );
  }
  return ctx;
}
