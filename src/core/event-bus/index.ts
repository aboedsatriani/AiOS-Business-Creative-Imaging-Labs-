import crypto from 'node:crypto';
import type {
  CrossPillarEvent,
  CrossPillarEventHandler,
  CrossPillarEventName,
} from '../contracts/architecture.contract.ts';

/**
 * In-process Cross-Pillar Event Bus for local dev & modular domain decoupling.
 * TODO(ANTIGRAVITY): Bridge emit() to Redis Pub/Sub or BullMQ event stream so
 * signals emitted by /workers/formula-worker.ts fan out to all web replicas & SSE streams.
 */
class CrossPillarEventBus {
  private readonly listeners = new Map<
    CrossPillarEventName,
    Set<CrossPillarEventHandler>
  >();

  public subscribe<TPayload = Record<string, unknown>>(
    name: CrossPillarEventName,
    handler: CrossPillarEventHandler<TPayload>,
  ): () => void {
    let set = this.listeners.get(name);
    if (!set) {
      set = new Set();
      this.listeners.set(name, set);
    }
    const wrapped = handler as CrossPillarEventHandler;
    set.add(wrapped);
    return () => {
      set?.delete(wrapped);
    };
  }

  public async emit<TPayload = Record<string, unknown>>(input: {
    workspaceId: string;
    branchId?: string;
    name: CrossPillarEventName;
    payload: TPayload;
  }): Promise<CrossPillarEvent<TPayload>> {
    const event: CrossPillarEvent<TPayload> = {
      eventId: crypto.randomUUID(),
      workspaceId: input.workspaceId,
      branchId: input.branchId,
      name: input.name,
      occurredAt: new Date().toISOString(),
      payload: input.payload,
    };

    const handlers = this.listeners.get(input.name);
    if (handlers && handlers.size > 0) {
      await Promise.allSettled(
        Array.from(handlers).map((fn) => Promise.resolve(fn(event as CrossPillarEvent))),
      );
    }

    return event;
  }
}

export const crossPillarEventBus = new CrossPillarEventBus();
export type { CrossPillarEvent, CrossPillarEventName, CrossPillarEventHandler };
