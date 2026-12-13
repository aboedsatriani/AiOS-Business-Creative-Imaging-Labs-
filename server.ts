import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GeminiServerError,
  normalizePromptWithGeminiServer,
} from './server/geminiClient.ts';
import {
  MissionValidationError,
  createMissionJob,
  getMissionJob,
  streamMissionWithGemini,
} from './server/missionStream.ts';
import { POST as handleFormulaRunPost } from './src/app/api/formulas/run/route.ts';
import { GET as handleFormulaStreamGet } from './src/app/api/formulas/runs/[runId]/stream/route.ts';
import { POST as handlePaymentWebhookPost } from './src/app/api/webhooks/[gateway]/route.ts';
import { GET as handleAdminMonitoringGet } from './src/app/api/admin/monitoring/route.ts';
import { PATCH as handleAdminEntitlementPatch } from './src/app/api/admin/users/[userId]/entitlement/route.ts';
import { POST as handleOAuthSyncPost } from './src/app/api/auth/oauth/sync/route.ts';
import {
  GET as handleAuthSessionGet,
  DELETE as handleAuthSessionDelete,
} from './src/app/api/auth/session/route.ts';
import { POST as handleOnboardingProvisionPost } from './src/app/api/onboarding/provision/route.ts';
import {
  POST as handleBillingCheckoutPost,
  GET as handleBillingCheckoutStatusGet,
} from './src/app/api/billing/checkout/route.ts';
import {
  GET as handlePeopleStaffGet,
  POST as handlePeopleStaffPost,
} from './src/app/api/people/staff/route.ts';
import { PATCH as handlePeopleAttendancePatch } from './src/app/api/people/attendance/route.ts';
import {
  GET as handlePeopleAttendanceClockGet,
  POST as handlePeopleAttendanceClockPost,
} from './src/app/api/people/attendance/clock/route.ts';
import { PATCH as handlePeopleAttendanceReviewPatch } from './src/app/api/people/attendance/[logId]/review/route.ts';
import { POST as handlePeoplePayrollCommitPost } from './src/app/api/people/payroll/commit/route.ts';
import {
  GET as handleVaultCashflowGet,
  POST as handleVaultCashflowPost,
} from './src/app/api/vault/cashflow/route.ts';
import {
  GET as handleVaultCatalogGet,
  POST as handleVaultCatalogPost,
  PATCH as handleVaultCatalogPatch,
} from './src/app/api/vault/catalog/route.ts';
import { evaluateRouteGuard } from './middleware.ts';
import {
  claimFirstRunAdminPasscode,
  getAdminAuthMode,
  loginAdminWithPasscode,
} from './src/engine/auth/admin-session.ts';
import {
  PromptPolicyError,
  sanitizeAndValidatePrompt,
} from './src/engine/prompt-engine/policy-guard.ts';
import { detectPromptLanguage } from './src/engine/prompt-engine/normalizer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 60;

interface RateBucket {
  count: number;
  resetAt: number;
}

function createRateLimiter() {
  const buckets = new Map<string, RateBucket>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const existing = buckets.get(key);

    if (!existing || now >= existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
      if (buckets.size > 2000) {
        for (const [bucketKey, bucket] of buckets) {
          if (now >= bucket.resetAt) {
            buckets.delete(bucketKey);
          }
        }
      }
      next();
      return;
    }

    if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
      res.status(429).json({
        error: 'Too many prompt normalization requests. Please wait a moment and try again.',
        code: 'RATE_LIMIT_EXCEEDED',
      });
      return;
    }

    existing.count += 1;
    next();
  };
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(
    express.json({
      limit: '256kb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    }),
  );

  const geminiRateLimit = createRateLimiter();

  // Preserve validated `redirect_intent` cookie across page navigations (anti-open-redirect guard)
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api') || req.method !== 'GET') {
      next();
      return;
    }
    const headers = new Headers();
    const cookieHeader = req.header('cookie');
    if (cookieHeader) headers.set('cookie', cookieHeader);
    const webReq = new globalThis.Request(`http://localhost${req.originalUrl}`, {
      method: 'GET',
      headers,
    });
    const decision = evaluateRouteGuard(webReq);
    if (decision.setCookieHeader) {
      res.setHeader('Set-Cookie', decision.setCookieHeader);
    }
    if (decision.action === 'REDIRECT' && decision.location) {
      res.redirect(307, decision.location);
      return;
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post(
    '/api/auth/oauth/sync',
    geminiRateLimit,
    async (req: Request, res: Response) => {
      try {
        const headers = new Headers({ 'content-type': 'application/json' });
        for (const name of ['cookie', 'authorization', 'origin', 'host', 'x-forwarded-host']) {
          const val = req.header(name);
          if (val) headers.set(name, val);
        }
        const webReq = new globalThis.Request(
          `http://localhost${req.originalUrl}`,
          {
            method: 'POST',
            headers,
            body: JSON.stringify(req.body ?? {}),
          },
        );
        const webRes = await handleOAuthSyncPost(webReq);
        res.status(webRes.status);
        webRes.headers.forEach((value, key) => res.setHeader(key, value));
        res.send(await webRes.text());
      } catch {
        res.status(500).json({ error: 'Gagal menyinkronkan sesi OAuth.' });
      }
    },
  );

  app.get('/api/auth/session', async (req: Request, res: Response) => {
    try {
      const headers = new Headers();
      for (const name of ['cookie', 'authorization']) {
        const val = req.header(name);
        if (val) headers.set(name, val);
      }
      const webReq = new globalThis.Request(`http://localhost${req.originalUrl}`, {
        method: 'GET',
        headers,
      });
      const webRes = await handleAuthSessionGet(webReq);
      res.status(webRes.status);
      webRes.headers.forEach((value, key) => res.setHeader(key, value));
      res.send(await webRes.text());
    } catch {
      res.status(500).json({ error: 'Gagal memeriksa sesi autentikasi.' });
    }
  });

  app.post('/api/auth/logout', async (_req: Request, res: Response) => {
    const webRes = await handleAuthSessionDelete();
    res.status(webRes.status);
    webRes.headers.forEach((value, key) => res.setHeader(key, value));
    res.send(await webRes.text());
  });

  app.delete('/api/auth/session', async (_req: Request, res: Response) => {
    const webRes = await handleAuthSessionDelete();
    res.status(webRes.status);
    webRes.headers.forEach((value, key) => res.setHeader(key, value));
    res.send(await webRes.text());
  });

  app.post(
    '/api/onboarding/provision',
    geminiRateLimit,
    async (req: Request, res: Response) => {
      try {
        const headers = new Headers({ 'content-type': 'application/json' });
        for (const name of ['cookie', 'authorization', 'origin', 'host', 'x-forwarded-host']) {
          const val = req.header(name);
          if (val) headers.set(name, val);
        }
        const webReq = new globalThis.Request(
          `http://localhost${req.originalUrl}`,
          {
            method: 'POST',
            headers,
            body: JSON.stringify(req.body ?? {}),
          },
        );
        const webRes = await handleOnboardingProvisionPost(webReq);
        res.status(webRes.status);
        webRes.headers.forEach((value, key) => res.setHeader(key, value));
        res.send(await webRes.text());
      } catch {
        res.status(500).json({ error: 'Gagal menyiapkan workspace onboarding.' });
      }
    },
  );

  app.post(
    '/api/billing/checkout',
    geminiRateLimit,
    async (req: Request, res: Response) => {
      try {
        const headers = new Headers({ 'content-type': 'application/json' });
        for (const name of [
          'cookie',
          'authorization',
          'idempotency-key',
          'origin',
          'host',
          'x-forwarded-host',
        ]) {
          const val = req.header(name);
          if (val) headers.set(name, val);
        }
        const webReq = new globalThis.Request(
          `http://localhost${req.originalUrl}`,
          {
            method: 'POST',
            headers,
            body: JSON.stringify(req.body ?? {}),
          },
        );
        const webRes = await handleBillingCheckoutPost(webReq);
        res.status(webRes.status);
        webRes.headers.forEach((value, key) => res.setHeader(key, value));
        res.send(await webRes.text());
      } catch {
        res.status(500).json({ error: 'Gagal membuat sesi pembayaran.' });
      }
    },
  );

  app.get('/api/billing/checkout/status', async (req: Request, res: Response) => {
    try {
      const headers = new Headers();
      for (const name of ['cookie', 'authorization']) {
        const val = req.header(name);
        if (val) headers.set(name, val);
      }
      const webReq = new globalThis.Request(`http://localhost${req.originalUrl}`, {
        method: 'GET',
        headers,
      });
      const webRes = await handleBillingCheckoutStatusGet(webReq);
      res.status(webRes.status);
      webRes.headers.forEach((value, key) => res.setHeader(key, value));
      res.send(await webRes.text());
    } catch {
      res.status(500).json({ error: 'Gagal memeriksa status transaksi.' });
    }
  });

  const forwardOperationalRoute =
    (handler: (webReq: globalThis.Request) => Promise<globalThis.Response>) =>
    async (req: Request, res: Response): Promise<void> => {
      try {
        const headers = new Headers();
        for (const name of [
          'content-type',
          'cookie',
          'authorization',
          'origin',
          'host',
          'x-forwarded-host',
          'x-forwarded-for',
        ]) {
          const val = req.header(name);
          if (val) headers.set(name, val);
        }
        const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
        if (hasBody && !headers.has('content-type')) {
          headers.set('content-type', 'application/json');
        }
        const webReq = new globalThis.Request(
          `http://localhost${req.originalUrl}`,
          {
            method: req.method,
            headers,
            body: hasBody ? JSON.stringify(req.body ?? {}) : undefined,
          },
        );
        const webRes = await handler(webReq);
        res.status(webRes.status);
        webRes.headers.forEach((value, key) => res.setHeader(key, value));
        res.send(await webRes.text());
      } catch {
        res.status(500).json({
          error: 'Gagal memproses permintaan operasional workspace.',
          code: 'OPERATIONAL_ROUTE_FAILED',
        });
      }
    };

  app.get('/api/people/staff', forwardOperationalRoute(handlePeopleStaffGet));
  app.post(
    '/api/people/staff',
    geminiRateLimit,
    forwardOperationalRoute(handlePeopleStaffPost),
  );
  app.patch(
    '/api/people/attendance',
    geminiRateLimit,
    forwardOperationalRoute(handlePeopleAttendancePatch),
  );
  app.get(
    '/api/people/attendance/clock',
    forwardOperationalRoute(handlePeopleAttendanceClockGet),
  );
  app.post(
    '/api/people/attendance/clock',
    geminiRateLimit,
    express.raw({ type: 'multipart/form-data', limit: '6mb' }),
    async (req: Request, res: Response) => {
      try {
        const headers = new Headers();
        for (const name of [
          'content-type',
          'cookie',
          'authorization',
          'origin',
          'host',
          'x-forwarded-host',
          'x-forwarded-for',
          'user-agent',
        ]) {
          const val = req.header(name);
          if (val) headers.set(name, val);
        }
        const rawBody = Buffer.isBuffer(req.body)
          ? new Uint8Array(req.body)
          : undefined;
        const webReq = new globalThis.Request(
          `http://localhost${req.originalUrl}`,
          {
            method: 'POST',
            headers,
            body: rawBody,
          },
        );
        const webRes = await handlePeopleAttendanceClockPost(webReq);
        res.status(webRes.status);
        webRes.headers.forEach((value, key) => res.setHeader(key, value));
        res.send(await webRes.text());
      } catch {
        res.status(500).json({
          error: 'Gagal menyimpan bukti foto absensi.',
          code: 'ATTENDANCE_CLOCK_ROUTE_FAILED',
        });
      }
    },
  );
  app.patch(
    '/api/people/attendance/:logId/review',
    geminiRateLimit,
    async (req: Request, res: Response) => {
      try {
        const rawLogId = req.params.logId;
        const logId = typeof rawLogId === 'string' ? rawLogId.trim() : '';
        const headers = new Headers();
        for (const name of [
          'content-type',
          'cookie',
          'authorization',
          'origin',
          'host',
          'x-forwarded-host',
          'x-forwarded-for',
        ]) {
          const val = req.header(name);
          if (val) headers.set(name, val);
        }
        if (!headers.has('content-type')) {
          headers.set('content-type', 'application/json');
        }
        const webReq = new globalThis.Request(
          `http://localhost${req.originalUrl}`,
          {
            method: 'PATCH',
            headers,
            body: JSON.stringify(req.body ?? {}),
          },
        );
        const webRes = await handlePeopleAttendanceReviewPatch(webReq, {
          params: Promise.resolve({ logId }),
        });
        res.status(webRes.status);
        webRes.headers.forEach((value, key) => res.setHeader(key, value));
        res.send(await webRes.text());
      } catch {
        res.status(500).json({
          error: 'Gagal memperbarui status tinjauan absensi.',
          code: 'ATTENDANCE_REVIEW_ROUTE_FAILED',
        });
      }
    },
  );
  app.post(
    '/api/people/payroll/commit',
    geminiRateLimit,
    forwardOperationalRoute(handlePeoplePayrollCommitPost),
  );
  app.get(
    '/api/vault/cashflow',
    forwardOperationalRoute(handleVaultCashflowGet),
  );
  app.post(
    '/api/vault/cashflow',
    geminiRateLimit,
    forwardOperationalRoute(handleVaultCashflowPost),
  );
  app.get(
    '/api/vault/catalog',
    forwardOperationalRoute(handleVaultCatalogGet),
  );
  app.post(
    '/api/vault/catalog',
    geminiRateLimit,
    forwardOperationalRoute(handleVaultCatalogPost),
  );
  app.patch(
    '/api/vault/catalog',
    geminiRateLimit,
    forwardOperationalRoute(handleVaultCatalogPatch),
  );

  app.post('/api/webhooks/:gateway', async (req: Request, res: Response) => {
    try {
      const rawGateway = req.params.gateway;
      const gateway = typeof rawGateway === 'string' ? rawGateway.trim() : '';
      const rawBody =
        (req as Request & { rawBody?: string }).rawBody ??
        JSON.stringify(req.body ?? {});

      const headers = new Headers();
      for (const name of [
        'content-type',
        'x-callback-token',
        'stripe-signature',
        'x-forwarded-for',
      ]) {
        const val = req.header(name);
        if (val) headers.set(name, val);
      }

      const webReq = new globalThis.Request(
        `http://localhost${req.originalUrl}`,
        {
          method: 'POST',
          headers,
          body: rawBody,
        },
      );

      const webRes = await handlePaymentWebhookPost(webReq, {
        params: Promise.resolve({ gateway }),
      });

      res.status(webRes.status);
      webRes.headers.forEach((value, key) => {
        res.setHeader(key, value);
      });
      res.send(await webRes.text());
    } catch {
      res.status(500).json({
        ok: false,
        error: 'Gagal memproses webhook pembayaran.',
        code: 'WEBHOOK_ROUTE_FAILED',
      });
    }
  });

  app.get('/api/admin/auth/status', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(getAdminAuthMode());
  });

  app.post(
    '/api/admin/auth/claim',
    geminiRateLimit,
    (req: Request, res: Response) => {
      try {
        const body = req.body as { passcode?: unknown } | null;
        if (!body || typeof body.passcode !== 'string') {
          res.status(400).json({ error: 'Passcode wajib diisi.' });
          return;
        }
        const issued = claimFirstRunAdminPasscode(body.passcode);
        res.setHeader('Cache-Control', 'no-store');
        res.status(201).json({
          token: issued.token,
          adminId: issued.adminId,
          adminEmail:
            process.env.ADMIN_ALERT_EMAIL?.trim() ||
            'clipopaentertainment@gmail.com',
        });
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Gagal mengklaim passcode admin.';
        res.status(409).json({ error: msg });
      }
    },
  );

  app.post(
    '/api/admin/auth/login',
    geminiRateLimit,
    (req: Request, res: Response) => {
      const body = req.body as { passcode?: unknown } | null;
      if (!body || typeof body.passcode !== 'string') {
        res.status(400).json({ error: 'Passcode wajib diisi.' });
        return;
      }
      const issued = loginAdminWithPasscode(body.passcode);
      if (!issued) {
        res
          .status(403)
          .json({ code: 'ADMIN_ONLY', error: 'Kredensial admin tidak valid.' });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        token: issued.token,
        adminId: issued.adminId,
        adminEmail:
          process.env.ADMIN_ALERT_EMAIL?.trim() ||
          'clipopaentertainment@gmail.com',
      });
    },
  );

  app.get(
    '/api/admin/monitoring',
    geminiRateLimit,
    async (req: Request, res: Response) => {
      try {
        const headers = new Headers();
        for (const name of ['authorization', 'cookie', 'x-forwarded-for']) {
          const val = req.header(name);
          if (val) headers.set(name, val);
        }

        const webReq = new globalThis.Request(
          `http://localhost${req.originalUrl}`,
          {
            method: 'GET',
            headers,
          },
        );

        const webRes = await handleAdminMonitoringGet(webReq);
        res.status(webRes.status);
        webRes.headers.forEach((value, key) => {
          res.setHeader(key, value);
        });
        res.send(await webRes.text());
      } catch {
        res.status(500).json({
          ok: false,
          error: 'Gagal memuat data monitoring admin.',
          code: 'ADMIN_MONITORING_ROUTE_FAILED',
        });
      }
    },
  );

  app.patch(
    '/api/admin/users/:userId/entitlement',
    geminiRateLimit,
    async (req: Request, res: Response) => {
      try {
        const rawUserId = req.params.userId;
        const userId = typeof rawUserId === 'string' ? rawUserId.trim() : '';

        const headers = new Headers();
        for (const name of [
          'content-type',
          'authorization',
          'cookie',
          'origin',
          'host',
          'x-forwarded-host',
          'x-forwarded-for',
        ]) {
          const val = req.header(name);
          if (val) headers.set(name, val);
        }
        if (!headers.has('content-type')) {
          headers.set('content-type', 'application/json');
        }

        const webReq = new globalThis.Request(
          `http://localhost${req.originalUrl}`,
          {
            method: 'PATCH',
            headers,
            body: JSON.stringify(req.body ?? {}),
          },
        );

        const webRes = await handleAdminEntitlementPatch(webReq, {
          params: Promise.resolve({ userId }),
        });
        res.status(webRes.status);
        webRes.headers.forEach((value, key) => {
          res.setHeader(key, value);
        });
        res.send(await webRes.text());
      } catch {
        res.status(500).json({
          ok: false,
          error: 'Gagal memperbarui entitlement pengguna.',
          code: 'ADMIN_ENTITLEMENT_ROUTE_FAILED',
        });
      }
    },
  );

  app.post(
    '/api/formulas/run',
    geminiRateLimit,
    async (req: Request, res: Response) => {
      try {
        const headers = new Headers();
        const forwardedHeaders = [
          'content-type',
          'cookie',
          'idempotency-key',
          'authorization',
          'origin',
          'host',
          'x-forwarded-host',
        ];
        for (const name of forwardedHeaders) {
          const val = req.header(name);
          if (val) headers.set(name, val);
        }
        if (!headers.has('content-type')) {
          headers.set('content-type', 'application/json');
        }

        const webReq = new globalThis.Request(
          `http://localhost${req.originalUrl}`,
          {
            method: 'POST',
            headers,
            body: JSON.stringify(req.body ?? {}),
          },
        );

        const webRes = await handleFormulaRunPost(webReq);
        res.status(webRes.status);
        webRes.headers.forEach((value, key) => {
          res.setHeader(key, value);
        });
        const text = await webRes.text();
        res.send(text);
      } catch {
        res.status(500).json({
          error: 'Gagal memulai eksekusi formula.',
          code: 'FORMULA_RUN_FAILED',
        });
      }
    },
  );

  app.get(
    '/api/formulas/runs/:runId/stream',
    async (req: Request, res: Response) => {
      const rawRunId = req.params.runId;
      const runId = typeof rawRunId === 'string' ? rawRunId.trim() : '';

      const abortController = new AbortController();
      req.on('close', () => {
        abortController.abort();
      });

      try {
        const headers = new Headers();
        for (const name of [
          'cookie',
          'last-event-id',
          'authorization',
        ]) {
          const val = req.header(name);
          if (val) headers.set(name, val);
        }

        const webReq = new globalThis.Request(
          `http://localhost${req.originalUrl}`,
          {
            method: 'GET',
            headers,
            signal: abortController.signal,
          },
        );

        const webRes = await handleFormulaStreamGet(webReq, {
          params: Promise.resolve({ runId }),
        });

        res.status(webRes.status);
        webRes.headers.forEach((value, key) => {
          res.setHeader(key, value);
        });

        if (!webRes.body) {
          res.end();
          return;
        }

        const isSse = webRes.headers
          .get('content-type')
          ?.includes('text/event-stream');
        if (isSse) {
          res.flushHeaders?.();
        }

        const reader = webRes.body.getReader();
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done || res.writableEnded) break;
            if (value) {
              res.write(Buffer.from(value));
            }
          }
        } finally {
          reader.releaseLock();
          if (!res.writableEnded) {
            res.end();
          }
        }
      } catch {
        if (!res.headersSent) {
          res.status(500).json({
            error: 'Gagal membuka aliran SSE formula.',
            code: 'FORMULA_STREAM_ERROR',
          });
        } else if (!res.writableEnded) {
          res.end();
        }
      }
    },
  );

  app.post(
    '/api/missions/start',
    geminiRateLimit,
    (req: Request, res: Response) => {
      try {
        const created = createMissionJob(req.body);
        res.status(201).json(created);
      } catch (error) {
        if (error instanceof MissionValidationError) {
          res.status(error.statusCode).json({
            error: error.message,
            code: error.code,
          });
          return;
        }

        res.status(500).json({
          error: 'Gagal memulai sesi misi AI. Silakan coba kembali.',
          code: 'MISSION_START_FAILED',
        });
      }
    },
  );

  app.get('/api/missions/:jobId/stream', async (req: Request, res: Response) => {
    const rawJobId = req.params.jobId;
    const jobId = typeof rawJobId === 'string' ? rawJobId.trim() : '';
    const job = getMissionJob(jobId);

    if (!job) {
      res.status(404).json({
        error: 'Sesi misi tidak ditemukan atau sudah kedaluwarsa.',
        code: 'MISSION_JOB_NOT_FOUND',
      });
      return;
    }

    await streamMissionWithGemini(req, res, job);
  });

  app.post(
    '/api/gemini/normalize-prompt',
    geminiRateLimit,
    async (req: Request, res: Response) => {
      const body = req.body as {
        prompt?: unknown;
        translatorModel?: unknown;
      } | null;

      if (!body || typeof body.prompt !== 'string') {
        res.status(400).json({
          error: 'Field "prompt" must be a non-empty string.',
          code: 'INVALID_PROMPT_PAYLOAD',
        });
        return;
      }

      if (
        body.translatorModel !== undefined &&
        typeof body.translatorModel !== 'string'
      ) {
        res.status(400).json({
          error: 'Field "translatorModel" must be a string when provided.',
          code: 'INVALID_TRANSLATOR_MODEL',
        });
        return;
      }

      try {
        const cleanPrompt = sanitizeAndValidatePrompt(body.prompt);
        const detectedLanguage = detectPromptLanguage(cleanPrompt);

        if (detectedLanguage === 'en') {
          res.json({
            normalized: cleanPrompt,
            detectedLanguage: 'en',
            usedLlm: false,
          });
          return;
        }

        const normalized = await normalizePromptWithGeminiServer(
          cleanPrompt,
          body.translatorModel,
        );

        res.json({
          normalized,
          detectedLanguage: 'id',
          usedLlm: true,
        });
      } catch (error) {
        if (error instanceof PromptPolicyError) {
          res.status(error.statusCode).json({
            error: error.message,
            code: error.code,
          });
          return;
        }

        if (error instanceof GeminiServerError) {
          res.status(error.statusCode).json({
            error: error.message,
            code: error.code,
          });
          return;
        }

        res.status(500).json({
          error: 'Unexpected error while normalizing prompt.',
          code: 'INTERNAL_SERVER_ERROR',
        });
      }
    },
  );

  // Return clean JSON 404 for unknown API paths
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.', code: 'NOT_FOUND' });
  });

  return app;
}

async function startServer(): Promise<void> {
  const app = createApiApp();
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.resolve(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
        return;
      }
      res.status(404).send('Build output not found. Run npm run build first.');
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

const isDirectEntry =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectEntry) {
  void startServer();
}
