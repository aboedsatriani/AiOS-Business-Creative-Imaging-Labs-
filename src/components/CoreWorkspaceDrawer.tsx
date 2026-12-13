import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  CreditCard,
  Database,
  History,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useFirebaseAuth } from '../contexts/FirebaseAuthContext';
import {
  commitJobDebit,
  createPaymentCheckoutIntent,
  holdCreditsAndQueueJob,
  listActiveCoreModels,
  listActivePromptPresets,
  listAdminAuditLogs,
  listUserCreditLedger,
  listUserJobs,
  listUserPaymentTransactions,
  markJobProcessing,
  refundJobCredits,
  seedCoreCatalogAsAdmin,
  settlePaymentAsAdmin,
} from '../services/coreEngineService';
import {
  AspectRatio,
  CORE_SEED_MODELS,
  CORE_SEED_PRESETS,
  CoreAdminAuditLog,
  CoreCreditLedgerEntry,
  CoreCurrency,
  CoreGenerationJob,
  CoreJobMode,
  CoreModelRegistryItem,
  CorePaymentGateway,
  CorePaymentTransaction,
  CorePromptPreset,
  OutputResolution,
} from '../types/coreEngine';
import {
  calculateEngineJobCost,
  calculateMinCreditPriceUsd,
  convertUsdToIdrBucket,
  getTierLimitsForUser,
  isResolutionSupportedByModel,
  SUPPORTED_ASPECT_RATIOS,
  SUPPORTED_RESOLUTIONS,
  toEngineUser,
  toModelConfig,
  toPromptPresetRecord,
  validateJobAgainstPolicy,
} from '../lib/enginePolicy';
import {
  PromptPolicyError,
  sanitizeAndValidatePrompt,
} from '../engine/prompt-engine/policy-guard';
import {
  compileSmartPrompt,
  type CompiledPromptPayload,
} from '../engine/prompt-engine/compiler';

interface CoreWorkspaceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

type WorkspaceTab = 'jobs' | 'ledger' | 'billing' | 'admin';

const CHECKOUT_SKUS = [
  {
    code: 'TOPUP_180',
    label: 'Top-Up +180 Kredit (Rollover)',
    credits: 180,
    proDays: 0,
    idr: 80000,
    usd: 5,
  },
  {
    code: 'CREATOR_PRO_30D',
    label: 'Creator Studio PRO · 300 cr + 30 Hari',
    credits: 300,
    proDays: 30,
    idr: 128000,
    usd: 8,
  },
  {
    code: 'UMKM_PRO_30D',
    label: 'Pro UMKM & Tim · 600 cr + 30 Hari',
    credits: 600,
    proDays: 30,
    idr: 240000,
    usd: 15,
  },
] as const;

export function CoreWorkspaceDrawer({
  isOpen,
  onClose,
}: CoreWorkspaceDrawerProps) {
  const {
    authReady,
    firebaseUser,
    userProfile,
    isAdmin,
    isSigningIn,
    authError,
    signInWithGoogle,
    signOutUser,
    clearAuthError,
  } = useFirebaseAuth();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('jobs');
  const [models, setModels] = useState<CoreModelRegistryItem[]>([...CORE_SEED_MODELS]);
  const [presets, setPresets] = useState<CorePromptPreset[]>([...CORE_SEED_PRESETS]);
  const [catalogSeeded, setCatalogSeeded] = useState<boolean>(true);
  const [jobs, setJobs] = useState<CoreGenerationJob[]>([]);
  const [ledger, setLedger] = useState<CoreCreditLedgerEntry[]>([]);
  const [payments, setPayments] = useState<CorePaymentTransaction[]>([]);
  const [auditLogs, setAuditLogs] = useState<CoreAdminAuditLog[]>([]);

  // Job submission form states
  const [selectedModelSlug, setSelectedModelSlug] = useState<string>('gemini-flash-image');
  const [selectedPresetSlug, setSelectedPresetSlug] = useState<string>(
    'commercial-product-studio',
  );
  const [jobMode, setJobMode] = useState<CoreJobMode>('GENERATE');
  const [outputResolution, setOutputResolution] = useState<OutputResolution>('1K');
  const [batchSize, setBatchSize] = useState<number>(1);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('4:5');
  const [rawPrompt, setRawPrompt] = useState<string>(
    'Foto produk komersial botol serum kaca amber di atas batu travertine hangat, cahaya studio terarah',
  );

  // Payment checkout form states
  const [currency, setCurrency] = useState<CoreCurrency>('IDR');
  const [gateway, setGateway] = useState<CorePaymentGateway>('midtrans');

  // Async action states
  const [isLoadingData, setIsLoadingData] = useState<boolean>(false);
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Escape dismissal & scroll lock
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const uid = firebaseUser?.uid ?? null;

  const refreshWorkspaceData = useCallback(async () => {
    if (!uid) return;
    setIsLoadingData(true);
    setActionError(null);
    try {
      const [modelRes, presetRes, userJobs, userLedger, userPayments] =
        await Promise.all([
          listActiveCoreModels(),
          listActivePromptPresets(),
          listUserJobs(uid),
          listUserCreditLedger(uid),
          listUserPaymentTransactions(uid),
        ]);
      setModels(modelRes.models);
      setPresets(presetRes.presets);
      setCatalogSeeded(modelRes.seededInDb && presetRes.seededInDb);
      setJobs(userJobs);
      setLedger(userLedger);
      setPayments(userPayments);

      if (isAdmin) {
        const logs = await listAdminAuditLogs();
        setAuditLogs(logs);
      }
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat riwayat Core Engine.',
      );
    } finally {
      setIsLoadingData(false);
    }
  }, [uid, isAdmin]);

  useEffect(() => {
    if (isOpen && authReady && uid) {
      void refreshWorkspaceData();
    }
  }, [isOpen, authReady, uid, refreshWorkspaceData]);

  const selectedModel = useMemo(
    () => models.find((m) => m.slug === selectedModelSlug) ?? models[0],
    [models, selectedModelSlug],
  );
  const selectedPreset = useMemo(
    () => presets.find((p) => p.slug === selectedPresetSlug) ?? null,
    [presets, selectedPresetSlug],
  );
  const engineUser = useMemo(
    () => (userProfile ? toEngineUser(userProfile) : null),
    [userProfile],
  );
  const tierLimits = useMemo(
    () => (engineUser ? getTierLimitsForUser(engineUser) : null),
    [engineUser],
  );
  const promptPolicyError = useMemo(() => {
    try {
      sanitizeAndValidatePrompt(rawPrompt);
      return null;
    } catch (err) {
      if (err instanceof PromptPolicyError) {
        return { code: err.code, message: err.message };
      }
      return null;
    }
  }, [rawPrompt]);

  const [compiledPreviewPayload, setCompiledPreviewPayload] =
    useState<CompiledPromptPayload | null>(null);

  useEffect(() => {
    if (!selectedModel || promptPolicyError) {
      setCompiledPreviewPayload(null);
      return;
    }
    let cancelled = false;
    void compileSmartPrompt(
      {
        userPrompt: rawPrompt,
        mode: jobMode,
        resolution: outputResolution,
        aspectRatio,
        batchSize,
        seed: 20261209,
      },
      toModelConfig(selectedModel),
      toPromptPresetRecord(selectedPreset),
      { useServerApi: false },
    )
      .then((payload) => {
        if (!cancelled) setCompiledPreviewPayload(payload);
      })
      .catch(() => {
        if (!cancelled) setCompiledPreviewPayload(null);
      });
    return () => {
      cancelled = true;
    };
  }, [rawPrompt, jobMode, outputResolution, aspectRatio, batchSize, selectedModel, selectedPreset, promptPolicyError]);
  const costResult = useMemo(
    () =>
      calculateEngineJobCost({
        baseModelWeight: selectedModel?.base_credit_cost ?? 1,
        resolution: outputResolution,
        mode: jobMode,
        batchSize,
      }),
    [selectedModel, outputResolution, jobMode, batchSize],
  );
  const activeJobCount = useMemo(
    () => jobs.filter((j) => j.status === 'QUEUED' || j.status === 'PROCESSING').length,
    [jobs],
  );
  const policyPreview = useMemo(() => {
    if (!engineUser || !selectedModel || !userProfile) return null;
    return validateJobAgainstPolicy({
      user: engineUser,
      model: toModelConfig(selectedModel),
      mode: jobMode,
      resolution: outputResolution,
      batchSize,
      activeJobCount,
      currentCreditBalance: userProfile.credit_balance,
      requiredCredits: costResult.totalCredits,
    });
  }, [
    engineUser,
    userProfile,
    selectedModel,
    jobMode,
    outputResolution,
    batchSize,
    activeJobCount,
    costResult.totalCredits,
  ]);

  // Clamp resolution whenever switching to a model with lower max_resolution
  useEffect(() => {
    if (
      selectedModel &&
      !isResolutionSupportedByModel(outputResolution, selectedModel.max_resolution)
    ) {
      setOutputResolution(selectedModel.max_resolution);
    }
  }, [selectedModel, outputResolution]);

  const handleRunJob = async (simulateFailure: boolean) => {
    if (!uid || !selectedModel || isExecuting) return;
    setIsExecuting(true);
    setActionError(null);
    setActionNotice(null);
    const startedAtMs = Date.now();

    try {
      const { jobId, creditCost } = await holdCreditsAndQueueJob({
        userId: uid,
        model: selectedModel,
        preset: selectedPreset,
        mode: jobMode,
        resolution: outputResolution,
        aspectRatio,
        batchSize,
        rawPrompt,
        activeJobCount,
      });

      await markJobProcessing(jobId);

      // Brief deterministic synthesis window
      await new Promise((resolve) => window.setTimeout(resolve, 420));
      const elapsed = Date.now() - startedAtMs;

      if (simulateFailure) {
        await refundJobCredits(
          jobId,
          'Simulasi blokir moderasi / kegagalan upstream — kredit otomatis dikembalikan.',
          elapsed,
        );
        setActionNotice(
          `Auto-Refund idempotent berhasil: +${creditCost} kredit dikembalikan untuk job ${jobId}.`,
        );
      } else {
        const outputs = Array.from(
          { length: batchSize },
          (_, idx) => `cil-assets/${uid}/${jobId}_out_${idx + 1}.webp`,
        );
        await commitJobDebit(jobId, outputs, elapsed);
        setActionNotice(
          `Job ${jobId} selesai (${elapsed}ms). HOLD -${creditCost} cr dikonfirmasi menjadi DEBIT.`,
        );
      }

      await refreshWorkspaceData();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Eksekusi job gagal.',
      );
    } finally {
      setIsExecuting(false);
    }
  };

  const handleCreateCheckout = async (sku: (typeof CHECKOUT_SKUS)[number]) => {
    if (!uid || isExecuting) return;
    setIsExecuting(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const amount = currency === 'IDR' ? sku.idr : sku.usd;
      const txId = await createPaymentCheckoutIntent({
        userId: uid,
        gateway,
        planCode: sku.code,
        currency,
        amount,
      });
      setActionNotice(
        `Intent pembayaran PENDING (${txId}) tercatat via ${gateway.toUpperCase()}.`,
      );
      await refreshWorkspaceData();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gagal membuat intent pembayaran.',
      );
    } finally {
      setIsExecuting(false);
    }
  };

  const handleAdminSettlePayment = async (tx: CorePaymentTransaction) => {
    if (!uid || !isAdmin || isExecuting) return;
    setIsExecuting(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const matchedSku = CHECKOUT_SKUS.find((s) => s.code === tx.plan_code);
      await settlePaymentAsAdmin({
        adminUid: uid,
        txId: tx.id,
        creditsToGrant: matchedSku?.credits ?? 180,
        proDaysToGrant: matchedSku?.proDays ?? 0,
      });
      setActionNotice(
        `Transaksi ${tx.external_tx_id} diselesaikan (PAID) dan saldo kredit diperbarui secara atomik.`,
      );
      await refreshWorkspaceData();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gagal menyelesaikan transaksi.',
      );
    } finally {
      setIsExecuting(false);
    }
  };

  const handleSeedCatalog = async () => {
    if (!uid || !isAdmin || isExecuting) return;
    setIsExecuting(true);
    setActionError(null);
    setActionNotice(null);
    try {
      await seedCoreCatalogAsAdmin(uid);
      setActionNotice(
        'Katalog model_registry (5 engine termasuk Studio Nano Flash & Pro) & prompt_presets (3 preset) berhasil di-seed dan dicatat ke admin_audit_logs.',
      );
      await refreshWorkspaceData();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gagal melakukan seed katalog.',
      );
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="core-workspace-dialog"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="core-workspace-title"
          data-testid="core-workspace-drawer"
        >
          {/* Backdrop Scrim */}
          <div
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-[#080D1A]/75 backdrop-blur-sm"
          />

          {/* Right Slide-Over Panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex h-full w-full max-w-[540px] flex-col border-l border-[rgba(168,240,214,0.14)] bg-[#10182D] shadow-[0_0_64px_rgba(4,9,20,0.75)]"
          >
            {/* Header */}
            <div className="shrink-0 border-b border-[rgba(168,240,214,0.12)] px-5 pt-5 pb-4 sm:px-6 sm:pt-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#A8F0D6]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Core Engine · Akun &amp; Buku Besar Kredit</span>
                  </div>
                  <h2
                    id="core-workspace-title"
                    className="font-display-editorial mt-1 text-[28px] leading-[1.1] font-semibold text-[#F4F7FB]"
                  >
                    Studio Account &amp; Ledger
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup panel Core Engine"
                  data-testid="core-workspace-close"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[rgba(168,240,214,0.14)] bg-[#15203B]/70 text-[#A8B5CF] hover:border-[rgba(168,240,214,0.34)] hover:text-[#F4F7FB] transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Authenticated Account Bar */}
              {firebaseUser && userProfile && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[rgba(168,240,214,0.12)] bg-[#15203B]/70 px-3.5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#F4F7FB]">
                      {userProfile.full_name || userProfile.email}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[#A8B5CF]">
                      {userProfile.tier} · {userProfile.role} ·{' '}
                      {userProfile.oauth_provider.toUpperCase()}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <p className="text-[10.5px] text-[#8B9BB8]">Saldo Kredit</p>
                      <p
                        data-testid="core-credit-balance"
                        className="tabular-nums text-base font-semibold text-[#F2C16B]"
                      >
                        {userProfile.credit_balance} cr
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void signOutUser()}
                      aria-label="Keluar dari akun"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-[rgba(168,240,214,0.14)] text-[#A8B5CF] hover:border-[#FF7A8A]/40 hover:text-[#FF7A8A] transition-colors cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              {/* Tabs when signed in */}
              {firebaseUser && (
                <div
                  role="tablist"
                  aria-label="Navigasi Core Engine"
                  className={`mt-3.5 grid gap-1 rounded-xl border border-[rgba(168,240,214,0.10)] bg-[#15203B]/75 p-1 ${
                    isAdmin ? 'grid-cols-4' : 'grid-cols-3'
                  }`}
                >
                  {(
                    [
                      { id: 'jobs', label: 'Jobs', icon: Sparkles },
                      { id: 'ledger', label: 'Ledger', icon: Coins },
                      { id: 'billing', label: 'Billing', icon: CreditCard },
                      ...(isAdmin
                        ? [{ id: 'admin' as const, label: 'Admin', icon: Database }]
                        : []),
                    ] as { id: WorkspaceTab; label: string; icon: typeof Sparkles }[]
                  ).map((tab) => {
                    const isSelected = activeTab === tab.id;
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => setActiveTab(tab.id)}
                        className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#A8F0D6] text-[#10182D] font-semibold'
                            : 'text-[#A8B5CF] hover:bg-[#1B294A]/70 hover:text-[#F4F7FB]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 space-y-5">
              {/* Alerts */}
              {(authError || actionError) && (
                <div
                  role="alert"
                  className="flex items-start justify-between gap-2.5 rounded-xl border border-[#FF7A8A]/30 bg-[#FF7A8A]/10 px-3.5 py-2.5 text-xs text-[#FF7A8A]"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{authError || actionError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      clearAuthError();
                      setActionError(null);
                    }}
                    className="text-[#FF7A8A] hover:text-[#F4F7FB] cursor-pointer"
                    aria-label="Tutup pesan error"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {actionNotice && (
                <div
                  role="status"
                  className="flex items-start justify-between gap-2.5 rounded-xl border border-[rgba(168,240,214,0.28)] bg-[#A8F0D6]/10 px-3.5 py-2.5 text-xs text-[#A8F0D6]"
                >
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{actionNotice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActionNotice(null)}
                    className="text-[#A8F0D6] hover:text-[#F4F7FB] cursor-pointer"
                    aria-label="Tutup notifikasi"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* Signed Out View */}
              {!firebaseUser ? (
                <div className="space-y-5">
                  <div className="rounded-2xl border border-[rgba(168,240,214,0.14)] bg-[#15203B]/65 p-5 space-y-3.5">
                    <h3 className="font-display-editorial text-2xl font-medium text-[#F4F7FB]">
                      Masuk ke Creative Imaging Labs™
                    </h3>
                    <p className="text-xs leading-relaxed text-[#A8B5CF]">
                      Autentikasi akun Google Anda untuk mengaktifkan saldo kredit
                      awal <span className="tabular-nums font-semibold text-[#F2C16B]">+25 kredit</span>,
                      riwayat produksi persisten, dan buku besar kredit anti-double-spend
                      dengan auto-refund idempotent.
                    </p>
                    <ul className="space-y-1.5 text-xs text-[#A8B5CF]">
                      <li>· Hold kredit atomik sebelum job masuk antrean</li>
                      <li>· Konfirmasi HOLD → DEBIT otomatis saat selesai</li>
                      <li>· Auto-refund instan jika proses gagal atau terblokir</li>
                    </ul>
                    <button
                      type="button"
                      disabled={isSigningIn || !authReady}
                      onClick={() => void signInWithGoogle()}
                      data-testid="google-signin-btn"
                      className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#A8F0D6] hover:bg-[#8FEAFF] px-5 py-2.5 text-sm font-semibold text-[#10182D] transition-colors cursor-pointer disabled:opacity-70"
                    >
                      {isSigningIn ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          <span>Menghubungkan Google...</span>
                        </>
                      ) : (
                        <>
                          <LogIn className="h-4 w-4" aria-hidden="true" />
                          <span>Masuk dengan Google</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Public Model Registry Preview */}
                  <div className="space-y-2.5">
                    <p className="text-xs font-medium text-[#8B9BB8]">
                      Model Registry Aktif (Core Engine)
                    </p>
                    <div className="divide-y divide-[rgba(168,240,214,0.12)] border-y border-[rgba(168,240,214,0.12)]">
                      {models.map((m) => (
                        <div
                          key={m.slug}
                          className="flex items-center justify-between gap-3 py-3 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-[#F4F7FB]">
                              {m.display_name}
                            </p>
                            <p className="text-[#8B9BB8]">
                              {m.provider} · {m.max_resolution} · {m.prompt_strategy}
                            </p>
                          </div>
                          <div className="text-right tabular-nums">
                            <p className="font-semibold text-[#F2C16B]">
                              {m.base_credit_cost} cr
                            </p>
                            <p className="text-[11px] text-[#6F7F9E]">
                              {m.is_pro_only ? 'PRO' : 'FREE'}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* Admin notice if model_registry is not yet seeded */}
                  {!catalogSeeded && isAdmin && (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-[rgba(242,193,107,0.30)] bg-[#F2C16B]/10 px-3.5 py-3 text-xs">
                      <span className="text-[#F4F7FB]">
                        Katalog inti belum di-seed ke database.
                      </span>
                      <button
                        type="button"
                        disabled={isExecuting}
                        onClick={() => void handleSeedCatalog()}
                        className="shrink-0 rounded-full bg-[#F2C16B] px-3.5 py-1.5 text-xs font-semibold text-[#10182D] hover:opacity-90 cursor-pointer"
                      >
                        Seed Katalog Core
                      </button>
                    </div>
                  )}

                  {/* TAB 1: JOBS & SMART PROMPT COMPILER */}
                  {activeTab === 'jobs' && (
                    <div className="space-y-5">
                      <div className="space-y-3 rounded-2xl border border-[rgba(168,240,214,0.12)] bg-[#15203B]/55 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[#F4F7FB]">
                            Antrean Job Atomik
                          </h3>
                          <span
                            data-testid="core-cost-estimate"
                            className="tabular-nums text-xs font-semibold text-[#F2C16B]"
                          >
                            Biaya: {costResult.totalCredits} kredit
                          </span>
                        </div>

                        {tierLimits && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#8B9BB8] tabular-nums">
                            <span>
                              Prioritas:{' '}
                              <strong className="font-medium text-[#A8F0D6]">
                                {tierLimits.queuePriority.toUpperCase()}
                              </strong>
                            </span>
                            <span>· Maks {tierLimits.maxConcurrentJobs} paralel</span>
                            <span>· {tierLimits.rateLimitPerMinute} req/mnt</span>
                            <span>
                              · {tierLimits.applyWatermark ? 'Watermark aktif' : 'Tanpa watermark'}
                            </span>
                          </div>
                        )}

                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          <label className="space-y-1 text-xs">
                            <span className="text-[#8B9BB8]">Model Registry</span>
                            <select
                              value={selectedModelSlug}
                              onChange={(e) => setSelectedModelSlug(e.target.value)}
                              className="w-full rounded-lg border border-[rgba(168,240,214,0.14)] bg-[#10182D] px-2.5 py-2 text-xs text-[#F4F7FB]"
                            >
                              {models.map((m) => (
                                <option key={m.slug} value={m.slug}>
                                  {m.display_name} ({m.base_credit_cost} cr · {m.max_resolution}
                                  {m.is_pro_only ? ' · PRO' : ''})
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="space-y-1 text-xs">
                            <span className="text-[#8B9BB8]">Smart Prompt Preset</span>
                            <select
                              value={selectedPresetSlug}
                              onChange={(e) => setSelectedPresetSlug(e.target.value)}
                              className="w-full rounded-lg border border-[rgba(168,240,214,0.14)] bg-[#10182D] px-2.5 py-2 text-xs text-[#F4F7FB]"
                            >
                              <option value="">Tanpa Preset</option>
                              {presets.map((p) => (
                                <option key={p.slug} value={p.slug}>
                                  {p.style_name}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="space-y-1 text-xs">
                            <span className="text-[#8B9BB8]">Mode Eksekusi</span>
                            <select
                              value={jobMode}
                              onChange={(e) => setJobMode(e.target.value as CoreJobMode)}
                              className="w-full rounded-lg border border-[rgba(168,240,214,0.14)] bg-[#10182D] px-2.5 py-2 text-xs text-[#F4F7FB]"
                            >
                              <option value="GENERATE">GENERATE (1x)</option>
                              <option value="IMG2IMG">IMG2IMG (1.25x · PRO)</option>
                              <option value="INPAINT">INPAINT (1.25x · PRO)</option>
                              <option value="UPSCALE_4X">UPSCALE_4X (2x · PRO)</option>
                            </select>
                          </label>

                          <div className="grid grid-cols-3 gap-2">
                            <label className="space-y-1 text-xs">
                              <span className="text-[#8B9BB8]">Resolusi</span>
                              <select
                                value={outputResolution}
                                onChange={(e) =>
                                  setOutputResolution(e.target.value as OutputResolution)
                                }
                                className="tabular-nums w-full rounded-lg border border-[rgba(168,240,214,0.14)] bg-[#10182D] px-2 py-2 text-xs text-[#F4F7FB]"
                              >
                                {SUPPORTED_RESOLUTIONS.map((res) => (
                                  <option
                                    key={res}
                                    value={res}
                                    disabled={
                                      selectedModel
                                        ? !isResolutionSupportedByModel(
                                            res,
                                            selectedModel.max_resolution,
                                          )
                                        : false
                                    }
                                  >
                                    {res}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="space-y-1 text-xs">
                              <span className="text-[#8B9BB8]">Batch</span>
                              <select
                                value={batchSize}
                                onChange={(e) => setBatchSize(Number(e.target.value))}
                                className="tabular-nums w-full rounded-lg border border-[rgba(168,240,214,0.14)] bg-[#10182D] px-2 py-2 text-xs text-[#F4F7FB]"
                              >
                                {[1, 2, 3, 4].map((n) => (
                                  <option key={n} value={n}>
                                    {n}x
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="space-y-1 text-xs">
                              <span className="text-[#8B9BB8]">Rasio</span>
                              <select
                                value={aspectRatio}
                                onChange={(e) =>
                                  setAspectRatio(e.target.value as AspectRatio)
                                }
                                className="tabular-nums w-full rounded-lg border border-[rgba(168,240,214,0.14)] bg-[#10182D] px-2 py-2 text-xs text-[#F4F7FB]"
                              >
                                {SUPPORTED_ASPECT_RATIOS.map((ratio) => (
                                  <option key={ratio} value={ratio}>
                                    {ratio}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#0C1324]/70 px-3 py-2 text-[11px] text-[#A8B5CF] tabular-nums">
                          <span>
                            Formula: {costResult.breakdown.baseWeight} cr ×{' '}
                            {costResult.breakdown.resolutionMultiplier}x ({outputResolution}) ×{' '}
                            {costResult.breakdown.modeMultiplier}x ({jobMode}) ×{' '}
                            {costResult.breakdown.batchSize}
                          </span>
                          <span className="font-semibold text-[#F2C16B]">
                            = {costResult.totalCredits} cr
                          </span>
                        </div>

                        {promptPolicyError && (
                          <p role="alert" className="text-[11px] text-[#FF7A8A]">
                            [{promptPolicyError.code}] {promptPolicyError.message}
                          </p>
                        )}

                        {policyPreview && !policyPreview.allowed && (
                          <p className="text-[11px] text-[#FF7A8A]">
                            {policyPreview.errorCode ? `[${policyPreview.errorCode}] ` : ''}
                            {policyPreview.reason}
                          </p>
                        )}

                        <label className="block space-y-1 text-xs">
                          <span className="text-[#8B9BB8]">Raw Prompt</span>
                          <textarea
                            rows={2}
                            value={rawPrompt}
                            onChange={(e) => setRawPrompt(e.target.value)}
                            className="w-full resize-none rounded-lg border border-[rgba(168,240,214,0.14)] bg-[#10182D] p-2.5 text-xs leading-relaxed text-[#F4F7FB] focus:outline-none focus:border-[#A8F0D6]"
                          />
                        </label>

                        <div className="rounded-lg bg-[#0C1324]/80 p-2.5 space-y-1.5 text-[11px] leading-relaxed text-[#8B9BB8]">
                          <div>
                            <span className="font-medium text-[#A8F0D6]">
                              Compiled ({selectedModel?.prompt_strategy} ·{' '}
                              {compiledPreviewPayload?.detectedLanguage === 'id'
                                ? 'ID → EN'
                                : 'EN'}
                              ):
                            </span>{' '}
                            {compiledPreviewPayload?.positivePrompt ?? rawPrompt}
                          </div>
                          {compiledPreviewPayload && (
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10.5px] text-[#6F7F9E] tabular-nums">
                              <span>steps {compiledPreviewPayload.providerParams.steps}</span>
                              <span>· cfg {compiledPreviewPayload.providerParams.guidanceScale}</span>
                              {compiledPreviewPayload.providerParams.denoisingStrength !==
                                undefined && (
                                <span>
                                  · denoise{' '}
                                  {compiledPreviewPayload.providerParams.denoisingStrength}
                                </span>
                              )}
                              {compiledPreviewPayload.providerParams.scaleFactor !==
                                undefined && (
                                <span>
                                  · {compiledPreviewPayload.providerParams.scaleFactor}x scale
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col gap-2 sm:flex-row">
                          <button
                            type="button"
                            disabled={isExecuting}
                            onClick={() => void handleRunJob(false)}
                            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#A8F0D6] hover:bg-[#8FEAFF] px-4 py-2 text-xs font-semibold text-[#10182D] transition-colors cursor-pointer disabled:opacity-60"
                          >
                            {isExecuting ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>Jalankan &amp; Commit Debit</span>
                          </button>

                          <button
                            type="button"
                            disabled={isExecuting}
                            onClick={() => void handleRunJob(true)}
                            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[rgba(168,240,214,0.22)] px-4 py-2 text-xs font-medium text-[#A8B5CF] hover:border-[#8FEAFF] hover:text-[#8FEAFF] transition-colors cursor-pointer disabled:opacity-60"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Uji Auto-Refund</span>
                          </button>
                        </div>
                      </div>

                      {/* Job History */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-medium text-[#8B9BB8]">
                            Riwayat Generation Jobs ({jobs.length})
                          </h4>
                          <button
                            type="button"
                            onClick={() => void refreshWorkspaceData()}
                            className="inline-flex items-center gap-1 text-xs text-[#A8B5CF] hover:text-[#A8F0D6] cursor-pointer"
                          >
                            <RefreshCw
                              className={`h-3 w-3 ${isLoadingData ? 'animate-spin' : ''}`}
                              aria-hidden="true"
                            />
                            <span>Muat Ulang</span>
                          </button>
                        </div>

                        {jobs.length === 0 ? (
                          <p className="py-4 text-xs text-[#6F7F9E]">
                            Belum ada job tercatat. Jalankan antrean di atas untuk menguji siklus HOLD → DEBIT atau REFUND.
                          </p>
                        ) : (
                          <div className="divide-y divide-[rgba(168,240,214,0.10)] border-y border-[rgba(168,240,214,0.10)]">
                            {jobs.map((job) => (
                              <div key={job.id} className="py-3 space-y-1">
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <span className="font-semibold text-[#F4F7FB]">
                                    {job.model_id} · {job.mode}
                                  </span>
                                  <span
                                    className={`tabular-nums font-medium ${
                                      job.status === 'COMPLETED'
                                        ? 'text-[#A8F0D6]'
                                        : job.status === 'FAILED'
                                          ? 'text-[#FF7A8A]'
                                          : 'text-[#8FEAFF]'
                                    }`}
                                  >
                                    {job.status} · {job.credit_cost} cr
                                  </span>
                                </div>
                                <p className="line-clamp-1 text-xs text-[#A8B5CF]">
                                  {job.raw_prompt}
                                </p>
                                <p className="tabular-nums text-[11px] text-[#6F7F9E]">
                                  {job.resolution} · {job.aspect_ratio} · batch {job.batch_size}
                                  {job.latency_ms !== null ? ` · ${job.latency_ms} ms` : ''}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 2: IMMUTABLE CREDIT LEDGER */}
                  {activeTab === 'ledger' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-[#F4F7FB]">
                          Buku Besar Kredit Immutable
                        </h3>
                        <button
                          type="button"
                          onClick={() => void refreshWorkspaceData()}
                          className="inline-flex items-center gap-1 text-xs text-[#A8B5CF] hover:text-[#A8F0D6] cursor-pointer"
                        >
                          <History className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Sinkronkan</span>
                        </button>
                      </div>

                      {ledger.length === 0 ? (
                        <p className="py-4 text-xs text-[#6F7F9E]">
                          Belum ada mutasi saldo tercatat.
                        </p>
                      ) : (
                        <div className="divide-y divide-[rgba(168,240,214,0.10)] border-y border-[rgba(168,240,214,0.10)]">
                          {ledger.map((entry) => (
                            <div
                              key={entry.id}
                              className="flex items-center justify-between gap-3 py-3 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-[#F4F7FB]">
                                  {entry.entry_type}
                                </p>
                                <p className="truncate text-[11px] text-[#6F7F9E]">
                                  Key: {entry.idempotency_key}
                                </p>
                              </div>
                              <div className="shrink-0 text-right tabular-nums">
                                <p
                                  className={`font-semibold ${
                                    entry.amount > 0 ? 'text-[#A8F0D6]' : 'text-[#F2C16B]'
                                  }`}
                                >
                                  {entry.amount > 0 ? `+${entry.amount}` : entry.amount} cr
                                </p>
                                <p className="text-[10.5px] text-[#6F7F9E]">
                                  {entry.created_at.toLocaleTimeString('id-ID', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 3: PAYMENT TRANSACTIONS */}
                  {activeTab === 'billing' && (
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-[rgba(168,240,214,0.12)] bg-[#15203B]/55 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[#F4F7FB]">
                            Checkout IDR / USD
                          </h3>
                          <div className="flex items-center gap-2 text-xs">
                            <select
                              value={currency}
                              onChange={(e) => {
                                const nextCur = e.target.value as CoreCurrency;
                                setCurrency(nextCur);
                                setGateway(nextCur === 'IDR' ? 'midtrans' : 'stripe');
                              }}
                              className="rounded-lg border border-[rgba(168,240,214,0.14)] bg-[#10182D] px-2 py-1 text-xs text-[#F4F7FB]"
                            >
                              <option value="IDR">IDR (Rp)</option>
                              <option value="USD">USD ($)</option>
                            </select>
                            <select
                              value={gateway}
                              onChange={(e) =>
                                setGateway(e.target.value as CorePaymentGateway)
                              }
                              className="rounded-lg border border-[rgba(168,240,214,0.14)] bg-[#10182D] px-2 py-1 text-xs text-[#F4F7FB]"
                            >
                              <option value="midtrans">Midtrans</option>
                              <option value="xendit">Xendit</option>
                              <option value="stripe">Stripe</option>
                              <option value="paypal">PayPal</option>
                              <option value="lemonsqueezy">LemonSqueezy</option>
                            </select>
                          </div>
                        </div>

                        <div className="divide-y divide-[rgba(168,240,214,0.10)]">
                          {CHECKOUT_SKUS.map((sku) => (
                            <div
                              key={sku.code}
                              className="flex items-center justify-between gap-3 py-2.5 text-xs"
                            >
                              <div>
                                <p className="font-medium text-[#F4F7FB]">{sku.label}</p>
                                <p className="tabular-nums text-[#F2C16B]">
                                  {currency === 'IDR'
                                    ? `Rp${sku.idr.toLocaleString('id-ID')}`
                                    : `$${sku.usd}`}
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={isExecuting}
                                onClick={() => void handleCreateCheckout(sku)}
                                className="shrink-0 rounded-full border border-[rgba(168,240,214,0.28)] px-3.5 py-1.5 text-xs font-medium text-[#A8F0D6] hover:bg-[#A8F0D6] hover:text-[#10182D] transition-colors cursor-pointer"
                              >
                                Buat Intent
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-medium text-[#8B9BB8]">
                          Transaksi Pembayaran ({payments.length})
                        </h4>
                        {payments.length === 0 ? (
                          <p className="py-3 text-xs text-[#6F7F9E]">
                            Belum ada transaksi tercatat.
                          </p>
                        ) : (
                          <div className="divide-y divide-[rgba(168,240,214,0.10)] border-y border-[rgba(168,240,214,0.10)]">
                            {payments.map((tx) => (
                              <div key={tx.id} className="py-3 space-y-1.5 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-[#F4F7FB]">
                                    {tx.plan_code} · {tx.gateway.toUpperCase()}
                                  </span>
                                  <span
                                    className={`font-medium ${
                                      tx.status === 'PAID'
                                        ? 'text-[#A8F0D6]'
                                        : 'text-[#F2C16B]'
                                    }`}
                                  >
                                    {tx.status}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2 text-[11px] text-[#8B9BB8] tabular-nums">
                                  <span>
                                    {tx.currency === 'IDR'
                                      ? `Rp${tx.amount.toLocaleString('id-ID')}`
                                      : `$${tx.amount}`}{' '}
                                    · +{tx.credits_granted} cr
                                  </span>
                                  {isAdmin && tx.status === 'PENDING' && (
                                    <button
                                      type="button"
                                      disabled={isExecuting}
                                      onClick={() => void handleAdminSettlePayment(tx)}
                                      className="rounded-full bg-[#A8F0D6] px-2.5 py-1 text-[11px] font-semibold text-[#10182D] hover:bg-[#8FEAFF] cursor-pointer"
                                    >
                                      Settle PAID (Admin)
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 4: ADMIN GOVERNANCE */}
                  {activeTab === 'admin' && isAdmin && (
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-[rgba(168,240,214,0.14)] bg-[#15203B]/60 p-4 space-y-3">
                        <h3 className="text-sm font-semibold text-[#F4F7FB]">
                          Administrasi Katalog Core Engine
                        </h3>
                        <p className="text-xs leading-relaxed text-[#A8B5CF]">
                          Sinkronkan 5 engine inti (`flux-schnell-fast`, `flux-pro-studio`,
                          `upscaler-4x-clarity`, `gemini-flash-image`, `gemini-pro-image`) beserta
                          3 preset Smart Prompt (`commercial-product-studio`,
                          `culinary-editorial-hero`, `upscale-4x-clarity-preserve`) ke database dan
                          catat jejak audit.
                        </p>
                        <button
                          type="button"
                          disabled={isExecuting}
                          onClick={() => void handleSeedCatalog()}
                          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full bg-[#A8F0D6] hover:bg-[#8FEAFF] px-4 py-2 text-xs font-semibold text-[#10182D] transition-colors cursor-pointer"
                        >
                          <Database className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Seed Katalog Model &amp; Preset</span>
                        </button>
                      </div>

                      {/* Admin Unit Economics Margin Guardrail */}
                      <div className="rounded-2xl border border-[rgba(168,240,214,0.12)] bg-[#15203B]/50 p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-xs font-semibold text-[#F4F7FB]">
                            Unit Economics Floor (70% Gross Margin · FX Rp16.000)
                          </h4>
                          <span className="tabular-nums text-[11px] text-[#8B9BB8]">
                            +5% FX · +3% GW
                          </span>
                        </div>
                        <div className="divide-y divide-[rgba(168,240,214,0.10)]">
                          {models.map((m) => {
                            const minPerCreditUsd = calculateMinCreditPriceUsd({
                              cogsApiUsd: m.api_unit_cost_usd,
                              baseModelWeight: m.base_credit_cost,
                            });
                            const bucket100Idr = convertUsdToIdrBucket({
                              priceUsd: minPerCreditUsd * 100,
                              midExchangeRate: 16000,
                            });
                            return (
                              <div
                                key={m.slug}
                                className="flex items-center justify-between gap-2 py-2 text-[11px] tabular-nums"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-medium text-[#F4F7FB]">
                                    {m.display_name}
                                  </p>
                                  <p className="text-[#8B9BB8]">
                                    COGS ${m.api_unit_cost_usd.toFixed(3)} · {m.base_credit_cost} cr
                                  </p>
                                </div>
                                <div className="shrink-0 text-right">
                                  <p className="font-semibold text-[#F2C16B]">
                                    ${minPerCreditUsd.toFixed(4)} / cr
                                  </p>
                                  <p className="text-[#A8F0D6]">
                                    100 cr min Rp{bucket100Idr.toLocaleString('id-ID')}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-medium text-[#8B9BB8]">
                          Admin Audit Logs ({auditLogs.length})
                        </h4>
                        {auditLogs.length === 0 ? (
                          <p className="py-3 text-xs text-[#6F7F9E]">
                            Belum ada log audit admin.
                          </p>
                        ) : (
                          <div className="divide-y divide-[rgba(168,240,214,0.10)] border-y border-[rgba(168,240,214,0.10)]">
                            {auditLogs.map((log) => (
                              <div key={log.id} className="py-2.5 text-xs space-y-0.5">
                                <p className="font-semibold text-[#F4F7FB]">
                                  {log.action}
                                </p>
                                <p className="text-[11px] text-[#8B9BB8] tabular-nums">
                                  {log.created_at.toLocaleString('id-ID')}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
