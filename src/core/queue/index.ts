import type {
  FormulaWorkerJobPayload,
  WorkerQueueLane,
} from '../contracts/architecture.contract.ts';

export const QUEUE_LANE_NAMES: Record<WorkerQueueLane, string> = {
  'fast-text': 'cil-lane-fast-text',
  'studio-image': 'cil-lane-studio-image',
  'heavy-media': 'cil-lane-heavy-media',
};

export interface QueueLaneConcurrencyPolicy {
  lane: WorkerQueueLane;
  queueName: string;
  concurrency: number;
  lockDurationMs: number;
  attempts: number;
}

export const WORKER_LANE_POLICIES: Record<
  WorkerQueueLane,
  QueueLaneConcurrencyPolicy
> = {
  'fast-text': {
    lane: 'fast-text',
    queueName: QUEUE_LANE_NAMES['fast-text'],
    concurrency: 12,
    lockDurationMs: 60_000,
    attempts: 3,
  },
  'studio-image': {
    lane: 'studio-image',
    queueName: QUEUE_LANE_NAMES['studio-image'],
    concurrency: 4,
    lockDurationMs: 180_000,
    attempts: 2,
  },
  'heavy-media': {
    lane: 'heavy-media',
    queueName: QUEUE_LANE_NAMES['heavy-media'],
    concurrency: 2,
    lockDurationMs: 600_000,
    attempts: 2,
  },
};

/**
 * Resolves the target BullMQ execution lane for a given Master Formula ID.
 */
export function resolveWorkerLaneForFormula(formulaId: string): WorkerQueueLane {
  if (
    formulaId.includes('video') ||
    formulaId.includes('upscale') ||
    formulaId.includes('audio')
  ) {
    return 'heavy-media';
  }
  if (
    formulaId.includes('image') ||
    formulaId.includes('photoshoot') ||
    formulaId.includes('ads_kit')
  ) {
    return 'studio-image';
  }
  return 'fast-text';
}

export interface QueueEnqueueResult {
  queued: boolean;
  lane: WorkerQueueLane;
  queueName: string;
  jobId: string;
  mode: 'bullmq' | 'dev-fallback';
}

/**
 * Abstraction for enqueuing formula jobs into 3 isolated lanes.
 * TODO(ANTIGRAVITY): Instantiate BullMQ Queue instances backed by process.env.REDIS_URL
 * and dispatch jobs to QUEUE_LANE_NAMES[payload.lane] with exponential backoff.
 */
export async function enqueueFormulaLaneJob(
  payload: FormulaWorkerJobPayload,
): Promise<QueueEnqueueResult> {
  const queueName = QUEUE_LANE_NAMES[payload.lane];
  return {
    queued: true,
    lane: payload.lane,
    queueName,
    jobId: `${payload.lane}:${payload.runId}`,
    mode: 'dev-fallback',
  };
}
