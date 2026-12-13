'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Download,
  Minimize2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  formatIdr,
  getCatalogItemMarginPct,
  getMasterFormulaById,
  STUDIO_GENERATED_IMAGES,
} from '../../data/masterFormulaRegistry';
import {
  toResolvedFormulaContract,
  useAsyncMission,
} from '../../providers/AsyncMissionProvider';
import { useWorkspaceData } from '../../providers/WorkspaceDataProvider';
import type {
  EntityPickerOption,
  FormulaOutputActionType,
  ResolvedFormulaContract,
  SemanticTone,
  StudioAssetFormat,
} from '../../types/formula-ui.types';
import { DynamicFormulaInputs } from './DynamicFormulaInputs';

export interface UnifiedMissionCanvasProps {
  formula?: ResolvedFormulaContract;
  entities?: Record<string, EntityPickerOption[]>;
  returnHref?: string;
}

const EASE_CALM = [0.22, 1, 0.36, 1] as const;

const TONE_TEXT: Record<SemanticTone, string> = {
  mint: 'text-[#A8F0D6]',
  healthy: 'text-[#A8F0D6]',
  cyan: 'text-[#8FEAFF]',
  ai: 'text-[#8FEAFF]',
  gold: 'text-[#F2C16B]',
  growth: 'text-[#F2C16B]',
  coral: 'text-[#FF7A8A]',
  alert: 'text-[#FF7A8A]',
  neutral: 'text-slate-100',
};

const ASPECT_CLASS: Record<'1:1' | '4:5' | '9:16', string> = {
  '1:1': 'aspect-square',
  '4:5': 'aspect-[4/5]',
  '9:16': 'aspect-[9/16]',
};

function getSafeAspectClass(
  ratio?: string,
  fallback: '1:1' | '4:5' | '9:16' = '4:5',
): string {
  if (ratio === '1:1' || ratio === '4:5' || ratio === '9:16') {
    return ASPECT_CLASS[ratio];
  }
  return ASPECT_CLASS[fallback];
}

function mapFormulaToStudioFormat(formulaId: string): StudioAssetFormat {
  if (formulaId.includes('image')) return 'Visual';
  if (formulaId.includes('video')) return 'Video';
  if (formulaId.includes('jingle') || formulaId.includes('audio')) return 'Audio';
  return 'Copy & Kalender';
}

export function UnifiedMissionCanvas({
  formula: propFormula,
  entities: propEntities,
  returnHref = '#/pulse',
}: UnifiedMissionCanvasProps) {
  const {
    state,
    updateCatalogPrice,
    updatePayrollStatus,
    saveStudioAsset,
  } = useWorkspaceData();
  const {
    activeFormulaId,
    activeBoundEntityId,
    startMission,
    minimizeMission,
    closeMission,
    getLatestRunForFormula,
    markActionApplied,
  } = useAsyncMission();

  const masterFormula = useMemo(() => {
    const id = propFormula?.formula_id ?? activeFormulaId;
    return id ? getMasterFormulaById(id) : undefined;
  }, [propFormula?.formula_id, activeFormulaId]);

  const formula = useMemo<ResolvedFormulaContract | undefined>(() => {
    if (propFormula) return propFormula;
    if (!masterFormula) return undefined;
    return toResolvedFormulaContract(masterFormula, state, activeBoundEntityId);
  }, [propFormula, masterFormula, state, activeBoundEntityId]);

  const entities = useMemo<Record<string, EntityPickerOption[]>>(() => {
    if (propEntities) return propEntities;
    return {
      catalog_item: state.catalogItems.map((item) => ({
        id: item.id,
        title: item.name,
        meta: `${item.sku} · ${formatIdr(item.sellingPrice)} · Margin ${getCatalogItemMarginPct(item)}% · ${item.stockUnits} unit (${item.stockStatus})`,
      })),
      staff_member: state.staff.map((member) => ({
        id: member.id,
        title: member.name,
        meta: `${member.role} · ${member.department} · Skor ${member.productivityScore}/100 · ${member.overtimeHours} jam lembur`,
      })),
    };
  }, [propEntities, state.catalogItems, state.staff]);

  const initialValues = useMemo(() => {
    if (!formula) return {};
    const acc: Record<string, unknown> = {};
    for (const field of formula.trigger_button.user_inputs) {
      if ('default' in field && field.default !== undefined) {
        acc[field.key] = field.default;
      } else if (field.type === 'entity_picker') {
        acc[field.key] =
          activeBoundEntityId ?? entities[field.entity]?.[0]?.id ?? '';
      }
    }
    return acc;
  }, [formula, entities, activeBoundEntityId]);

  const [values, setValues] = useState<Record<string, unknown>>(initialValues);
  const [showMathAudit, setShowMathAudit] = useState(false);

  useEffect(() => {
    setValues(initialValues);
    setShowMathAudit(false);
  }, [formula?.formula_id, activeBoundEntityId]);

  if (!formula) return null;

  const activeRun = getLatestRunForFormula(formula.formula_id);
  const isRunning =
    activeRun?.phase === 'LOCKING_MATH' ||
    activeRun?.phase === 'COMPILING' ||
    activeRun?.phase === 'GENERATING' ||
    activeRun?.phase === 'RENDERING';

  const handleFieldChange = (key: string, val: unknown) => {
    setValues((prev) => ({ ...prev, [key]: val }));
  };

  const handleExecute = async () => {
    const entityId =
      typeof values.__entityId === 'string' && values.__entityId
        ? values.__entityId
        : activeBoundEntityId;
    await startMission({ formula, inputs: values, boundEntityId: entityId });
  };

  const navigateBack = () => {
    closeMission();
    if (typeof window !== 'undefined') {
      const targetPath = returnHref
        ? returnHref.startsWith('#/')
          ? returnHref.slice(1)
          : returnHref.startsWith('/')
            ? returnHref
            : `/${returnHref}`
        : '/pulse';
      window.history.pushState(null, '', targetPath);
    }
  };

  const handleContinueInBackground = () => {
    if (activeRun) {
      minimizeMission(activeRun.runId);
    }
    navigateBack();
  };

  const handleDownloadBrief = () => {
    const det = activeRun?.deterministic;
    const textBlocks = (activeRun?.deliverables ?? [])
      .map((d) => `## ${d.title}\n\n${d.textContent ?? d.content}`)
      .join('\n\n---\n\n');
    const content = [
      `# ${formula.trigger_button.label}`,
      `Workspace: ${state.brandDna.businessName} (${state.brandDna.activeBranch})`,
      det ? `Ringkasan Deterministik: ${det.headline}` : '',
      '',
      ...(det?.metrics ?? []).map((m) => `- ${m.label}: ${m.value}`),
      '',
      textBlocks || activeRun?.streamedPreview || '',
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${formula.formula_id.replace(/\./g, '-')}-brief.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOutputAction = (actionType: FormulaOutputActionType) => {
    if (!activeRun) return;
    const det = activeRun.deterministic;

    if (actionType === 'APPLY_CATALOG_PRICE' && det?.recommendedCatalogPrice) {
      const rec = det.recommendedCatalogPrice;
      updateCatalogPrice(rec.itemId, rec.recommendedPrice);
      markActionApplied(
        activeRun.runId,
        `Harga ${rec.itemName} diperbarui menjadi ${formatIdr(rec.recommendedPrice)} di Vault & Pulse.`,
      );
      return;
    }

    if (actionType === 'POST_PAYROLL_TO_VAULT') {
      const breakdown = det?.payrollBreakdown ?? [];
      const totalNetPay = breakdown.reduce((s, r) => s + r.netPay, 0);
      const totalOvertimePay = breakdown.reduce((s, r) => s + r.overtimePay, 0);

      if (state.payrollRun.status === 'DRAFT') {
        updatePayrollStatus('APPROVED', { totalNetPay, totalOvertimePay });
        markActionApplied(
          activeRun.runId,
          'Siklus payroll disetujui (APPROVED). Klik sekali lagi untuk posting final ke Buku Kas Vault.',
        );
      } else if (state.payrollRun.status === 'APPROVED') {
        updatePayrollStatus('POSTED', { totalNetPay, totalOvertimePay });
        markActionApplied(
          activeRun.runId,
          `Payroll ${formatIdr(totalNetPay)} terkunci (POSTED) dan tercatat otomatis di Buku Kas Vault.`,
        );
      }
      return;
    }

    if (
      actionType === 'SAVE_STUDIO_ASSET' ||
      actionType === 'CREATE_PROMO_CAMPAIGN'
    ) {
      const combinedBody =
        activeRun.deliverables
          .map((d) => `${d.title}\n${d.textContent ?? d.content}`)
          .join('\n\n') ||
        activeRun.streamedPreview ||
        det?.summary ||
        formula.trigger_button.subtitle;

      const boundItem = activeRun.boundEntityId
        ? state.catalogItems.find((i) => i.id === activeRun.boundEntityId)
        : undefined;

      const format = mapFormulaToStudioFormat(formula.formula_id);
      const previewImage =
        boundItem?.thumbnailUrl ??
        (format === 'Visual' ? STUDIO_GENERATED_IMAGES.amberSerum : undefined);

      saveStudioAsset({
        campaignName:
          formula.formula_id === 'growth.clearance_promo_campaign'
            ? 'Kampanye Cuci Gudang Aman Margin'
            : `${formula.trigger_button.label} · ${state.brandDna.activeBranch}`,
        title: activeRun.deliverables[0]?.title || formula.trigger_button.label,
        format,
        aspectRatio:
          formula.output_aspect_ratio === 'document'
            ? 'Dokumen'
            : formula.output_aspect_ratio,
        summary: det?.headline || formula.trigger_button.subtitle,
        contentBody: combinedBody,
        imageUrl: previewImage,
        formulaId: formula.formula_id,
      });

      markActionApplied(
        activeRun.runId,
        'Hasil misi tersimpan ke Galeri Aset Studio.',
      );
      return;
    }

    if (actionType === 'DOWNLOAD_REPORT') {
      handleDownloadBrief();
      return;
    }

    if (actionType === 'CREATE_VARIATION') {
      void handleExecute();
    }
  };

  const expectedSlots = formula.output_contract.expected_media_slots ?? 0;
  const aspectRatio = formula.output_contract.expected_aspect_ratio ?? '4:5';
  const visualDeliverables = (activeRun?.deliverables ?? []).filter(
    (d) => d.kind === 'image' || d.kind === 'video',
  );
  const textAndAudioDeliverables = (activeRun?.deliverables ?? []).filter(
    (d) => d.kind !== 'image' && d.kind !== 'video',
  );
  const remainingShimmers = Math.max(
    0,
    expectedSlots - visualDeliverables.length,
  );

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE_CALM }}
      className="mx-auto w-full max-w-[1140px] px-6 py-10 md:py-14 text-slate-100"
    >
      {/* Back navigation */}
      <div className="mb-8 flex items-center justify-between">
        <button
          type="button"
          onClick={navigateBack}
          className="inline-flex items-center gap-2 text-xs text-slate-400 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Kembali ke Kanvas</span>
        </button>
        <span className="text-xs text-slate-500 tabular-nums">
          {formula.data_sources[0]}
        </span>
      </div>

      {/* Header Editorial */}
      <header className="max-w-[780px] space-y-3">
        <p className="text-xs tracking-[0.18em] uppercase text-[#8FEAFF]">
          {formula.trigger_button.category} · v{formula.version}
        </p>
        <h1 className="font-display text-4xl md:text-5xl font-normal tracking-tight text-white [text-wrap:balance]">
          {formula.trigger_button.label}
        </h1>
        <p className="text-base text-slate-400 leading-relaxed">
          {formula.trigger_button.subtitle}
        </p>
      </header>

      {/* Hairline Divider */}
      <div className="my-10 h-px w-full bg-white/10" />

      {/* Konteks Terkunci (Live Data Binding dari Business DNA & DB) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
        {formula.bound_context_preview.map((ctx) => (
          <div key={ctx.label} className="space-y-1">
            <p className="text-xs uppercase tracking-[0.14em] text-slate-500">
              {ctx.label}
            </p>
            <p
              className={`text-lg font-medium tabular-nums ${
                TONE_TEXT[ctx.tone ?? 'neutral']
              }`}
            >
              {ctx.value}
            </p>
            <p className="text-xs text-slate-500">
              Tersambung otomatis · {ctx.source}
            </p>
          </div>
        ))}
      </div>

      {/* Dua Kolom Lapang: Kontrol Manusiawi (Kiri) + Kanvas Hasil Hidup (Kanan) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-14 items-start">
        {/* Kolom Input Dinamis */}
        <div className="lg:col-span-5 space-y-10">
          <DynamicFormulaInputs
            fields={formula.trigger_button.user_inputs}
            values={values}
            entities={entities}
            disabled={isRunning}
            onChange={handleFieldChange}
            technicalDefaults={masterFormula?.technicalDefaults}
          />

          <div className="pt-2 flex flex-wrap items-center gap-4">
            <button
              type="button"
              disabled={isRunning}
              onClick={handleExecute}
              className="inline-flex items-center gap-2.5 rounded-full bg-[#A8F0D6] px-7 py-3.5 text-sm font-semibold text-[#10182D] transition-all hover:bg-[#bdf5e1] disabled:opacity-45"
            >
              <Sparkles className="h-4 w-4" />
              {isRunning ? 'Sedang Memproses...' : 'Jalankan Formula'}
            </button>

            {isRunning && (
              <button
                type="button"
                onClick={handleContinueInBackground}
                className="inline-flex items-center gap-2 text-sm text-[#8FEAFF] hover:text-white transition-colors"
              >
                <Minimize2 className="h-4 w-4" />
                Lanjutkan di Latar Belakang
              </button>
            )}
          </div>
        </div>

        {/* Kolom Hasil Eksekusi (Deterministic First + Async Generative Reveal) */}
        <div className="lg:col-span-7 space-y-10 lg:border-l lg:border-white/10 lg:pl-12 min-h-[360px]">
          {!activeRun && (
            <div className="py-12 text-slate-500 space-y-2">
              <p className="font-display text-2xl text-slate-300">
                Siap dieksekusi.
              </p>
              <p className="text-sm leading-relaxed max-w-md">
                Angka finansial dan batasan aman akan dikunci seketika sebelum
                aset kreatif diproduksi. Estimasi durasi ±
                {formula.trigger_button.estimated_seconds} detik.
              </p>
            </div>
          )}

          {/* 1. Jalur Sinkron Deterministik (Muncul Instan) */}
          <AnimatePresence mode="wait">
            {activeRun?.deterministic && (
              <motion.div
                key="deterministic-block"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: EASE_CALM }}
                className="space-y-5 pb-8 border-b border-white/10"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#A8F0D6]">
                    <ShieldCheck className="h-4 w-4" />
                    Angka Terkunci Deterministik
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowMathAudit((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#8FEAFF] transition-colors"
                  >
                    Lihat Dasar Perhitungan
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${
                        showMathAudit ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                <p className="font-display text-2xl text-white">
                  {activeRun.deterministic.headline}
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 pt-1">
                  {activeRun.deterministic.metrics.map((m) => (
                    <div key={m.label}>
                      <p className="text-xs text-slate-400">{m.label}</p>
                      <p
                        className={`text-xl font-semibold mt-1 tabular-nums ${
                          TONE_TEXT[m.tone]
                        }`}
                      >
                        {m.value}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Progressive Disclosure Lapisan 2: Audit Rumus */}
                <AnimatePresence>
                  {showMathAudit && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <pre className="mt-3 rounded-lg bg-[#16203A] p-4 text-xs text-slate-300 overflow-x-auto font-mono whitespace-pre-wrap">
                        {activeRun.deterministic.formulaExpressionAudit}
                      </pre>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Payroll Breakdown & Direct Approval if applicable */}
                {activeRun.deterministic.payrollBreakdown && (
                  <div className="pt-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs uppercase tracking-[0.14em] text-slate-400">
                        Slip Gaji ({activeRun.deterministic.payrollBreakdown.length}{' '}
                        Staf) · Status{' '}
                        <span className="text-[#F2C16B]">
                          {state.payrollRun.status}
                        </span>
                      </p>
                      {state.payrollRun.status !== 'POSTED' ? (
                        <button
                          type="button"
                          onClick={() =>
                            handleOutputAction('POST_PAYROLL_TO_VAULT')
                          }
                          className="rounded-full bg-[#A8F0D6] px-4 py-1.5 text-xs font-semibold text-[#10182D] hover:bg-[#bdf5e1]"
                        >
                          {state.payrollRun.status === 'DRAFT'
                            ? 'Setujui (DRAFT → APPROVED)'
                            : 'Kunci & Posting ke Vault'}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#A8F0D6]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Terkunci ({state.payrollRun.postedAt})</span>
                        </span>
                      )}
                    </div>

                    <div className="overflow-x-auto border-t border-white/10">
                      <table className="w-full min-w-[460px] text-left text-xs tabular-nums">
                        <thead>
                          <tr className="border-b border-white/10 text-slate-500">
                            <th className="py-2.5 font-medium">Staf</th>
                            <th className="py-2.5 text-right font-medium">
                              Lembur
                            </th>
                            <th className="py-2.5 text-right font-medium text-slate-200">
                              Net Pay
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {activeRun.deterministic.payrollBreakdown.map(
                            (row) => (
                              <tr key={row.staffId} className="text-slate-300">
                                <td className="py-2.5">
                                  <span className="font-medium text-slate-100">
                                    {row.name}
                                  </span>{' '}
                                  <span className="text-slate-500">
                                    · {row.role}
                                  </span>
                                </td>
                                <td
                                  className={`py-2.5 text-right ${
                                    row.overtimePay > 400_000
                                      ? 'text-[#FF7A8A]'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  {formatIdr(row.overtimePay)}
                                </td>
                                <td className="py-2.5 text-right font-medium text-white">
                                  {formatIdr(row.netPay)}
                                </td>
                              </tr>
                            ),
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* 2. Indikator Naratif SSE 4 Tahap */}
          {activeRun && isRunning && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#8FEAFF] flex items-center gap-2">
                  <span>{activeRun.narrativeStage}</span>
                </span>
                <span className="text-xs text-slate-400 tabular-nums">
                  {activeRun.progressPct}%
                </span>
              </div>
              <div className="h-0.5 w-full bg-white/10 overflow-hidden">
                <motion.div
                  className="h-full bg-[#8FEAFF]"
                  initial={{ width: '8%' }}
                  animate={{ width: `${activeRun.progressPct}%` }}
                  transition={{ duration: 0.5, ease: EASE_CALM }}
                />
              </div>

              {activeRun.streamedPreview && (
                <p className="pt-2 text-sm leading-relaxed text-slate-300 whitespace-pre-line">
                  {activeRun.streamedPreview}
                </p>
              )}
            </div>
          )}

          {/* 3. Pemulihan Tenang Jika Provider Gagal (Zero Technical Panic) */}
          {activeRun?.phase === 'FAILED' && (
            <div className="space-y-4 py-4 border-l-2 border-[#FF7A8A] pl-5">
              <p className="text-sm font-medium text-[#FF7A8A]">
                {activeRun.errorMessage ??
                  'Mesin sedang padat. Eksekusi tidak dilanjutkan.'}
              </p>
              {activeRun.autoRecovered && (
                <p className="text-xs text-slate-400">
                  Kapasitas ruang kerja Anda telah dipulihkan secara otomatis.
                </p>
              )}
              <button
                type="button"
                onClick={handleExecute}
                className="inline-flex items-center gap-2 text-sm text-[#8FEAFF] hover:text-white"
              >
                <RefreshCw className="h-4 w-4" />
                Coba Ulang
              </button>
            </div>
          )}

          {/* 4. Progressive Reveal Aset Multi-Modal & Proportional Shimmer */}
          {activeRun &&
            (activeRun.deliverables.length > 0 ||
              (isRunning && remainingShimmers > 0)) && (
              <div className="space-y-8">
                {activeRun.phase === 'COMPLETED' && (
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#A8F0D6]">
                    <CheckCircle2 className="h-4 w-4" />
                    Hasil Siap Pakai
                  </div>
                )}

                {activeRun.actionAppliedMessage && (
                  <div className="rounded-lg border border-[#A8F0D6]/25 bg-[#A8F0D6]/10 px-4 py-3 text-xs text-[#A8F0D6]">
                    {activeRun.actionAppliedMessage}
                  </div>
                )}

                {/* Grid Visual/Video + Shimmer Proporsional */}
                {(visualDeliverables.length > 0 ||
                  (isRunning && remainingShimmers > 0)) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {visualDeliverables.map((asset) => (
                      <motion.figure
                        key={asset.id}
                        initial={{ opacity: 0, scale: 0.98 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.45, ease: EASE_CALM }}
                        className="space-y-2.5"
                      >
                        <div
                          className={`relative overflow-hidden rounded-lg bg-[#16203A] ${getSafeAspectClass(
                            asset.aspectRatio,
                            aspectRatio,
                          )}`}
                        >
                          {asset.kind === 'image' && asset.signedUrl && (
                            <img
                              src={asset.signedUrl}
                              alt={asset.title}
                              className="h-full w-full object-cover"
                            />
                          )}
                          {asset.kind === 'video' && asset.signedUrl && (
                            <video
                              src={asset.signedUrl}
                              controls
                              playsInline
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                        <figcaption className="flex items-center justify-between text-xs text-slate-300">
                          <span>{asset.title}</span>
                          {asset.signedUrl && (
                            <a
                              href={asset.signedUrl}
                              download
                              className="inline-flex items-center gap-1 text-[#8FEAFF] hover:text-white"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Unduh
                            </a>
                          )}
                        </figcaption>
                      </motion.figure>
                    ))}

                    {isRunning &&
                      Array.from({ length: remainingShimmers }).map(
                        (_, idx) => (
                          <div
                            key={`shimmer-${idx}`}
                            className={`rounded-lg bg-gradient-to-br from-white/[0.04] via-[#8FEAFF]/[0.07] to-white/[0.03] animate-pulse ${ASPECT_CLASS[aspectRatio]}`}
                          />
                        ),
                      )}
                  </div>
                )}

                {/* Deliverable Audio & Copywriting */}
                {textAndAudioDeliverables.map((item) => (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-2.5 pt-4 border-t border-white/10"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs uppercase tracking-[0.14em] text-[#F2C16B]">
                        {item.title}
                      </h3>
                      {item.signedUrl && (
                        <a
                          href={item.signedUrl}
                          download
                          className="inline-flex items-center gap-1 text-xs text-[#8FEAFF]"
                        >
                          Simpan <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>

                    {(item.textContent || item.content) && (
                      <p className="text-sm leading-relaxed text-slate-200 whitespace-pre-line">
                        {item.textContent ?? item.content}
                      </p>
                    )}

                    {item.kind === 'audio' && item.signedUrl && (
                      <audio controls src={item.signedUrl} className="w-full" />
                    )}
                  </motion.div>
                ))}

                {/* Cross-Pillar Live Output Actions */}
                {activeRun.phase === 'COMPLETED' &&
                  masterFormula &&
                  masterFormula.outputActions.length > 0 && (
                    <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-white/10">
                      {masterFormula.outputActions.map((act) => (
                        <button
                          key={act.type}
                          type="button"
                          onClick={() => handleOutputAction(act.type)}
                          className={
                            act.primary
                              ? 'inline-flex items-center gap-2 rounded-full bg-[#A8F0D6] px-5 py-2.5 text-xs font-semibold text-[#10182D] transition-colors hover:bg-[#bdf5e1]'
                              : 'inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-xs text-slate-200 transition-colors hover:border-white/35 hover:text-white'
                          }
                        >
                          {act.type === 'DOWNLOAD_REPORT' && (
                            <Download className="h-3.5 w-3.5" />
                          )}
                          <span>{act.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            )}
        </div>
      </div>
    </motion.section>
  );
}
