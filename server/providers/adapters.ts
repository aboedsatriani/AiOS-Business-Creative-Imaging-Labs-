import { GoogleGenAI, type GenerateContentResponse } from '@google/genai';
import type { CompiledPromptPayload } from '../../src/engine/prompt-engine/compiler.ts';
import type {
  AspectRatio,
  ModelConfig,
  OutputResolution,
} from '../../src/types/engine.types.ts';

export interface ProviderExecutionInput {
  model: ModelConfig;
  compiled: CompiledPromptPayload;
  sourceImageUrl?: string;
  sourceImageBase64?: string;
  sourceImageMimeType?: string;
  timeoutMs?: number;
}

export interface GeneratedImageAsset {
  buffer: Buffer;
  mimeType: string;
  seed?: number;
}

export interface ProviderExecutionResult {
  provider: string;
  modelSlug: string;
  providerRequestId: string;
  images: GeneratedImageAsset[];
  latencyMs: number;
}

export class ProviderUpstreamError extends Error {
  public readonly provider: string;
  public readonly statusCode: number;
  public readonly retryable: boolean;

  constructor(provider: string, statusCode: number, message: string) {
    super(`[${provider}] ${message}`);
    this.name = 'ProviderUpstreamError';
    this.provider = provider;
    this.statusCode = statusCode;
    this.retryable = statusCode === 408 || statusCode === 429 || statusCode >= 500;
  }
}

export interface ModelProviderAdapter {
  readonly providerName: string;
  execute(input: ProviderExecutionInput): Promise<ProviderExecutionResult>;
}

const MAX_IMAGE_DOWNLOAD_BYTES = 30 * 1024 * 1024; // 30 MB safeguard
const MODEL_PATH_PATTERN =
  /^[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+){1,3}(?::[a-zA-Z0-9._-]+)?$/;

const FAL_ALLOWED_HOSTS: readonly string[] = [
  'fal.run',
  'fal.media',
  'fal.ai',
  'storage.googleapis.com',
];

const REPLICATE_ALLOWED_HOSTS: readonly string[] = [
  'api.replicate.com',
  'replicate.delivery',
  'pbxt.replicate.delivery',
];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isPrivateOrLocalHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(lower)) {
    const octets = lower.split('.').map(Number);
    if (
      octets[0] === 127 ||
      octets[0] === 10 ||
      octets[0] === 0 ||
      (octets[0] === 169 && octets[1] === 254) ||
      (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
      (octets[0] === 192 && octets[1] === 168)
    ) {
      return true;
    }
  }
  return false;
}

function assertSafeProviderUrl(
  rawUrl: string,
  allowedHostSuffixes: readonly string[],
  provider: string,
): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new ProviderUpstreamError(provider, 502, 'URL upstream tidak valid.');
  }

  if (parsed.protocol !== 'https:') {
    throw new ProviderUpstreamError(
      provider,
      502,
      'URL upstream wajib menggunakan protokol HTTPS.',
    );
  }

  const host = parsed.hostname.toLowerCase();
  if (isPrivateOrLocalHost(host)) {
    throw new ProviderUpstreamError(
      provider,
      502,
      'URL upstream mengarah ke alamat jaringan internal yang tidak diizinkan.',
    );
  }

  const isAllowed = allowedHostSuffixes.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`),
  );
  if (!isAllowed) {
    throw new ProviderUpstreamError(
      provider,
      502,
      `Host upstream "${host}" tidak termasuk dalam daftar domain tepercaya.`,
    );
  }

  return parsed.toString();
}

function assertSafeModelPath(providerModelId: string, provider: string): string {
  const trimmed = providerModelId.trim();
  if (
    !MODEL_PATH_PATTERN.test(trimmed) ||
    trimmed.includes('..')
  ) {
    throw new ProviderUpstreamError(
      provider,
      400,
      `Format providerModelId tidak valid: "${trimmed}".`,
    );
  }
  return trimmed;
}

async function downloadImageBuffer(
  url: string,
  provider: string,
  timeoutMs: number,
  allowedHostSuffixes: readonly string[],
): Promise<GeneratedImageAsset> {
  const safeUrl = assertSafeProviderUrl(url, allowedHostSuffixes, provider);
  const res = await fetch(safeUrl, { signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) {
    throw new ProviderUpstreamError(
      provider,
      res.status,
      `Gagal mengunduh output gambar (${res.status})`,
    );
  }

  const contentLength = Number(res.headers.get('content-length') ?? 0);
  if (contentLength > MAX_IMAGE_DOWNLOAD_BYTES) {
    throw new ProviderUpstreamError(
      provider,
      502,
      'Ukuran file gambar upstream melebihi batas maksimum 30MB.',
    );
  }

  const mimeType = res.headers.get('content-type') ?? 'image/png';
  const arrayBuffer = await res.arrayBuffer();
  if (arrayBuffer.byteLength > MAX_IMAGE_DOWNLOAD_BYTES) {
    throw new ProviderUpstreamError(
      provider,
      502,
      'Ukuran buffer gambar upstream melebihi batas maksimum 30MB.',
    );
  }
  return { buffer: Buffer.from(arrayBuffer), mimeType };
}

export function mapAspectRatioToFalSize(
  ratio: AspectRatio,
  resolution: OutputResolution,
): { width: number; height: number } {
  const base = resolution === '4K' ? 2048 : resolution === '2K' ? 1536 : 1024;
  switch (ratio) {
    case '16:9':
      return { width: base, height: Math.round((base * 9) / 16 / 32) * 32 };
    case '9:16':
      return { width: Math.round((base * 9) / 16 / 32) * 32, height: base };
    case '4:5':
      return { width: Math.round((base * 4) / 5 / 32) * 32, height: base };
    case '3:2':
      return { width: base, height: Math.round((base * 2) / 3 / 32) * 32 };
    case '1:1':
    default:
      return { width: base, height: base };
  }
}

export interface GeminiClientLike {
  models: {
    generateContent(params: {
      model: string;
      contents: {
        parts: Array<
          | { text: string }
          | { inlineData: { mimeType: string; data: string } }
        >;
      };
      config?: {
        responseModalities?: string[];
        imageConfig?: {
          aspectRatio?: string;
          imageSize?: string;
        };
      };
    }): Promise<GenerateContentResponse>;
  };
}

// ============================================================================
// 1. GOOGLE GEMINI IMAGE ADAPTER (server-side @google/genai SDK)
// ============================================================================
export class GeminiImageAdapter implements ModelProviderAdapter {
  public readonly providerName = 'gemini';
  private readonly apiKey: string;
  private readonly clientFactory?: (apiKey: string, timeoutMs: number) => GeminiClientLike;

  constructor(
    apiKey = process.env.GEMINI_API_KEY ?? '',
    clientFactory?: (apiKey: string, timeoutMs: number) => GeminiClientLike,
  ) {
    this.apiKey = apiKey;
    this.clientFactory = clientFactory;
  }

  private createClient(timeoutMs: number): GeminiClientLike {
    if (this.clientFactory) {
      return this.clientFactory(this.apiKey, timeoutMs);
    }
    return new GoogleGenAI({
      apiKey: this.apiKey,
      httpOptions: {
        timeout: timeoutMs,
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }

  private async generateSingle(
    input: ProviderExecutionInput,
    timeoutMs: number,
  ): Promise<{ asset: GeneratedImageAsset; requestId: string }> {
    const { model, compiled, sourceImageBase64, sourceImageMimeType } = input;

    const parts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [{ text: compiled.positivePrompt }];

    if (sourceImageBase64) {
      parts.push({
        inlineData: {
          mimeType: sourceImageMimeType ?? 'image/png',
          data: sourceImageBase64,
        },
      });
    }

    const imageConfig: { aspectRatio: string; imageSize?: string } = {
      aspectRatio: compiled.providerParams.aspectRatio,
    };

    // gemini-2.5-flash-image hanya menerima aspectRatio; seri Gemini 3 mendukung imageSize 1K/2K/4K
    if (!model.providerModelId.includes('2.5-flash-image')) {
      imageConfig.imageSize = compiled.providerParams.resolution;
    }

    const ai = this.createClient(timeoutMs);

    let response: GenerateContentResponse;
    try {
      response = await ai.models.generateContent({
        model: model.providerModelId,
        contents: { parts },
        config: {
          responseModalities: ['IMAGE'],
          imageConfig,
        },
      });
    } catch (error) {
      const status =
        typeof error === 'object' &&
        error !== null &&
        'status' in error &&
        typeof (error as { status?: unknown }).status === 'number'
          ? (error as { status: number }).status
          : 502;
      const msg = error instanceof Error ? error.message : String(error);
      throw new ProviderUpstreamError(
        this.providerName,
        status,
        `Gemini generateContent gagal: ${msg.slice(0, 240)}`,
      );
    }

    const candidateParts = response.candidates?.[0]?.content?.parts ?? [];
    // Lewati thought parts sementara dan temukan inlineData gambar
    const imagePart = candidateParts.find(
      (p) => !p.thought && Boolean(p.inlineData?.data),
    );
    if (!imagePart?.inlineData?.data) {
      throw new ProviderUpstreamError(
        this.providerName,
        502,
        'Gemini tidak mengembalikan payload gambar (kemungkinan terfilter safety).',
      );
    }

    return {
      requestId: response.responseId ?? `gemini-${Date.now()}`,
      asset: {
        buffer: Buffer.from(imagePart.inlineData.data, 'base64'),
        mimeType: imagePart.inlineData.mimeType ?? 'image/png',
        seed: compiled.providerParams.seed,
      },
    };
  }

  public async execute(
    input: ProviderExecutionInput,
  ): Promise<ProviderExecutionResult> {
    if (!this.apiKey) {
      throw new ProviderUpstreamError(
        this.providerName,
        500,
        'GEMINI_API_KEY belum dikonfigurasi.',
      );
    }

    const started = Date.now();
    const timeoutMs = input.timeoutMs ?? 90_000;
    const batchCount = input.compiled.providerParams.batchSize;

    // Gemini menghasilkan 1 gambar per request; jalankan paralel untuk batch > 1
    const results = await Promise.all(
      Array.from({ length: batchCount }, () =>
        this.generateSingle(input, timeoutMs),
      ),
    );

    return {
      provider: this.providerName,
      modelSlug: input.model.slug,
      providerRequestId: results[0].requestId,
      images: results.map((r) => r.asset),
      latencyMs: Date.now() - started,
    };
  }
}

// ============================================================================
// 2. FAL.AI QUEUE ADAPTER (FLUX Schnell / FLUX Pro)
// ============================================================================
export class FalAiAdapter implements ModelProviderAdapter {
  public readonly providerName = 'fal';
  private readonly apiKey: string;
  private readonly pollIntervalMs: number;

  constructor(apiKey = process.env.FAL_KEY ?? '', pollIntervalMs = 1200) {
    this.apiKey = apiKey;
    this.pollIntervalMs = pollIntervalMs;
  }

  public async execute(
    input: ProviderExecutionInput,
  ): Promise<ProviderExecutionResult> {
    if (!this.apiKey) {
      throw new ProviderUpstreamError(
        this.providerName,
        500,
        'FAL_KEY belum dikonfigurasi.',
      );
    }

    const started = Date.now();
    const timeoutMs = input.timeoutMs ?? 90_000;
    const deadline = started + timeoutMs;
    const { model, compiled, sourceImageUrl } = input;
    const safeModelPath = assertSafeModelPath(
      model.providerModelId,
      this.providerName,
    );

    const payload: Record<string, unknown> = {
      prompt: compiled.positivePrompt,
      image_size: mapAspectRatioToFalSize(
        compiled.providerParams.aspectRatio,
        compiled.providerParams.resolution,
      ),
      num_images: compiled.providerParams.batchSize,
      num_inference_steps: compiled.providerParams.steps,
      seed: compiled.providerParams.seed,
      output_format: 'png',
      enable_safety_checker: true,
    };

    if (sourceImageUrl) {
      payload.image_url = sourceImageUrl;
      if (compiled.providerParams.denoisingStrength !== undefined) {
        payload.strength = compiled.providerParams.denoisingStrength;
      }
    }

    // 1. Submit ke Queue API
    const submitRes = await fetch(`https://queue.fal.run/${safeModelPath}`, {
      method: 'POST',
      headers: {
        Authorization: `Key ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify(payload),
    });

    if (!submitRes.ok) {
      const errText = await submitRes.text().catch(() => '');
      throw new ProviderUpstreamError(
        this.providerName,
        submitRes.status,
        `Fal queue submit gagal: ${errText.slice(0, 240)}`,
      );
    }

    const queued = (await submitRes.json()) as {
      request_id: string;
      status_url: string;
      response_url: string;
    };

    const safeStatusUrl = assertSafeProviderUrl(
      queued.status_url,
      FAL_ALLOWED_HOSTS,
      this.providerName,
    );
    const safeResponseUrl = assertSafeProviderUrl(
      queued.response_url,
      FAL_ALLOWED_HOSTS,
      this.providerName,
    );

    // 2. Polling status_url yang dikembalikan langsung oleh Fal
    while (Date.now() < deadline) {
      const statusRes = await fetch(safeStatusUrl, {
        headers: { Authorization: `Key ${this.apiKey}` },
        signal: AbortSignal.timeout(15_000),
      });

      if (!statusRes.ok) {
        throw new ProviderUpstreamError(
          this.providerName,
          statusRes.status,
          `Fal status check gagal (${statusRes.status})`,
        );
      }

      const statusData = (await statusRes.json()) as { status: string };
      if (statusData.status === 'COMPLETED') {
        break;
      }
      if (statusData.status === 'FAILED' || statusData.status === 'CANCELLED') {
        throw new ProviderUpstreamError(
          this.providerName,
          502,
          `Fal job berhenti dengan status ${statusData.status}`,
        );
      }

      await sleep(this.pollIntervalMs);
    }

    if (Date.now() >= deadline) {
      throw new ProviderUpstreamError(
        this.providerName,
        504,
        'Fal queue polling timeout.',
      );
    }

    // 3. Ambil hasil dari response_url lalu unduh segera ke Buffer
    const resultRes = await fetch(safeResponseUrl, {
      headers: { Authorization: `Key ${this.apiKey}` },
      signal: AbortSignal.timeout(20_000),
    });

    if (!resultRes.ok) {
      throw new ProviderUpstreamError(
        this.providerName,
        resultRes.status,
        `Gagal mengambil hasil Fal (${resultRes.status})`,
      );
    }

    const resultJson = (await resultRes.json()) as {
      images?: Array<{ url: string }>;
      seed?: number;
    };

    if (!resultJson.images?.length) {
      throw new ProviderUpstreamError(
        this.providerName,
        502,
        'Fal mengembalikan daftar gambar kosong.',
      );
    }

    const assets = await Promise.all(
      resultJson.images.map(async (img) => {
        const downloaded = await downloadImageBuffer(
          img.url,
          this.providerName,
          25_000,
          FAL_ALLOWED_HOSTS,
        );
        return {
          ...downloaded,
          seed: resultJson.seed ?? compiled.providerParams.seed,
        };
      }),
    );

    return {
      provider: this.providerName,
      modelSlug: model.slug,
      providerRequestId: queued.request_id,
      images: assets,
      latencyMs: Date.now() - started,
    };
  }
}

// ============================================================================
// 3. REPLICATE ADAPTER (4x Upscaler & Model Spesialis)
// ============================================================================
export class ReplicateAdapter implements ModelProviderAdapter {
  public readonly providerName = 'replicate';
  private readonly apiToken: string;
  private readonly pollIntervalMs: number;

  constructor(
    apiToken = process.env.REPLICATE_API_TOKEN ?? '',
    pollIntervalMs = 1500,
  ) {
    this.apiToken = apiToken;
    this.pollIntervalMs = pollIntervalMs;
  }

  public async execute(
    input: ProviderExecutionInput,
  ): Promise<ProviderExecutionResult> {
    if (!this.apiToken) {
      throw new ProviderUpstreamError(
        this.providerName,
        500,
        'REPLICATE_API_TOKEN belum dikonfigurasi.',
      );
    }

    const started = Date.now();
    const timeoutMs = input.timeoutMs ?? 120_000;
    const deadline = started + timeoutMs;
    const { model, compiled, sourceImageUrl } = input;
    const safeModelId = assertSafeModelPath(
      model.providerModelId,
      this.providerName,
    );

    // Mendukung format "owner/name:versionHash" (community) maupun "owner/name" (official)
    const [modelPath, versionHash] = safeModelId.split(':');
    const endpoint = versionHash
      ? 'https://api.replicate.com/v1/predictions'
      : `https://api.replicate.com/v1/models/${modelPath}/predictions`;

    const modelInput: Record<string, unknown> = {
      prompt: compiled.positivePrompt,
      seed: compiled.providerParams.seed,
    };

    if (compiled.negativePrompt) {
      modelInput.negative_prompt = compiled.negativePrompt;
    }

    if (sourceImageUrl) {
      modelInput.image = sourceImageUrl;
    }

    if (model.promptStrategy === 'UPSCALER') {
      modelInput.scale_factor = compiled.providerParams.scaleFactor ?? 4;
      modelInput.creativity = compiled.providerParams.denoisingStrength ?? 0.22;
      modelInput.resemblance = 0.8;
    } else {
      modelInput.aspect_ratio = compiled.providerParams.aspectRatio;
      modelInput.num_outputs = compiled.providerParams.batchSize;
    }

    const createRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiToken}`,
        'Content-Type': 'application/json',
        Prefer: 'wait=60',
        'Cancel-After': '2m',
      },
      signal: AbortSignal.timeout(65_000),
      body: JSON.stringify(
        versionHash
          ? { version: versionHash, input: modelInput }
          : { input: modelInput },
      ),
    });

    if (!createRes.ok) {
      const errText = await createRes.text().catch(() => '');
      throw new ProviderUpstreamError(
        this.providerName,
        createRes.status,
        `Replicate prediction gagal: ${errText.slice(0, 240)}`,
      );
    }

    let prediction = (await createRes.json()) as {
      id: string;
      status: 'starting' | 'processing' | 'succeeded' | 'failed' | 'canceled';
      output?: string | string[] | null;
      error?: string | null;
      urls?: { get?: string };
    };

    // Jika melewati 60 detik sync wait, lanjutkan polling via urls.get
    while (
      (prediction.status === 'starting' ||
        prediction.status === 'processing') &&
      Date.now() < deadline
    ) {
      if (!prediction.urls?.get) break;
      const safePollUrl = assertSafeProviderUrl(
        prediction.urls.get,
        REPLICATE_ALLOWED_HOSTS,
        this.providerName,
      );
      await sleep(this.pollIntervalMs);

      const pollRes = await fetch(safePollUrl, {
        headers: { Authorization: `Bearer ${this.apiToken}` },
        signal: AbortSignal.timeout(15_000),
      });

      if (!pollRes.ok) {
        throw new ProviderUpstreamError(
          this.providerName,
          pollRes.status,
          `Replicate polling gagal (${pollRes.status})`,
        );
      }
      prediction = (await pollRes.json()) as typeof prediction;
    }

    if (prediction.status !== 'succeeded' || !prediction.output) {
      throw new ProviderUpstreamError(
        this.providerName,
        prediction.status === 'failed' ? 502 : 504,
        `Replicate tidak selesai (${prediction.status}): ${prediction.error ?? 'timeout'}`,
      );
    }

    const outputUrls = Array.isArray(prediction.output)
      ? prediction.output
      : [prediction.output];

    const assets = await Promise.all(
      outputUrls.map((url) =>
        downloadImageBuffer(
          url,
          this.providerName,
          25_000,
          REPLICATE_ALLOWED_HOSTS,
        ),
      ),
    );

    return {
      provider: this.providerName,
      modelSlug: model.slug,
      providerRequestId: prediction.id,
      images: assets,
      latencyMs: Date.now() - started,
    };
  }
}

export function resolveProviderAdapter(provider: string): ModelProviderAdapter {
  switch (provider.toLowerCase()) {
    case 'gemini':
      return new GeminiImageAdapter();
    case 'fal':
      return new FalAiAdapter();
    case 'replicate':
      return new ReplicateAdapter();
    default:
      throw new ProviderUpstreamError(
        provider,
        400,
        `Provider adapter "${provider}" belum terdaftar.`,
      );
  }
}
