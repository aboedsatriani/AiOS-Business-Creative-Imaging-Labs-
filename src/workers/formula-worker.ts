/**
 * ============================================================================
 * Creative Imaging Labs™ — Dedicated BullMQ Formula Worker Entry-Point
 * Runs as an isolated process on VPS via PM2 (see ecosystem.config.cjs)
 *
 * 3 Dedicated Execution Lanes:
 *   1. fast-text    -> LLM JSON scripts, copywriting, SOP & deterministic math
 *   2. studio-image -> Multi-model commercial image generation + R2 upload
 *   3. heavy-media  -> Short promo video synthesis, TTS audio & 4x upscaling
 * ============================================================================
 */

import type {
  FormulaWorkerJobPayload,
  MediaPluginResult,
  MultiModalPluginAdapter,
  WorkerQueueLane,
} from '../core/contracts/architecture.contract.ts';
import {
  QUEUE_LANE_NAMES,
  WORKER_LANE_POLICIES,
} from '../core/queue/index.ts';
import { crossPillarEventBus } from '../core/event-bus/index.ts';

export interface WorkerRuntimeConfig {
  redisUrl: string;
  enabledLanes: WorkerQueueLane[];
}

export interface LaneExecutionOutcome {
  runId: string;
  lane: WorkerQueueLane;
  status: 'COMPLETED' | 'FAILED';
  result?: MediaPluginResult;
  error?: string;
  durationMs: number;
}

const registeredAdapters = new Map<string, MultiModalPluginAdapter>();

export function registerMultiModalPlugin(adapter: MultiModalPluginAdapter): void {
  registeredAdapters.set(adapter.providerSlug, adapter);
}

/**
 * Core processor executed for every BullMQ job across the 3 lanes.
 * TODO(ANTIGRAVITY):
 * 1. Load live workspace context from Supabase (`formula_runs`, `business_dna_profiles`, `catalog_items`).
 * 2. Dispatch to registered MultiModalPluginAdapter (Gemini/Claude/Imagen/Veo/ElevenLabs) per lane.
 * 3. Upload binary outputs to private Cloudflare R2 via `R2StorageService.uploadAssetBuffer()`.
 * 4. Persist run output to `public.formula_runs` & `public.creative_assets`, then publish SSE progress via Redis Pub/Sub.
 * 5. Refund credits automatically on provider moderation block or non-retryable failure.
 */
export async function processFormulaLaneJob(
  payload: FormulaWorkerJobPayload,
): Promise<LaneExecutionOutcome> {
  const startedAt = Date.now();
  const providerSlug =
    typeof payload.inputs.providerSlug === 'string'
      ? payload.inputs.providerSlug
      : '';
  const adapter = providerSlug ? registeredAdapters.get(providerSlug) : undefined;

  try {
    let result: MediaPluginResult | undefined;

    if (adapter) {
      result = await adapter.execute(payload.inputs);
    } else {
      // TODO(ANTIGRAVITY): Replace fallback branch with strict adapter registry lookup
      // once production LLM / Image / Video / Audio adapters are wired in src/modules/studio/.
      result = {
        modality:
          payload.lane === 'fast-text'
            ? 'llm_json'
            : payload.lane === 'studio-image'
              ? 'image'
              : 'video',
        providerSlug: providerSlug || `unwired-${payload.lane}`,
        structuredData: {
          runId: payload.runId,
          formulaId: payload.formulaId,
          lane: payload.lane,
          note: 'Awaiting Antigravity production plugin adapter binding',
        },
        latencyMs: Date.now() - startedAt,
      };
    }

    if (payload.lane === 'studio-image' || payload.lane === 'heavy-media') {
      await crossPillarEventBus.emit({
        workspaceId: payload.workspaceId,
        name: 'STUDIO_ASSET_PUBLISHED',
        payload: {
          runId: payload.runId,
          formulaId: payload.formulaId,
          lane: payload.lane,
          providerSlug: result.providerSlug,
        },
      });
    }

    return {
      runId: payload.runId,
      lane: payload.lane,
      status: 'COMPLETED',
      result,
      durationMs: Date.now() - startedAt,
    };
  } catch (err) {
    return {
      runId: payload.runId,
      lane: payload.lane,
      status: 'FAILED',
      error: err instanceof Error ? err.message : 'Worker lane execution error',
      durationMs: Date.now() - startedAt,
    };
  }
}

/**
 * Bootstraps all 3 BullMQ lane workers and attaches graceful shutdown listeners.
 */
export async function startFormulaWorker(
  config?: Partial<WorkerRuntimeConfig>,
): Promise<{
  lanes: WorkerQueueLane[];
  shutdown: () => Promise<void>;
}> {
  const redisUrl = (config?.redisUrl ?? process.env.REDIS_URL ?? '').trim();
  const enabledLanes: WorkerQueueLane[] = config?.enabledLanes ?? [
    'fast-text',
    'studio-image',
    'heavy-media',
  ];

  // TODO(ANTIGRAVITY): Install `bullmq` and `ioredis` on the VPS repo, then replace
  // this bootstrap stub with real BullMQ Worker instances:
  //
  // import { Worker } from 'bullmq';
  // import IORedis from 'ioredis';
  //
  // const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
  // const workers = enabledLanes.map((lane) => {
  //   const policy = WORKER_LANE_POLICIES[lane];
  //   return new Worker<FormulaWorkerJobPayload>(
  //     policy.queueName,
  //     async (job) => processFormulaLaneJob(job.data),
  //     {
  //       connection,
  //       concurrency: policy.concurrency,
  //       lockDuration: policy.lockDurationMs,
  //     },
  //   );
  // });

  const laneSummary = enabledLanes
    .map(
      (lane) =>
        `${lane} (${QUEUE_LANE_NAMES[lane]}, concurrency=${WORKER_LANE_POLICIES[lane].concurrency})`,
    )
    .join(' | ');

  console.info(
    `[CIL-WORKER] Ready lanes: ${laneSummary} | redis=${redisUrl ? 'configured' : 'not-set (skeleton mode)'}`,
  );

  const shutdown = async () => {
    // TODO(ANTIGRAVITY): Await Promise.all(workers.map((w) => w.close())) and connection.quit()
    console.info('[CIL-WORKER] Graceful shutdown complete.');
  };

  return { lanes: enabledLanes, shutdown };
}

// Run standalone only when invoked directly (`tsx src/workers/formula-worker.ts`)
const isDirectEntry =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.endsWith('formula-worker.ts');

if (isDirectEntry) {
  void startFormulaWorker().then(({ shutdown }) => {
    const handleSignal = (signal: string) => {
      console.info(`[CIL-WORKER] Received ${signal}, draining active jobs...`);
      void shutdown().finally(() => process.exit(0));
    };
    process.on('SIGTERM', () => handleSignal('SIGTERM'));
    process.on('SIGINT', () => handleSignal('SIGINT'));
  });
}
