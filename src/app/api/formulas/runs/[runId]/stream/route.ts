import { resolveVerifiedSession } from '../../../../../../engine/auth/session-verifier.ts';
import {
  getFormulaSsePublisher,
  getMissionChannel,
  getMissionState,
  verifyRunOwnership,
} from '../../../../../../engine/formulas/sse-publisher.ts';
import { createRedisConnection } from '../../../../../../engine/queue/redis-connection.ts';
import type { MissionSseEvent } from '../../../../../../types/formula-ui.types.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RUN_ID_PATTERN =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|(?:run|msn)_[a-f0-9]{16})$/i;

function encodeSse(event: MissionSseEvent): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(event)}\n\n`);
}

function encodeHeartbeat(): Uint8Array {
  return new TextEncoder().encode(`: heartbeat ${Date.now()}\n\n`);
}

/**
 * GET /api/formulas/runs/[runId]/stream
 * 1. Anti-IDOR Ownership Guard (fail-closed verified OAuth session, signed cookie, or run-scoped HMAC token)
 * 2. Instant Replay Snapshot (deliverables, terminal state, or active stage)
 * 3. Live Redis Pub/Sub Subscription (`getMissionChannel(runId)`)
 * 4. 15-second keep-alive heartbeat + clean disconnect on abort/completion
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ runId: string }> },
): Promise<Response> {
  const { runId: rawRunId } = await context.params;
  const runId = typeof rawRunId === 'string' ? rawRunId.trim() : '';

  if (!RUN_ID_PATTERN.test(runId)) {
    return new Response(
      JSON.stringify({ error: 'Format runId tidak valid.' }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      },
    );
  }

  const initialState = await getMissionState(runId);
  const storedRun = getFormulaSsePublisher().getRun(runId);
  if (!initialState || !storedRun) {
    return new Response(
      JSON.stringify({ error: 'Run tidak ditemukan atau sudah kadaluarsa.' }),
      {
        status: 404,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      },
    );
  }

  // Anti-IDOR Guard (fail-closed): pastikan stream hanya bisa dibaca oleh workspace/user pemilik run
  const url = new URL(req.url, 'http://localhost');
  const tokenParam = url.searchParams.get('token');
  const verifiedSession = await resolveVerifiedSession(req);
  const sessionMatchesRun =
    verifiedSession.authenticated &&
    verifiedSession.user &&
    (verifiedSession.user.id === storedRun.userId ||
      verifiedSession.user.id === storedRun.ownerId ||
      (verifiedSession.workspace?.id &&
        verifiedSession.workspace.id === storedRun.ownerId));

  const verifiedOwner =
    Boolean(sessionMatchesRun) || verifyRunOwnership(req, storedRun, tokenParam);

  if (!verifiedOwner) {
    return new Response(
      JSON.stringify({ error: 'Akses stream ditolak.' }),
      {
        status: 403,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      },
    );
  }

  const subscriber = createRedisConnection();
  const channel = getMissionChannel(runId);
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let closed = false;

  const cleanup = async () => {
    if (closed) return;
    closed = true;
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    try {
      await subscriber.unsubscribe(channel);
      await subscriber.quit();
    } catch {
      subscriber.disconnect();
    }
  };

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const safeEnqueue = (chunk: Uint8Array) => {
        if (!closed) {
          try {
            controller.enqueue(chunk);
          } catch {
            void cleanup();
          }
        }
      };

      const safeClose = () => {
        try {
          controller.close();
        } catch {
          // Stream already closed
        }
      };

      // Subscribe before snapshot check so no live event is missed during replay handoff
      await subscriber.subscribe(channel);

      const snapshot = (await getMissionState(runId)) ?? initialState;

      // 1. Replay Snapshot Instan (jika Worker sudah maju sebelum EventSource connect)
      for (const item of snapshot.deliverables) {
        safeEnqueue(
          encodeSse({
            type: 'deliverable',
            item,
            progressPct: snapshot.progressPct,
          }),
        );
      }

      if (snapshot.phase === 'COMPLETED') {
        safeEnqueue(
          encodeSse({
            type: 'completed',
            narrativeStage: snapshot.narrativeStage,
            deliverables: snapshot.deliverables,
          }),
        );
        safeClose();
        await cleanup();
        return;
      }

      if (snapshot.phase === 'FAILED') {
        safeEnqueue(
          encodeSse({
            type: 'failed',
            message: snapshot.errorMessage ?? 'Eksekusi formula gagal.',
            autoRecovered: Boolean(snapshot.autoRecovered),
          }),
        );
        safeClose();
        await cleanup();
        return;
      }

      if (
        snapshot.phase === 'COMPILING' ||
        snapshot.phase === 'GENERATING' ||
        snapshot.phase === 'RENDERING'
      ) {
        safeEnqueue(
          encodeSse({
            type: 'stage',
            phase: snapshot.phase,
            narrativeStage: snapshot.narrativeStage,
            progressPct: snapshot.progressPct,
          }),
        );
      }

      // 2. Dengarkan Redis Pub/Sub secara real-time
      subscriber.on('message', (_ch, message) => {
        try {
          const parsed = JSON.parse(message) as MissionSseEvent;
          safeEnqueue(encodeSse(parsed));

          if (parsed.type === 'completed' || parsed.type === 'failed') {
            safeClose();
            void cleanup();
          }
        } catch {
          // Abaikan payload rusak
        }
      });

      // 3. Heartbeat setiap 15 detik agar proxy tidak memutus stream idle
      heartbeatTimer = setInterval(() => {
        safeEnqueue(encodeHeartbeat());
      }, 15_000);

      // 4. Bersihkan resource saat tab/browser memutus koneksi
      req.signal.addEventListener(
        'abort',
        () => {
          void cleanup();
        },
        { once: true },
      );
    },
    cancel() {
      void cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
