'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';
import { useAsyncMission } from '../../providers/AsyncMissionProvider';

export function AsyncFloatingPill() {
  const { activeRunsList, restoreMission, dismissMission } = useAsyncMission();
  const [expanded, setExpanded] = useState(false);

  const visibleRuns = activeRunsList.filter(
    (r) => r.isMinimized || r.phase === 'COMPLETED' || r.phase === 'FAILED',
  );

  if (visibleRuns.length === 0) return null;

  const runningCount = visibleRuns.filter(
    (r) =>
      r.phase === 'LOCKING_MATH' ||
      r.phase === 'COMPILING' ||
      r.phase === 'GENERATING' ||
      r.phase === 'RENDERING',
  ).length;
  const latest = visibleRuns[0];

  const handleJump = (runId: string, formulaId: string) => {
    restoreMission(runId);
    setExpanded(false);
    if (typeof window !== 'undefined') {
      const targetHash = `#/mission/${encodeURIComponent(formulaId)}`;
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="w-80 space-y-3 rounded-2xl border border-white/10 bg-[#16203A]/95 p-4 shadow-2xl backdrop-blur-xl"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                Aktivitas Mesin ({visibleRuns.length})
              </span>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-label="Tutup daftar aktivitas mesin"
                className="text-slate-500 transition-colors hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-72 space-y-2 overflow-y-auto">
              {visibleRuns.map((run) => (
                <div
                  key={run.runId}
                  className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] px-3 py-2.5 transition-colors hover:bg-white/[0.06]"
                >
                  <button
                    type="button"
                    onClick={() => handleJump(run.runId, run.formulaId)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-sm font-medium text-white">
                      {run.formulaLabel}
                    </p>
                    <p className="truncate text-xs text-slate-400">
                      {run.narrativeStage}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => dismissMission(run.runId)}
                    aria-label="Tutup notifikasi"
                    className="p-1 text-slate-500 transition-colors hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Primary Floating Pill */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex items-center gap-3 rounded-full border border-white/15 bg-[#16203A]/95 px-5 py-3 shadow-2xl backdrop-blur-xl transition-all hover:border-[#8FEAFF]/40"
      >
        {runningCount > 0 ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin text-[#8FEAFF]" />
            <span className="tabular-nums text-sm font-medium text-white">
              {runningCount} proses berjalan · {latest.progressPct}%
            </span>
          </>
        ) : latest.phase === 'FAILED' ? (
          <>
            <AlertCircle className="h-4 w-4 text-[#FF7A8A]" />
            <span className="text-sm font-medium text-[#FF7A8A]">
              1 proses perlu ditinjau
            </span>
          </>
        ) : (
          <>
            <CheckCircle2 className="h-4 w-4 text-[#A8F0D6]" />
            <span className="text-sm font-medium text-[#A8F0D6]">
              {latest.formulaLabel} selesai
            </span>
          </>
        )}
      </button>
    </div>
  );
}
