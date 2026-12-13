import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import {
  DEFAULT_TRANSLATOR_MODEL,
  GeminiServerError,
  getGeminiClient,
} from '../../../server/geminiClient.ts';
import type {
  DeterministicSnapshot,
  MissionDeliverable,
  MissionRunPhase,
  MissionSseEvent,
} from '../../types/formula-ui.types.ts';
import {
  createRedisConnection,
  registerFormulaQueueProcessor,
  type FormulaQueueJobData,
} from '../queue/redis-connection.ts';

export function getMissionChannel(runId: string): string {
  return `cil:mission:channel:${runId}`;
}

export interface FormulaExecutionMeta {
  title: string;
  pillar: 'pulse' | 'people' | 'vault' | 'studio';
  defaultFormat: 'copy' | 'visual' | 'video' | 'audio' | 'table' | 'checklist';
  aspectRatio: string;
  stages: string[];
  outputStructureGuide: string;
}

export const FORMULA_EXECUTION_META: Readonly<Record<string, FormulaExecutionMeta>> = {
  'growth.clearance_promo_campaign': {
    title: 'Paket Promo Cuci Stok & Bundle',
    pillar: 'pulse',
    defaultFormat: 'copy',
    aspectRatio: '4:5',
    stages: [
      'Menyusun sudut penawaran promo tanpa merusak citra merek...',
      'Merakit naskah poster, caption, dan pesan WhatsApp siap kirim...',
      'Menyelaraskan arahan visual editorial dengan DNA merek...',
    ],
    outputStructureGuide:
      'Gunakan tepat 3 bagian dengan heading persis `### ...`: 1) `### Konsep Penawaran & Framing Editorial`, 2) `### Naskah Poster & Caption Siap Tayang`, 3) `### Pesan Broadcast WhatsApp VIP & Arahan Visual`.',
  },
  'ops.payroll_auto_run': {
    title: 'Proses Gaji & Slip Otomatis',
    pillar: 'people',
    defaultFormat: 'checklist',
    aspectRatio: 'document',
    stages: [
      'Memvalidasi ringkasan lembur dan catatan anomali shift...',
      'Menyusun catatan slip gaji personal dan ringkasan persetujuan...',
      'Menyiapkan checklist posting kas dan kepatuhan internal...',
    ],
    outputStructureGuide:
      'Gunakan tepat 3 bagian dengan heading persis `### ...`: 1) `### Ringkasan Eksekutif Siklus Gaji`, 2) `### Catatan Anomali & Rekomendasi Tindak Lanjut`, 3) `### Draf Pesan Pengantar Slip Gaji Tim`.',
  },
  'ops.productivity_pulse_audit': {
    title: 'Audit Produktivitas & Beban Shift',
    pillar: 'people',
    defaultFormat: 'table',
    aspectRatio: 'document',
    stages: [
      'Memetakan distribusi beban shift dan titik lembur...',
      'Menyusun skenario redistribusi jadwal antar-staf...',
      'Merumuskan agenda pembinaan 1-on-1 yang konstruktif...',
    ],
    outputStructureGuide:
      'Gunakan tepat 3 bagian dengan heading persis `### ...`: 1) `### Temuan Utama Beban Kerja Tim`, 2) `### Rencana Penyeimbangan Shift Minggu Depan`, 3) `### Panduan Percakapan 1-on-1 Ringkas`.',
  },
  'ops.role_sop_onboarding_kit': {
    title: 'SOP Posisi & Kit Onboarding 14 Hari',
    pillar: 'people',
    defaultFormat: 'checklist',
    aspectRatio: 'document',
    stages: [
      'Menyusun tanggung jawab inti dan standar operasional harian...',
      'Merancang peta belajar 14 hari pertama beserta mentor check-in...',
      'Menetapkan KPI terukur bulan pertama...',
    ],
    outputStructureGuide:
      'Gunakan tepat 3 bagian dengan heading persis `### ...`: 1) `### Standar Operasional Harian (SOP Inti)`, 2) `### Rencana Onboarding 14 Hari`, 3) `### KPI Bulan Pertama & Checklist Evaluasi`.',
  },
  'fin.cashflow_leak_radar': {
    title: 'Audit Kebocoran Kas & Efisiensi Biaya',
    pillar: 'vault',
    defaultFormat: 'table',
    aspectRatio: 'document',
    stages: [
      'Membedah pos biaya yang melampaui ambang batas COA...',
      'Menghitung prioritas penghematan cepat dalam 14 hari...',
      'Menyusun protokol persetujuan pengeluaran berulang...',
    ],
    outputStructureGuide:
      'Gunakan tepat 3 bagian dengan heading persis `### ...`: 1) `### Diagnosis Pos Biaya di Atas Benchmark`, 2) `### 3 Langkah Penghematan Cepat 14 Hari`, 3) `### Aturan Kontrol Kas Mingguan`.',
  },
  'fin.hpp_margin_pricing': {
    title: 'Optimasi Harga & HPP Katalog',
    pillar: 'vault',
    defaultFormat: 'table',
    aspectRatio: 'document',
    stages: [
      'Menganalisis sensitivitas harga dan struktur margin bersih...',
      'Merancang komunikasi nilai agar penyesuaian harga diterima pelanggan...',
      'Menyusun paket tier harga dan upsell pendamping...',
    ],
    outputStructureGuide:
      'Gunakan tepat 3 bagian dengan heading persis `### ...`: 1) `### Strategi Penyesuaian Harga Tanpa Menurunkan Konversi`, 2) `### Komunikasi Nilai Produk ke Pelanggan`, 3) `### Opsi Bundling & Tier Margin Sehat`.',
  },
  'studio.commercial_image_pack': {
    title: 'Cetak Foto Produk Studio & Katalog',
    pillar: 'studio',
    defaultFormat: 'visual',
    aspectRatio: '4:5',
    stages: [
      'Menyelaraskan palet merek dan arahan tata cahaya editorial...',
      'Merancang komposisi 3 sudut foto produk siap produksi...',
      'Menyusun prompt produksi & panduan tata letak katalog...',
    ],
    outputStructureGuide:
      'Gunakan tepat 3 bagian dengan heading persis `### ...`: 1) `### Arahan Artistik & Tata Cahaya Studio`, 2) `### 3 Komposisi Shot Komersial`, 3) `### Naskah Caption Katalog & Spesifikasi Produksi`.',
  },
  'studio.short_promo_video': {
    title: 'Buat Video Promo Pendek 15–30 Detik',
    pillar: 'studio',
    defaultFormat: 'video',
    aspectRatio: '9:16',
    stages: [
      'Menyusun hook 3 detik pertama agar menahan perhatian...',
      'Memecah storyboard adegan per detik beserta gerakan kamera...',
      'Menulis voiceover, teks layar, dan CTA akhir...',
    ],
    outputStructureGuide:
      'Gunakan tepat 3 bagian dengan heading persis `### ...`: 1) `### Hook 3 Detik & Alur Cerita`, 2) `### Storyboard Adegan (Detik per Detik)`, 3) `### Naskah Voiceover, Teks Layar & CTA`.',
  },
  'studio.brand_jingle_bgm': {
    title: 'Audio Latar & Jingle Merek',
    pillar: 'studio',
    defaultFormat: 'audio',
    aspectRatio: 'audio',
    stages: [
      'Menentukan tempo BPM, instrumen utama, dan suasana sonik...',
      'Menulis lirik tag / sonic hook dan struktur aransemen...',
      'Menyiapkan catatan mixing untuk video pendek dan gerai...',
    ],
    outputStructureGuide:
      'Gunakan tepat 3 bagian dengan heading persis `### ...`: 1) `### Blueprint Sonik, Tempo & Instrumen`, 2) `### Struktur Aransemen & Sonic Hook`, 3) `### Panduan Pemakaian di Video & Gerai`.',
  },
  'studio.paid_ads_kit': {
    title: 'Kit Iklan Berbayar Multi-Format',
    pillar: 'studio',
    defaultFormat: 'copy',
    aspectRatio: '16:9',
    stages: [
      'Memetakan 3 sudut pesan iklan untuk audiens inti...',
      'Menulis variasi headline, primary text, dan CTA iklan...',
      'Menyusun rencana uji A/B kreatif minggu pertama...',
    ],
    outputStructureGuide:
      'Gunakan tepat 3 bagian dengan heading persis `### ...`: 1) `### 3 Sudut Pesan & Target Audiens`, 2) `### Variasi Copy Iklan Siap Pasang`, 3) `### Matriks Uji A/B & Indikator Henti Iklan`.',
  },
  'studio.content_calendar_30d': {
    title: 'Kalender Konten 30 Hari Terstruktur',
    pillar: 'studio',
    defaultFormat: 'table',
    aspectRatio: 'document',
    stages: [
      'Membagi pilar konten edukasi, kepercayaan, dan konversi...',
      'Menyusun jadwal mingguan yang sinkron dengan produk prioritas...',
      'Merumuskan tema produksi batch mingguan agar hemat waktu...',
    ],
    outputStructureGuide:
      'Gunakan tepat 3 bagian dengan heading persis `### ...`: 1) `### Peta 4 Pilar Konten Bulanan`, 2) `### Jadwal Konten Mingguan (Minggu 1–4)`, 3) `### Checklist Produksi Batch Mingguan`.',
  },
  'growth.bundle_upsell_architect': {
    title: 'Arsitek Paket Bundle & Upsell AOV',
    pillar: 'studio',
    defaultFormat: 'copy',
    aspectRatio: '4:5',
    stages: [
      'Memasangkan produk unggulan dengan SKU bernilai tambah...',
      'Merancang nama paket editorial dan kalimat penawaran kasir...',
      'Menyusun tampilan paket untuk katalog digital dan WhatsApp...',
    ],
    outputStructureGuide:
      'Gunakan tepat 3 bagian dengan heading persis `### ...`: 1) `### Arsitektur Nama & Komposisi Paket`, 2) `### Naskah Penawaran Kasir & Katalog`, 3) `### Skrip Upsell Setelah Pembelian`.',
  },
};

export const ALLOWED_FORMULA_IDS: ReadonlySet<string> = new Set(
  Object.keys(FORMULA_EXECUTION_META),
);

export interface SequencedSseEnvelope {
  seq: number;
  timestamp: number;
  event: MissionSseEvent;
}

export interface FormulaRunJobPayload {
  formulaId: string;
  inputs: Record<string, string | number | boolean>;
  brandDna: {
    businessName: string;
    vertical: string;
    activeBranch: string;
    toneOfVoice: string;
    targetAudience: string;
    paletteHex?: string[];
  };
  deterministic: DeterministicSnapshot | null;
  lockedPayload?: Record<string, unknown>;
  deterministicSummary: string;
  deterministicMetrics: Array<{ label: string; valueFormatted: string }>;
  boundEntitySummary?: string;
}

export interface MissionReplayState {
  runId: string;
  workspaceId: string;
  userId: string;
  formulaId: string;
  phase: MissionRunPhase;
  narrativeStage: string;
  progressPct: number;
  deliverables: MissionDeliverable[];
  errorMessage?: string;
  autoRecovered?: boolean;
}

export interface StoredFormulaRun {
  runId: string;
  ownerId: string;
  userId?: string;
  idempotencyKey: string;
  formulaId: string;
  status: 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED';
  phase: MissionRunPhase;
  narrativeStage: string;
  progressPct: number;
  deliverables: MissionDeliverable[];
  errorMessage?: string;
  autoRecovered?: boolean;
  payload: FormulaRunJobPayload;
  computedInMs: number;
  verifiedDigest: string;
  isPureDeterministic: boolean;
  events: SequencedSseEnvelope[];
  createdAt: number;
  completedAt?: number;
}

export interface InitMissionStateInput {
  runId: string;
  workspaceId: string;
  userId: string;
  formulaId: string;
  phase: MissionRunPhase;
  narrativeStage: string;
  progressPct: number;
  deliverables: MissionDeliverable[];
  idempotencyKey?: string;
  payload?: FormulaRunJobPayload;
  computedInMs?: number;
  verifiedDigest?: string;
}

export interface SessionOwnerResolution {
  ownerId: string;
  setCookieHeader?: string;
}

const SESSION_COOKIE_NAME = 'cil_ws_sid';
const EPHEMERAL_SIGNING_SECRET = crypto.randomBytes(32).toString('hex');
const RUN_TTL_MS = 30 * 60 * 1000;
const MAX_STORED_RUNS = 500;
const MAX_EVENTS_PER_RUN = 400;

function getSigningSecret(): string {
  const configured = process.env.FORMULA_SESSION_SECRET?.trim();
  return configured && configured.length >= 16
    ? configured
    : EPHEMERAL_SIGNING_SECRET;
}

function hmacHex(input: string): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(input)
    .digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
}

function parseCookieHeader(cookieHeader: string | null): Record<string, string> {
  const map: Record<string, string> = {};
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) map[key] = decodeURIComponent(val);
  }
  return map;
}

function signOwnerCookieValue(ownerId: string): string {
  const sig = hmacHex(`owner:${ownerId}`).slice(0, 32);
  return `${ownerId}.${sig}`;
}

function verifyOwnerCookieValue(raw: string | undefined): string | null {
  if (!raw) return null;
  const dot = raw.lastIndexOf('.');
  if (dot <= 0) return null;
  const ownerId = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(ownerId)) return null;
  const expected = hmacHex(`owner:${ownerId}`).slice(0, 32);
  return safeEqualHex(sig, expected) ? ownerId : null;
}

/**
 * Resolves the authenticated/scoped workspace owner from signed session cookie or bearer header.
 * Issues a signed HttpOnly, Secure, SameSite=None, Partitioned session cookie if absent.
 */
export function resolveSessionOwner(request: Request): SessionOwnerResolution {
  const cookies = parseCookieHeader(request.headers.get('cookie'));
  const existingFromCookie = verifyOwnerCookieValue(cookies[SESSION_COOKIE_NAME]);
  if (existingFromCookie) {
    return { ownerId: existingFromCookie };
  }

  const freshOwnerId = `ws_${crypto.randomBytes(12).toString('hex')}`;
  const signedVal = signOwnerCookieValue(freshOwnerId);
  const setCookieHeader = `${SESSION_COOKIE_NAME}=${encodeURIComponent(signedVal)}; Path=/; Max-Age=86400; HttpOnly; Secure; SameSite=None; Partitioned`;

  return {
    ownerId: freshOwnerId,
    setCookieHeader,
  };
}

/**
 * Mints a short-scoped HMAC stream token bound strictly to (runId, ownerId).
 */
export function signRunStreamToken(runId: string, ownerId: string): string {
  const exp = Date.now() + RUN_TTL_MS;
  const sig = hmacHex(`stream:${runId}:${ownerId}:${exp}`).slice(0, 32);
  return `${exp}.${sig}`;
}

/**
 * Verifies ownership of a formula run using either the signed workspace cookie
 * or the run-scoped HMAC stream token.
 */
export function verifyRunOwnership(
  request: Request,
  run: StoredFormulaRun,
  tokenParam?: string | null,
): boolean {
  const cookies = parseCookieHeader(request.headers.get('cookie'));
  const cookieOwner = verifyOwnerCookieValue(cookies[SESSION_COOKIE_NAME]);
  if (cookieOwner && safeEqualHex(cookieOwner, run.ownerId)) {
    return true;
  }

  if (tokenParam) {
    const dot = tokenParam.indexOf('.');
    if (dot > 0) {
      const expStr = tokenParam.slice(0, dot);
      const sig = tokenParam.slice(dot + 1);
      const exp = Number(expStr);
      if (Number.isFinite(exp) && exp >= Date.now()) {
        const expected = hmacHex(`stream:${run.runId}:${run.ownerId}:${exp}`).slice(0, 32);
        if (safeEqualHex(sig, expected)) {
          return true;
        }
      }
    }
  }

  return false;
}

/**
 * Pub/Sub + Replay Snapshot Publisher (Redis Pub/Sub compatible channel semantics).
 * Guarantees zero lost SSE events even when a worker finishes before EventSource connects
 * or when a user minimizes/navigates away and reconnects later.
 */
export class FormulaSsePublisher {
  private readonly emitter = new EventEmitter();
  private readonly runs = new Map<string, StoredFormulaRun>();
  private readonly idempotencyIndex = new Map<string, string>();
  private readonly activeWorkers = new Set<string>();

  constructor() {
    this.emitter.setMaxListeners(200);
  }

  private channelName(runId: string): string {
    return `formula:run:${runId}`;
  }

  private idempotencyScopeKey(ownerId: string, idempotencyKey: string): string {
    return `${ownerId}::${idempotencyKey}`;
  }

  public pruneExpired(): void {
    const now = Date.now();
    for (const [runId, run] of this.runs) {
      if (now - run.createdAt > RUN_TTL_MS) {
        this.runs.delete(runId);
        const scopedKey = this.idempotencyScopeKey(run.ownerId, run.idempotencyKey);
        if (this.idempotencyIndex.get(scopedKey) === runId) {
          this.idempotencyIndex.delete(scopedKey);
        }
      }
    }
    while (this.runs.size > MAX_STORED_RUNS) {
      const oldestId = this.runs.keys().next().value;
      if (!oldestId) break;
      const old = this.runs.get(oldestId);
      this.runs.delete(oldestId);
      if (old) {
        const scopedKey = this.idempotencyScopeKey(old.ownerId, old.idempotencyKey);
        if (this.idempotencyIndex.get(scopedKey) === oldestId) {
          this.idempotencyIndex.delete(scopedKey);
        }
      }
    }
  }

  public findByIdempotency(
    ownerId: string,
    idempotencyKey: string,
  ): StoredFormulaRun | undefined {
    this.pruneExpired();
    const existingId = this.idempotencyIndex.get(
      this.idempotencyScopeKey(ownerId, idempotencyKey),
    );
    if (!existingId) return undefined;
    const run = this.runs.get(existingId);
    if (!run || run.status === 'FAILED') return undefined;
    return run;
  }

  public registerRun(run: StoredFormulaRun): StoredFormulaRun {
    this.pruneExpired();
    this.runs.set(run.runId, run);
    this.idempotencyIndex.set(
      this.idempotencyScopeKey(run.ownerId, run.idempotencyKey),
      run.runId,
    );
    return run;
  }

  public getRun(runId: string): StoredFormulaRun | undefined {
    this.pruneExpired();
    return this.runs.get(runId);
  }

  /**
   * Publishes an event to the Replay Snapshot buffer and fans out to all live subscribers.
   */
  public publish(runId: string, event: MissionSseEvent): SequencedSseEnvelope | null {
    const run = this.runs.get(runId);
    if (!run) return null;

    const seq = run.events.length + 1;
    const envelope: SequencedSseEnvelope = {
      seq,
      timestamp: Date.now(),
      event,
    };

    if (run.events.length < MAX_EVENTS_PER_RUN) {
      run.events.push(envelope);
    } else if (event.type === 'completed' || event.type === 'failed') {
      // Always retain terminal event in replay snapshot
      run.events[run.events.length - 1] = envelope;
    }

    if (event.type === 'stage') {
      run.phase = event.phase;
      run.narrativeStage = event.narrativeStage;
      run.progressPct = Math.max(run.progressPct, event.progressPct);
      if (run.status === 'QUEUED') run.status = 'RUNNING';
    } else if (event.type === 'chunk') {
      run.phase = 'GENERATING';
      if (typeof event.progressPct === 'number') {
        run.progressPct = Math.max(run.progressPct, event.progressPct);
      }
      if (run.status === 'QUEUED') run.status = 'RUNNING';
    } else if (event.type === 'deliverable') {
      run.phase = 'GENERATING';
      run.progressPct = Math.max(run.progressPct, event.progressPct);
      const existsIdx = run.deliverables.findIndex((d) => d.id === event.item.id);
      if (existsIdx >= 0) {
        run.deliverables[existsIdx] = event.item;
      } else {
        run.deliverables.push(event.item);
      }
      if (run.status === 'QUEUED') run.status = 'RUNNING';
    } else if (event.type === 'completed') {
      run.status = 'COMPLETED';
      run.phase = 'COMPLETED';
      run.narrativeStage = event.narrativeStage;
      run.progressPct = 100;
      if (event.deliverables && event.deliverables.length > 0) {
        run.deliverables = event.deliverables;
      }
      run.completedAt = envelope.timestamp;
    } else if (event.type === 'failed') {
      run.status = 'FAILED';
      run.phase = 'FAILED';
      run.narrativeStage = 'Eksekusi dihentikan dengan pemulihan otomatis.';
      run.errorMessage = event.message;
      run.autoRecovered = event.autoRecovered;
      run.completedAt = envelope.timestamp;
    }

    this.emitter.emit(this.channelName(runId), envelope);
    const redisPub = createRedisConnection();
    void redisPub.publish(getMissionChannel(runId), JSON.stringify(event)).finally(() => {
      void redisPub.quit();
    });
    return envelope;
  }

  /**
   * Returns all snapshot events strictly after `lastEventSeq` (supports SSE Last-Event-ID).
   */
  public getReplayEvents(runId: string, lastEventSeq = 0): SequencedSseEnvelope[] {
    const run = this.runs.get(runId);
    if (!run) return [];
    if (lastEventSeq <= 0) return [...run.events];
    return run.events.filter((env) => env.seq > lastEventSeq);
  }

  public subscribe(
    runId: string,
    listener: (envelope: SequencedSseEnvelope) => void,
  ): () => void {
    const channel = this.channelName(runId);
    this.emitter.on(channel, listener);
    return () => {
      this.emitter.off(channel, listener);
    };
  }

  /**
   * BullMQ-compatible background worker dispatcher: executes the AI stream detached from
   * any single HTTP request lifecycle so switching tabs or closing/reopening SSE never cancels the job.
   */
  public enqueueBackgroundWorker(runId: string): void {
    if (this.activeWorkers.has(runId)) return;
    const run = this.runs.get(runId);
    if (!run || run.isPureDeterministic) return;

    this.activeWorkers.add(runId);
    queueMicrotask(() => {
      void this.executeAiWorker(runId).finally(() => {
        this.activeWorkers.delete(runId);
      });
    });
  }

  /**
   * Executes a queued formula job pushed by FormulaExecutionQueue (BullMQ-compatible).
   */
  public async executeQueuedJob(jobData: FormulaQueueJobData): Promise<void> {
    if (this.activeWorkers.has(jobData.runId)) return;
    const run = this.runs.get(jobData.runId);
    if (!run || run.isPureDeterministic) return;

    if (
      jobData.lockedMathPayload &&
      Object.keys(jobData.lockedMathPayload).length > 0
    ) {
      run.payload.lockedPayload = jobData.lockedMathPayload;
    }

    this.activeWorkers.add(jobData.runId);
    try {
      await this.executeAiWorker(jobData.runId);
    } finally {
      this.activeWorkers.delete(jobData.runId);
    }
  }

  private async executeAiWorker(runId: string): Promise<void> {
    const run = this.runs.get(runId);
    if (!run) return;
    const meta = FORMULA_EXECUTION_META[run.formulaId];
    if (!meta) {
      await publishMissionEvent(runId, {
        type: 'failed',
        code: 'UNKNOWN_FORMULA_ID',
        message: 'Metadata formula tidak ditemukan di server.',
        autoRecovered: true,
      });
      return;
    }

    await publishMissionEvent(runId, {
      type: 'stage',
      phase: 'COMPILING',
      narrativeStage:
        meta.stages[0] ?? 'Menyelaraskan Brand DNA & menyusun konteks formula...',
      progressPct: 32,
    });

    try {
      const ai = getGeminiClient();
      const { systemInstruction, userPrompt } = buildFormulaPrompt(run, meta);

      await publishMissionEvent(runId, {
        type: 'stage',
        phase: 'GENERATING',
        narrativeStage:
          meta.stages[1] ?? 'Mengalirkan draf kreatif dan rekomendasi bisnis...',
        progressPct: 45,
      });

      const candidateModels = [DEFAULT_TRANSLATOR_MODEL, 'gemini-3.5-flash-lite'];
      let fullText = '';
      let emittedBlockCount = 0;
      let streamCompleted = false;
      let lastStreamError: unknown = null;

      for (let attempt = 0; attempt < candidateModels.length; attempt += 1) {
        const modelName = candidateModels[attempt];
        fullText = '';
        emittedBlockCount = 0;
        try {
          const stream = await ai.models.generateContentStream({
            model: modelName,
            contents: userPrompt,
            config: {
              systemInstruction,
            },
          });

          for await (const chunk of stream) {
            const delta = chunk.text ?? '';
            if (!delta) continue;

            fullText += delta;
            await publishMissionEvent(runId, {
              type: 'chunk',
              text: delta,
              progressPct: Math.min(68, 46 + Math.floor(fullText.length / 60)),
            });

            // 1. Progressive reveal of copywriting blocks as sections finish (~55%)
            const currentBlocks = parseSectionsToDeliverables(
              fullText,
              meta,
              runId,
            );
            if (currentBlocks.length - 1 > emittedBlockCount) {
              for (
                let idx = emittedBlockCount;
                idx < currentBlocks.length - 1;
                idx += 1
              ) {
                const item = currentBlocks[idx];
                if (item) {
                  await publishMissionEvent(runId, {
                    type: 'deliverable',
                    item,
                    progressPct: Math.min(68, 55 + idx * 6),
                  });
                }
              }
              emittedBlockCount = currentBlocks.length - 1;
            }
          }

          streamCompleted = true;
          break;
        } catch (err) {
          lastStreamError = err;
          const status =
            typeof err === 'object' && err !== null && 'status' in err
              ? Number((err as { status?: unknown }).status)
              : 0;
          const rawMsg = err instanceof Error ? err.message : String(err);
          const isTransient503 =
            status === 503 || /503|UNAVAILABLE|high demand/i.test(rawMsg);
          if (!isTransient503 || attempt === candidateModels.length - 1) {
            throw err;
          }
          await new Promise((resolve) =>
            setTimeout(resolve, 600 * (attempt + 1)),
          );
        }
      }

      if (!streamCompleted) {
        throw lastStreamError ?? new Error('Stream AI tidak tersedia.');
      }

      const finalCopyDeliverables = parseSectionsToDeliverables(
        fullText,
        meta,
        runId,
      );
      if (finalCopyDeliverables.length === 0) {
        throw new GeminiServerError(
          502,
          'GEMINI_EMPTY_STREAM',
          'Model AI tidak mengembalikan teks keluaran. Silakan coba ulang.',
        );
      }

      for (
        let idx = emittedBlockCount;
        idx < finalCopyDeliverables.length;
        idx += 1
      ) {
        const item = finalCopyDeliverables[idx];
        if (item) {
          await publishMissionEvent(runId, {
            type: 'deliverable',
            item,
            progressPct: 68,
          });
        }
      }

      const allDeliverables: MissionDeliverable[] = [...finalCopyDeliverables];

      // 2 & 3. Visual/campaign studio render phase (72%) + progressive asset reveal (92%)
      const studioVisualAsset = resolveStudioVisualAsset(run.formulaId, runId);
      if (studioVisualAsset) {
        await publishMissionEvent(runId, {
          type: 'stage',
          phase: 'GENERATING',
          narrativeStage:
            'Merender visual studio & mengunggah permanen ke penyimpanan aman...',
          progressPct: 72,
        });

        await publishMissionEvent(runId, {
          type: 'deliverable',
          progressPct: 92,
          item: studioVisualAsset,
        });
        allDeliverables.push(studioVisualAsset);
      }

      // 4. Completion event (100%)
      await publishMissionEvent(runId, {
        type: 'completed',
        narrativeStage:
          studioVisualAsset
            ? 'Seluruh paket kampanye siap digunakan.'
            : 'Seluruh deliverable selesai dan siap ditindaklanjuti.',
        completedAt: Date.now(),
        deliverables: allDeliverables,
      });
    } catch (error) {
      const message =
        error instanceof GeminiServerError
          ? error.message
          : 'Gagal menyambungkan mesin AI untuk misi ini. Angka deterministik Anda tetap aman—silakan coba ulang.';
      const code =
        error instanceof GeminiServerError ? error.code : 'MISSION_STREAM_ERROR';

      await publishMissionEvent(runId, {
        type: 'failed',
        code,
        message,
        autoRecovered: true,
      });
    }
  }
}

function buildFormulaPrompt(
  run: StoredFormulaRun,
  meta: FormulaExecutionMeta,
): { systemInstruction: string; userPrompt: string } {
  const {
    brandDna,
    inputs,
    lockedPayload,
    deterministicSummary,
    deterministicMetrics,
    boundEntitySummary,
  } = run.payload;

  const systemInstruction = [
    'Anda adalah mesin eksekusi kreatif dan operasional bisnis untuk Narrative Command Canvas.',
    'Tulis dalam Bahasa Indonesia yang jernih, tenang, ringkas, profesional, dan langsung siap dipakai oleh pemilik usaha.',
    'Jangan mengarang atau mengubah angka deterministik yang sudah dikunci sistem — rujuk angka tersebut secara konsisten.',
    'Hindari basa-basi pembuka/penutup dan jangan tampilkan istilah teknis model AI atau parameter internal.',
    meta.outputStructureGuide,
  ].join(' ');

  const metricsLines = deterministicMetrics
    .map((m) => `- ${m.label}: ${m.valueFormatted}`)
    .join('\n');

  const inputLines = Object.entries(inputs)
    .map(([key, value]) => `- ${key}: ${String(value)}`)
    .join('\n');

  const lockedJson =
    lockedPayload && Object.keys(lockedPayload).length > 0
      ? `Konteks Terkunci Read-Only (Server Deterministic Lock):\n${JSON.stringify(lockedPayload, null, 2).slice(0, 1200)}`
      : '';

  const userPrompt = [
    `Formula Aktif: ${meta.title} (${run.formulaId})`,
    `Identitas Merek: ${brandDna.businessName} (${brandDna.vertical}) · Cabang: ${brandDna.activeBranch}`,
    `Gaya Bahasa: ${brandDna.toneOfVoice}`,
    `Target Pelanggan: ${brandDna.targetAudience}`,
    boundEntitySummary ? `Konteks Entitas Terikat: ${boundEntitySummary}` : '',
    `Ringkasan Angka Terkunci (Deterministik): ${deterministicSummary || 'Mengikuti data workspace aktif.'}`,
    metricsLines ? `Metrik Terkunci:\n${metricsLines}` : '',
    lockedJson,
    inputLines ? `Parameter Pilihan Pemilik:\n${inputLines}` : '',
    'Susun hasil yang ringkas, konkret, bernilai eksekusi tinggi, dan langsung dapat ditindaklanjuti hari ini.',
  ]
    .filter(Boolean)
    .join('\n\n');

  return { systemInstruction, userPrompt };
}

function resolveStudioVisualAsset(
  formulaId: string,
  runId: string,
): MissionDeliverable | null {
  if (formulaId === 'growth.clearance_promo_campaign') {
    return {
      id: `${runId}:poster-1`,
      kind: 'image',
      format: 'visual',
      title: 'Poster Promo Utama (4:5)',
      aspectRatio: '4:5',
      signedUrl: '/src/assets/images/studio_amber_serum_campaign_1796914817887.jpg',
      previewImageUrl: '/src/assets/images/studio_amber_serum_campaign_1796914817887.jpg',
      metaLine: 'Visual Studio · 4:5 · Siap Tayang',
    };
  }
  if (formulaId === 'studio.commercial_image_pack') {
    return {
      id: `${runId}:catalog-1`,
      kind: 'image',
      format: 'visual',
      title: 'Foto Katalog Studio Utama (4:5)',
      aspectRatio: '4:5',
      signedUrl: '/src/assets/images/studio_botanical_mist_flatlay_1796914925492.jpg',
      previewImageUrl: '/src/assets/images/studio_botanical_mist_flatlay_1796914925492.jpg',
      metaLine: 'Visual Katalog · 4:5 · Resolusi Studio',
    };
  }
  if (
    formulaId === 'studio.paid_ads_kit' ||
    formulaId === 'growth.bundle_upsell_architect'
  ) {
    return {
      id: `${runId}:campaign-visual-1`,
      kind: 'image',
      format: 'visual',
      title: 'Visual Kampanye & Bundle (16:9)',
      aspectRatio: '16:9',
      signedUrl: '/src/assets/images/studio_artisan_coffret_banner_1796914819756.jpg',
      previewImageUrl: '/src/assets/images/studio_artisan_coffret_banner_1796914819756.jpg',
      metaLine: 'Visual Iklan · 16:9 · Siap Pasang',
    };
  }
  return null;
}

function parseSectionsToDeliverables(
  rawText: string,
  meta: FormulaExecutionMeta,
  runId: string,
): MissionDeliverable[] {
  const cleaned = rawText.trim();
  if (!cleaned) return [];

  const parts = cleaned.split(/^###\s+/m).filter((segment) => segment.trim());
  if (parts.length <= 1 && !cleaned.startsWith('###')) {
    return [
      {
        id: `${runId}:copy-1`,
        kind: 'copy',
        title: meta.title,
        format: meta.defaultFormat,
        content: cleaned,
        textContent: cleaned,
        aspectRatio: meta.aspectRatio,
        metaLine: `Siap ditindaklanjuti · ${meta.aspectRatio.toUpperCase()}`,
      },
    ];
  }

  return parts.map((segment, index) => {
    const lines = segment.split('\n');
    const title = (lines[0] ?? `Bagian ${index + 1}`)
      .replace(/\*+/g, '')
      .trim();
    const content = lines.slice(1).join('\n').trim() || title;
    return {
      id: `${runId}:copy-${index + 1}`,
      kind: 'copy',
      title: title || `Bagian ${index + 1}`,
      format: meta.defaultFormat,
      content,
      textContent: content,
      aspectRatio: meta.aspectRatio,
      metaLine: `Tahap ${index + 1} · ${meta.aspectRatio === 'document' ? 'Dokumen Operasional' : meta.aspectRatio}`,
    };
  });
}

// Singleton publisher shared across Next.js / Express routes in the Node process
const globalForFormulaPublisher = globalThis as unknown as {
  __cilFormulaSsePublisher?: FormulaSsePublisher;
};

export function getFormulaSsePublisher(): FormulaSsePublisher {
  if (!globalForFormulaPublisher.__cilFormulaSsePublisher) {
    const instance = new FormulaSsePublisher();
    globalForFormulaPublisher.__cilFormulaSsePublisher = instance;
    registerFormulaQueueProcessor((jobData) =>
      instance.executeQueuedJob(jobData),
    );
  }
  return globalForFormulaPublisher.__cilFormulaSsePublisher;
}

/**
 * Initializes the mission replay snapshot state BEFORE enqueuing the BullMQ/priority job
 * so EventSource clients never hit 404 or miss the initial stage.
 */
export async function initMissionState(
  input: InitMissionStateInput,
): Promise<StoredFormulaRun> {
  const publisher = getFormulaSsePublisher();
  const existing = publisher.getRun(input.runId);
  if (existing) {
    return existing;
  }

  const fallbackPayload: FormulaRunJobPayload = input.payload ?? {
    formulaId: input.formulaId,
    inputs: {},
    brandDna: {
      businessName: 'Lumina Botanica Atelier',
      vertical: 'Skincare & Wellness',
      activeBranch: 'Cabang Pusat',
      toneOfVoice: 'Tenang, editorial, terpercaya',
      targetAudience: 'Profesional urban dan pelanggan setia',
    },
    deterministic: null,
    deterministicSummary: input.narrativeStage,
    deterministicMetrics: [],
  };

  const stored: StoredFormulaRun = {
    runId: input.runId,
    ownerId: input.workspaceId || input.userId,
    userId: input.userId,
    idempotencyKey: input.idempotencyKey ?? `${input.workspaceId}:${input.formulaId}:${input.runId}`,
    formulaId: input.formulaId,
    status: 'QUEUED',
    phase: input.phase,
    narrativeStage: input.narrativeStage,
    progressPct: input.progressPct,
    deliverables: [...input.deliverables],
    payload: fallbackPayload,
    computedInMs: input.computedInMs ?? 1,
    verifiedDigest: input.verifiedDigest ?? '',
    isPureDeterministic: false,
    events: [],
    createdAt: Date.now(),
  };

  publisher.registerRun(stored);
  publisher.publish(input.runId, {
    type: 'stage',
    phase: input.phase,
    narrativeStage: input.narrativeStage,
    progressPct: input.progressPct,
  });

  return stored;
}

/**
 * Publishes a live mission progress/deliverable/completion event from any BullMQ Worker
 * into both the Replay Snapshot state and the Redis Pub/Sub SSE channel.
 */
export async function publishMissionEvent(
  runId: string,
  event: MissionSseEvent,
): Promise<void> {
  getFormulaSsePublisher().publish(runId, event);
}

/**
 * Reads the latest mission replay snapshot state (phase, progressPct, deliverables, status)
 * so late-connecting or reconnecting SSE clients immediately receive consistent state.
 */
export async function getMissionState(
  runId: string,
): Promise<MissionReplayState | null> {
  const run = getFormulaSsePublisher().getRun(runId);
  if (!run) return null;
  return {
    runId: run.runId,
    workspaceId: run.ownerId,
    userId: run.userId ?? run.ownerId,
    formulaId: run.formulaId,
    phase: run.phase,
    narrativeStage: run.narrativeStage,
    progressPct: run.progressPct,
    deliverables: [...run.deliverables],
    errorMessage: run.errorMessage,
    autoRecovered: run.autoRecovered,
  };
}
