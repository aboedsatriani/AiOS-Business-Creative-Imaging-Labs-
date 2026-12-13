import { EventEmitter } from 'node:events';

export const FORMULA_QUEUE_NAME = 'cil-formula-executions';

interface TtlEntry {
  value: string;
  expiresAt: number | null;
}

export type RedisMessageListener = (channel: string, message: string) => void;

export interface RedisLikeClient {
  get(key: string): Promise<string | null>;
  set(
    key: string,
    value: string,
    mode?: 'EX',
    ttlSeconds?: number,
  ): Promise<'OK'>;
  del(key: string): Promise<number>;
  publish(channel: string, message: string): Promise<number>;
  subscribe(channel: string): Promise<number>;
  unsubscribe(channel?: string): Promise<number>;
  on(event: 'message', listener: RedisMessageListener): void;
  quit(): Promise<'OK'>;
  disconnect(): void;
}

export interface QueueJobOptions {
  jobId?: string;
  priority?: number;
  attempts?: number;
  backoff?: { type: 'exponential' | 'fixed'; delay: number };
  removeOnComplete?: { age?: number; count?: number };
  removeOnFail?: { age?: number; count?: number };
}

export interface FormulaQueueJobData {
  runId: string;
  workspaceId: string;
  userId: string;
  formulaId: string;
  version: string;
  inputs: Record<string, unknown>;
  lockedMathPayload: Record<string, unknown>;
}

interface QueuedTask {
  name: string;
  data: FormulaQueueJobData;
  priority: number;
  attempts: number;
  maxAttempts: number;
  backoffDelayMs: number;
  enqueuedAt: number;
}

type QueueProcessor = (data: FormulaQueueJobData) => Promise<void>;

const MAX_KV_ENTRIES = 5000;

const globalQueueState = globalThis as unknown as {
  __cilRedisKv?: Map<string, TtlEntry>;
  __cilRedisPubSub?: EventEmitter;
  __cilQueuePending?: QueuedTask[];
  __cilQueueActiveIds?: Set<string>;
  __cilQueueProcessor?: QueueProcessor;
  __cilQueueDraining?: boolean;
};

function getKvStore(): Map<string, TtlEntry> {
  if (!globalQueueState.__cilRedisKv) {
    globalQueueState.__cilRedisKv = new Map<string, TtlEntry>();
  }
  return globalQueueState.__cilRedisKv;
}

function getPubSubBus(): EventEmitter {
  if (!globalQueueState.__cilRedisPubSub) {
    const bus = new EventEmitter();
    bus.setMaxListeners(500);
    globalQueueState.__cilRedisPubSub = bus;
  }
  return globalQueueState.__cilRedisPubSub;
}

function getPendingQueue(): QueuedTask[] {
  if (!globalQueueState.__cilQueuePending) {
    globalQueueState.__cilQueuePending = [];
  }
  return globalQueueState.__cilQueuePending;
}

function getActiveJobIds(): Set<string> {
  if (!globalQueueState.__cilQueueActiveIds) {
    globalQueueState.__cilQueueActiveIds = new Set<string>();
  }
  return globalQueueState.__cilQueueActiveIds;
}

function pruneKvStore(store: Map<string, TtlEntry>): void {
  const now = Date.now();
  for (const [k, entry] of store) {
    if (entry.expiresAt !== null && entry.expiresAt <= now) {
      store.delete(k);
    }
  }
  while (store.size > MAX_KV_ENTRIES) {
    const oldest = store.keys().next().value;
    if (!oldest) break;
    store.delete(oldest);
  }
}

/**
 * Returns a Redis-compatible connection handle supporting KV (with EX TTL)
 * and Pub/Sub (`publish`, `subscribe`, `unsubscribe`, `on('message')`, `quit`, `disconnect`).
 */
export function createRedisConnection(): RedisLikeClient {
  const store = getKvStore();
  const bus = getPubSubBus();
  const subscribedChannels = new Map<string, (message: string) => void>();
  const messageListeners = new Set<RedisMessageListener>();

  const teardownAll = () => {
    for (const [ch, handler] of subscribedChannels) {
      bus.off(ch, handler);
    }
    subscribedChannels.clear();
    messageListeners.clear();
  };

  return {
    async get(key: string): Promise<string | null> {
      pruneKvStore(store);
      const entry = store.get(key);
      if (!entry) return null;
      if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
        store.delete(key);
        return null;
      }
      return entry.value;
    },

    async set(
      key: string,
      value: string,
      mode?: 'EX',
      ttlSeconds?: number,
    ): Promise<'OK'> {
      pruneKvStore(store);
      const expiresAt =
        mode === 'EX' && typeof ttlSeconds === 'number' && ttlSeconds > 0
          ? Date.now() + ttlSeconds * 1000
          : null;
      store.set(key, { value, expiresAt });
      return 'OK';
    },

    async del(key: string): Promise<number> {
      return store.delete(key) ? 1 : 0;
    },

    async publish(channel: string, message: string): Promise<number> {
      const count = bus.listenerCount(channel);
      bus.emit(channel, message);
      return count;
    },

    async subscribe(channel: string): Promise<number> {
      if (!subscribedChannels.has(channel)) {
        const handler = (message: string) => {
          for (const listener of messageListeners) {
            listener(channel, message);
          }
        };
        subscribedChannels.set(channel, handler);
        bus.on(channel, handler);
      }
      return subscribedChannels.size;
    },

    async unsubscribe(channel?: string): Promise<number> {
      if (channel) {
        const handler = subscribedChannels.get(channel);
        if (handler) {
          bus.off(channel, handler);
          subscribedChannels.delete(channel);
        }
      } else {
        for (const [ch, handler] of subscribedChannels) {
          bus.off(ch, handler);
        }
        subscribedChannels.clear();
      }
      return subscribedChannels.size;
    },

    on(event: 'message', listener: RedisMessageListener): void {
      if (event === 'message') {
        messageListeners.add(listener);
      }
    },

    async quit(): Promise<'OK'> {
      teardownAll();
      return 'OK';
    },

    disconnect(): void {
      teardownAll();
    },
  };
}

export function registerFormulaQueueProcessor(processor: QueueProcessor): void {
  globalQueueState.__cilQueueProcessor = processor;
}

function scheduleDrain(): void {
  if (globalQueueState.__cilQueueDraining) return;
  globalQueueState.__cilQueueDraining = true;

  queueMicrotask(async () => {
    try {
      const pending = getPendingQueue();
      const activeIds = getActiveJobIds();

      while (pending.length > 0) {
        // Priority queue: smaller number = higher priority (TEAM/SCALE = 1 ahead of SOLO = 10)
        pending.sort(
          (a, b) => a.priority - b.priority || a.enqueuedAt - b.enqueuedAt,
        );
        const task = pending.shift();
        if (!task) break;

        const processor = globalQueueState.__cilQueueProcessor;
        if (!processor) {
          activeIds.delete(task.data.runId);
          continue;
        }

        void (async () => {
          try {
            await processor(task.data);
          } catch {
            if (task.attempts + 1 < task.maxAttempts) {
              const delay = task.backoffDelayMs * 2 ** task.attempts;
              setTimeout(() => {
                pending.push({
                  ...task,
                  attempts: task.attempts + 1,
                });
                scheduleDrain();
              }, delay);
              return;
            }
          } finally {
            activeIds.delete(task.data.runId);
          }
        })();
      }
    } finally {
      globalQueueState.__cilQueueDraining = false;
    }
  });
}

/**
 * BullMQ-compatible priority queue wrapper (`cil-formula-executions`).
 * Enforces subscription tier priority (TEAM/SCALE = 1, SOLO = 10) and exponential retry backoff.
 */
export class FormulaExecutionQueue {
  public readonly name: string;

  constructor(
    name: string = FORMULA_QUEUE_NAME,
    _opts?: { connection?: RedisLikeClient },
  ) {
    this.name = name;
  }

  public async add(
    jobName: string,
    data: FormulaQueueJobData,
    opts?: QueueJobOptions,
  ): Promise<{ id: string; priority: number }> {
    const jobId = opts?.jobId ?? data.runId;
    const priority = opts?.priority ?? 10;
    const activeIds = getActiveJobIds();

    if (!activeIds.has(jobId)) {
      activeIds.add(jobId);
      getPendingQueue().push({
        name: jobName,
        data,
        priority,
        attempts: 0,
        maxAttempts: Math.max(1, opts?.attempts ?? 3),
        backoffDelayMs: opts?.backoff?.delay ?? 3000,
        enqueuedAt: Date.now(),
      });
      scheduleDrain();
    }

    return { id: jobId, priority };
  }

  public async close(): Promise<void> {
    // No external socket to tear down in embedded mode
  }
}
