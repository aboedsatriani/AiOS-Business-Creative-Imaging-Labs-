import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import {
  DEFAULT_TRANSLATOR_MODEL,
  GeminiServerError,
  getGeminiClient,
} from './geminiClient.ts';

export type ServerMissionBlockFormat =
  | 'copy'
  | 'visual'
  | 'video'
  | 'audio'
  | 'table'
  | 'checklist';

export interface ServerMissionOutputBlock {
  id: string;
  title: string;
  format: ServerMissionBlockFormat;
  content: string;
  aspectRatio?: string;
  metaLine?: string;
}

interface FormulaServerMeta {
  title: string;
  pillar: 'pulse' | 'people' | 'vault' | 'studio';
  defaultFormat: ServerMissionBlockFormat;
  aspectRatio: string;
  stages: string[];
  outputStructureGuide: string;
}

const FORMULA_SERVER_META: Record<string, FormulaServerMeta> = {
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

export const ALLOWED_MISSION_FORMULA_IDS: ReadonlySet<string> = new Set(
  Object.keys(FORMULA_SERVER_META),
);

export interface StartMissionRequestPayload {
  formulaId: string;
  idempotencyKey: string;
  inputs: Record<string, string | number | boolean>;
  brandDna: {
    businessName: string;
    vertical: string;
    activeBranch: string;
    toneOfVoice: string;
    targetAudience: string;
    paletteHex?: string[];
  };
  deterministicSummary: string;
  deterministicMetrics?: Array<{ label: string; valueFormatted: string }>;
  boundEntitySummary?: string;
}

export interface StoredMissionJob {
  jobId: string;
  idempotencyKey: string;
  formulaId: string;
  payload: StartMissionRequestPayload;
  createdAt: number;
  status: 'PENDING' | 'STREAMING' | 'COMPLETED' | 'FAILED';
}

const JOB_TTL_MS = 15 * 60 * 1000;
const MAX_STORED_JOBS = 500;
const missionJobs = new Map<string, StoredMissionJob>();
const idempotencyIndex = new Map<string, string>();

function pruneExpiredJobs(): void {
  const now = Date.now();
  for (const [id, job] of missionJobs) {
    if (now - job.createdAt > JOB_TTL_MS) {
      missionJobs.delete(id);
      if (idempotencyIndex.get(job.idempotencyKey) === id) {
        idempotencyIndex.delete(job.idempotencyKey);
      }
    }
  }
  while (missionJobs.size >= MAX_STORED_JOBS) {
    const oldestKey = missionJobs.keys().next().value;
    if (!oldestKey) break;
    const old = missionJobs.get(oldestKey);
    missionJobs.delete(oldestKey);
    if (old && idempotencyIndex.get(old.idempotencyKey) === oldestKey) {
      idempotencyIndex.delete(old.idempotencyKey);
    }
  }
}

function clampString(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.replace(/\0/g, '').trim().slice(0, maxLen);
}

export class MissionValidationError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'MissionValidationError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function createMissionJob(rawBody: unknown): {
  jobId: string;
  idempotencyKey: string;
  streamUrl: string;
  formulaId: string;
} {
  if (!rawBody || typeof rawBody !== 'object') {
    throw new MissionValidationError(
      400,
      'INVALID_MISSION_PAYLOAD',
      'Payload misi tidak valid.',
    );
  }

  const body = rawBody as Record<string, unknown>;
  const formulaId = clampString(body.formulaId, 80);
  if (!ALLOWED_MISSION_FORMULA_IDS.has(formulaId)) {
    throw new MissionValidationError(
      400,
      'UNKNOWN_FORMULA_ID',
      `Formula "${formulaId}" tidak terdaftar di Narrative Command Canvas.`,
    );
  }

  const rawKey = clampString(body.idempotencyKey, 96);
  const idempotencyKey =
    rawKey.length >= 8 ? rawKey : `idem_${crypto.randomUUID()}`;

  pruneExpiredJobs();

  const existingId = idempotencyIndex.get(idempotencyKey);
  if (existingId) {
    const existingJob = missionJobs.get(existingId);
    if (existingJob && existingJob.status !== 'FAILED') {
      return {
        jobId: existingJob.jobId,
        idempotencyKey: existingJob.idempotencyKey,
        streamUrl: `/api/missions/${encodeURIComponent(existingJob.jobId)}/stream`,
        formulaId: existingJob.formulaId,
      };
    }
  }

  const rawInputs =
    body.inputs && typeof body.inputs === 'object'
      ? (body.inputs as Record<string, unknown>)
      : {};
  const sanitizedInputs: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(rawInputs).slice(0, 16)) {
    const cleanKey = clampString(k, 48);
    if (!cleanKey) continue;
    if (typeof v === 'string') {
      sanitizedInputs[cleanKey] = clampString(v, 240);
    } else if (typeof v === 'number' && Number.isFinite(v)) {
      sanitizedInputs[cleanKey] = v;
    } else if (typeof v === 'boolean') {
      sanitizedInputs[cleanKey] = v;
    }
  }

  const rawBrand =
    body.brandDna && typeof body.brandDna === 'object'
      ? (body.brandDna as Record<string, unknown>)
      : {};

  const sanitizedMetrics: Array<{ label: string; valueFormatted: string }> = [];
  if (Array.isArray(body.deterministicMetrics)) {
    for (const item of body.deterministicMetrics.slice(0, 8)) {
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        const label = clampString(rec.label, 80);
        const valueFormatted = clampString(rec.valueFormatted, 80);
        if (label && valueFormatted) {
          sanitizedMetrics.push({ label, valueFormatted });
        }
      }
    }
  }

  const payload: StartMissionRequestPayload = {
    formulaId,
    idempotencyKey,
    inputs: sanitizedInputs,
    brandDna: {
      businessName: clampString(
        rawBrand.businessName,
        100,
        'Lumina Botanica Atelier',
      ),
      vertical: clampString(rawBrand.vertical, 100, 'Skincare & Wellness'),
      activeBranch: clampString(rawBrand.activeBranch, 80, 'Cabang Pusat'),
      toneOfVoice: clampString(
        rawBrand.toneOfVoice,
        180,
        'Tenang, editorial, terpercaya',
      ),
      targetAudience: clampString(
        rawBrand.targetAudience,
        180,
        'Profesional urban dan pelanggan setia',
      ),
      paletteHex: Array.isArray(rawBrand.paletteHex)
        ? rawBrand.paletteHex
            .filter((hex): hex is string => typeof hex === 'string')
            .slice(0, 6)
            .map((hex) => hex.slice(0, 16))
        : undefined,
    },
    deterministicSummary: clampString(body.deterministicSummary, 800),
    deterministicMetrics: sanitizedMetrics,
    boundEntitySummary: clampString(body.boundEntitySummary, 400) || undefined,
  };

  const jobId = `msn_${crypto.randomBytes(8).toString('hex')}`;
  const stored: StoredMissionJob = {
    jobId,
    idempotencyKey,
    formulaId,
    payload,
    createdAt: Date.now(),
    status: 'PENDING',
  };

  missionJobs.set(jobId, stored);
  idempotencyIndex.set(idempotencyKey, jobId);

  return {
    jobId,
    idempotencyKey,
    streamUrl: `/api/missions/${encodeURIComponent(jobId)}/stream`,
    formulaId,
  };
}

export function getMissionJob(jobId: string): StoredMissionJob | undefined {
  pruneExpiredJobs();
  return missionJobs.get(jobId);
}

function writeSseEvent(res: Response, eventName: string, data: unknown): void {
  if (res.writableEnded) return;
  res.write(`event: ${eventName}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function parseMarkdownSectionsToBlocks(
  rawText: string,
  meta: FormulaServerMeta,
): ServerMissionOutputBlock[] {
  const cleaned = rawText.trim();
  if (!cleaned) return [];

  const parts = cleaned.split(/^###\s+/m).filter((segment) => segment.trim());
  if (parts.length <= 1 && !cleaned.startsWith('###')) {
    return [
      {
        id: 'blk_1',
        title: meta.title,
        format: meta.defaultFormat,
        content: cleaned,
        aspectRatio: meta.aspectRatio,
        metaLine: `Siap ditindaklanjuti · ${meta.aspectRatio.toUpperCase()}`,
      },
    ];
  }

  return parts.map((segment, index) => {
    const lines = segment.split('\n');
    const title = (lines[0] ?? `Bagian ${index + 1}`).replace(/\*+/g, '').trim();
    const content = lines.slice(1).join('\n').trim();
    return {
      id: `blk_${index + 1}`,
      title: title || `Bagian ${index + 1}`,
      format: meta.defaultFormat,
      content: content || title,
      aspectRatio: meta.aspectRatio,
      metaLine: `Tahap ${index + 1} · ${meta.aspectRatio === 'document' ? 'Dokumen Operasional' : meta.aspectRatio}`,
    };
  });
}

function buildMissionPrompt(job: StoredMissionJob, meta: FormulaServerMeta): {
  systemInstruction: string;
  userPrompt: string;
} {
  const { brandDna, inputs, deterministicSummary, deterministicMetrics, boundEntitySummary } =
    job.payload;

  const systemInstruction = [
    'Anda adalah mesin eksekusi kreatif dan operasional bisnis untuk Narrative Command Canvas.',
    'Tulis dalam Bahasa Indonesia yang jernih, tenang, ringkas, profesional, dan langsung siap dipakai oleh pemilik usaha.',
    'Jangan mengarang atau mengubah angka deterministik yang sudah dikunci sistem — rujuk angka tersebut secara konsisten.',
    'Hindari basa-basi pembuka/penutup dan jangan tampilkan istilah teknis model AI atau parameter internal.',
    meta.outputStructureGuide,
  ].join(' ');

  const metricsLines = (deterministicMetrics ?? [])
    .map((m) => `- ${m.label}: ${m.valueFormatted}`)
    .join('\n');

  const inputLines = Object.entries(inputs)
    .map(([key, value]) => `- ${key}: ${String(value)}`)
    .join('\n');

  const userPrompt = [
    `Formula Aktif: ${meta.title} (${job.formulaId})`,
    `Identitas Merek: ${brandDna.businessName} (${brandDna.vertical}) · Cabang: ${brandDna.activeBranch}`,
    `Gaya Bahasa: ${brandDna.toneOfVoice}`,
    `Target Pelanggan: ${brandDna.targetAudience}`,
    boundEntitySummary ? `Konteks Entitas Terikat: ${boundEntitySummary}` : '',
    `Ringkasan Angka Terkunci (Deterministik): ${deterministicSummary || 'Mengikuti data workspace aktif.'}`,
    metricsLines ? `Metrik Terkunci:\n${metricsLines}` : '',
    inputLines ? `Parameter Pilihan Pemilik:\n${inputLines}` : '',
    'Susun hasil yang ringkas, konkret, bernilai eksekusi tinggi, dan langsung dapat ditindaklanjuti hari ini.',
  ]
    .filter(Boolean)
    .join('\n\n');

  return { systemInstruction, userPrompt };
}

export async function streamMissionWithGemini(
  req: Request,
  res: Response,
  job: StoredMissionJob,
): Promise<void> {
  const meta = FORMULA_SERVER_META[job.formulaId];
  if (!meta) {
    res.status(404).json({ error: 'Formula metadata tidak ditemukan.', code: 'NOT_FOUND' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let clientClosed = false;
  req.on('close', () => {
    clientClosed = true;
  });

  job.status = 'STREAMING';

  writeSseEvent(res, 'stage', {
    type: 'stage',
    stageIndex: 0,
    stageLabel: meta.stages[0] ?? 'Menyiapkan konteks merek dan angka deterministik...',
    progressPercent: 18,
  });

  try {
    const ai = getGeminiClient();
    const { systemInstruction, userPrompt } = buildMissionPrompt(job, meta);

    if (clientClosed) return;

    writeSseEvent(res, 'stage', {
      type: 'stage',
      stageIndex: 1,
      stageLabel: meta.stages[1] ?? 'Menyusun rekomendasi dan draf kreatif...',
      progressPercent: 42,
    });

    const stream = await ai.models.generateContentStream({
      model: DEFAULT_TRANSLATOR_MODEL,
      contents: userPrompt,
      config: {
        systemInstruction,
      },
    });

    let fullText = '';
    let emittedBlockCount = 0;
    let stageTwoSent = false;

    for await (const chunk of stream) {
      if (clientClosed) {
        return;
      }

      const delta = chunk.text ?? '';
      if (!delta) continue;

      fullText += delta;
      writeSseEvent(res, 'chunk', {
        type: 'chunk',
        text: delta,
      });

      const currentBlocks = parseMarkdownSectionsToBlocks(fullText, meta);
      if (!stageTwoSent && fullText.length > 260) {
        stageTwoSent = true;
        writeSseEvent(res, 'stage', {
          type: 'stage',
          stageIndex: 2,
          stageLabel: meta.stages[2] ?? 'Menyempurnakan format akhir siap eksekusi...',
          progressPercent: 78,
        });
      }

      // Emit completed preceding blocks whenever a new ### section starts
      if (currentBlocks.length - 1 > emittedBlockCount) {
        for (let idx = emittedBlockCount; idx < currentBlocks.length - 1; idx += 1) {
          const block = currentBlocks[idx];
          if (block) {
            writeSseEvent(res, 'block', {
              type: 'block',
              block,
              progressPercent: Math.min(92, 55 + (idx + 1) * 14),
            });
          }
        }
        emittedBlockCount = currentBlocks.length - 1;
      }
    }

    if (clientClosed) return;

    const finalBlocks = parseMarkdownSectionsToBlocks(fullText, meta);
    if (finalBlocks.length === 0) {
      throw new GeminiServerError(
        502,
        'GEMINI_EMPTY_STREAM',
        'Model AI tidak mengembalikan teks keluaran. Silakan coba ulang.',
      );
    }

    job.status = 'COMPLETED';
    writeSseEvent(res, 'completed', {
      type: 'completed',
      completedAt: Date.now(),
      blocks: finalBlocks,
    });
    res.end();
  } catch (error) {
    job.status = 'FAILED';
    if (clientClosed) return;

    const message =
      error instanceof GeminiServerError
        ? error.message
        : 'Gagal menyambungkan mesin AI untuk misi ini. Angka deterministik Anda tetap aman—silakan coba ulang.';
    const code =
      error instanceof GeminiServerError ? error.code : 'MISSION_STREAM_ERROR';

    writeSseEvent(res, 'error', {
      type: 'error',
      code,
      message,
    });
    res.end();
  }
}

function writeDefaultSseData(res: Response, data: unknown): void {
  if (res.writableEnded) return;
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

export function createFormulaRun(
  rawBody: unknown,
  headerIdempotencyKey?: string,
): {
  runId: string;
  idempotencyKey: string;
  streamUrl: string;
  formulaId: string;
  deterministic: Record<string, unknown> | null;
  isPureDeterministic: boolean;
  immediateDeliverables: ServerMissionOutputBlock[];
} {
  const bodyObj =
    rawBody && typeof rawBody === 'object'
      ? (rawBody as Record<string, unknown>)
      : {};

  const created = createMissionJob({
    ...bodyObj,
    idempotencyKey:
      headerIdempotencyKey?.trim() ||
      (typeof bodyObj.idempotencyKey === 'string'
        ? bodyObj.idempotencyKey
        : undefined),
  });

  const deterministic =
    bodyObj.deterministic && typeof bodyObj.deterministic === 'object'
      ? (bodyObj.deterministic as Record<string, unknown>)
      : null;

  return {
    runId: created.jobId,
    idempotencyKey: created.idempotencyKey,
    streamUrl: `/api/formulas/runs/${encodeURIComponent(created.jobId)}/stream`,
    formulaId: created.formulaId,
    deterministic,
    isPureDeterministic: false,
    immediateDeliverables: [],
  };
}

export async function streamFormulaRunSse(
  req: Request,
  res: Response,
  job: StoredMissionJob,
): Promise<void> {
  const meta = FORMULA_SERVER_META[job.formulaId];
  if (!meta) {
    res
      .status(404)
      .json({ error: 'Formula metadata tidak ditemukan.', code: 'NOT_FOUND' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let clientClosed = false;
  req.on('close', () => {
    clientClosed = true;
  });

  job.status = 'STREAMING';

  writeDefaultSseData(res, {
    type: 'stage',
    phase: 'COMPILING',
    narrativeStage:
      meta.stages[0] ?? 'Menyelaraskan Brand DNA & menyusun konteks formula...',
    progressPct: 28,
  });

  try {
    const ai = getGeminiClient();
    const { systemInstruction, userPrompt } = buildMissionPrompt(job, meta);

    if (clientClosed) return;

    writeDefaultSseData(res, {
      type: 'stage',
      phase: 'GENERATING',
      narrativeStage:
        meta.stages[1] ?? 'Mengalirkan draf kreatif dan rekomendasi bisnis...',
      progressPct: 48,
    });

    const stream = await ai.models.generateContentStream({
      model: DEFAULT_TRANSLATOR_MODEL,
      contents: userPrompt,
      config: {
        systemInstruction,
      },
    });

    let fullText = '';
    let emittedBlockCount = 0;
    let stageTwoSent = false;

    const toDeliverable = (block: ServerMissionOutputBlock) => ({
      ...block,
      kind: 'copy' as const,
      textContent: block.content,
    });

    for await (const chunk of stream) {
      if (clientClosed) return;

      const delta = chunk.text ?? '';
      if (!delta) continue;

      fullText += delta;
      writeDefaultSseData(res, {
        type: 'chunk',
        text: delta,
        progressPct: Math.min(92, 50 + Math.floor(fullText.length / 45)),
      });

      const currentBlocks = parseMarkdownSectionsToBlocks(fullText, meta);
      if (!stageTwoSent && fullText.length > 260) {
        stageTwoSent = true;
        writeDefaultSseData(res, {
          type: 'stage',
          phase: 'GENERATING',
          narrativeStage:
            meta.stages[2] ?? 'Menyempurnakan deliverable siap pakai...',
          progressPct: 76,
        });
      }

      if (currentBlocks.length - 1 > emittedBlockCount) {
        for (let idx = emittedBlockCount; idx < currentBlocks.length - 1; idx += 1) {
          const item = currentBlocks[idx];
          if (item) {
            writeDefaultSseData(res, {
              type: 'deliverable',
              item: toDeliverable(item),
              progressPct: Math.min(94, 62 + (idx + 1) * 12),
            });
          }
        }
        emittedBlockCount = currentBlocks.length - 1;
      }
    }

    if (clientClosed) return;

    const finalBlocks = parseMarkdownSectionsToBlocks(fullText, meta);
    if (finalBlocks.length === 0) {
      throw new GeminiServerError(
        502,
        'GEMINI_EMPTY_STREAM',
        'Model AI tidak mengembalikan teks keluaran. Silakan coba ulang.',
      );
    }

    const enrichedDeliverables = finalBlocks.map(toDeliverable);

    for (let idx = emittedBlockCount; idx < enrichedDeliverables.length; idx += 1) {
      const item = enrichedDeliverables[idx];
      if (item) {
        writeDefaultSseData(res, {
          type: 'deliverable',
          item,
          progressPct: 96,
        });
      }
    }

    job.status = 'COMPLETED';
    writeDefaultSseData(res, {
      type: 'completed',
      narrativeStage: 'Seluruh deliverable selesai dan siap ditindaklanjuti.',
      completedAt: Date.now(),
      deliverables: enrichedDeliverables,
    });
    res.end();
  } catch (error) {
    job.status = 'FAILED';
    if (clientClosed) return;

    const message =
      error instanceof GeminiServerError
        ? error.message
        : 'Gagal menyambungkan mesin AI untuk misi ini. Angka deterministik Anda tetap aman—silakan coba ulang.';
    const code =
      error instanceof GeminiServerError ? error.code : 'MISSION_STREAM_ERROR';

    writeDefaultSseData(res, {
      type: 'failed',
      code,
      message,
      autoRecovered: true,
    });
    res.end();
  }
}
