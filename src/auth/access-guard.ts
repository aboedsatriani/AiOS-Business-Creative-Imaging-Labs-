import { getTierLimits } from '../credits/cost-formula';
import type {
  EngineUser,
  GenerationMode,
  ModelConfig,
  OutputResolution,
  UserTier,
} from '../types/engine.types';

export type AccessErrorCode =
  | 'UNAUTHENTICATED'
  | 'ACCOUNT_SUSPENDED'
  | 'PRO_REQUIRED'
  | 'MODEL_INACTIVE'
  | 'RESOLUTION_LOCKED'
  | 'MODE_LOCKED'
  | 'CONCURRENCY_LIMIT_REACHED'
  | 'INSUFFICIENT_CREDITS'
  | 'ADMIN_ONLY';

export class EngineAccessError extends Error {
  public readonly statusCode: number;
  public readonly code: AccessErrorCode;

  constructor(statusCode: number, code: AccessErrorCode, message: string) {
    super(message);
    this.name = 'EngineAccessError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

/**
 * Menentukan tier efektif real-time: PRO hanya valid jika proExpiresAt masih di masa depan.
 */
export function resolveEffectiveTier(user: EngineUser, now = new Date()): UserTier {
  if (user.tier !== 'PRO') return 'FREE';
  if (!user.proExpiresAt) return 'FREE';
  return user.proExpiresAt.getTime() > now.getTime() ? 'PRO' : 'FREE';
}

/**
 * Guard untuk seluruh endpoint Admin Dashboard & Monitoring
 */
export function assertAdminAccess(user: EngineUser | null): asserts user is EngineUser {
  if (!user) {
    throw new EngineAccessError(401, 'UNAUTHENTICATED', 'Login diperlukan.');
  }
  if (user.isSuspended) {
    throw new EngineAccessError(403, 'ACCOUNT_SUSPENDED', 'Akun dinonaktifkan.');
  }
  if (user.role !== 'ADMIN') {
    throw new EngineAccessError(
      403,
      'ADMIN_ONLY',
      'Akses ditolak. Endpoint ini khusus Administrator.'
    );
  }
}

/**
 * Guard untuk setiap request Generate / Upscale sebelum kredit di-hold
 */
export function assertGenerationEntitlement(params: {
  user: EngineUser | null;
  model: ModelConfig;
  mode: GenerationMode;
  resolution: OutputResolution;
  activeJobsCount: number;
  currentCreditBalance: number;
  requiredCredits: number;
}): { effectiveTier: UserTier } {
  const { user, model, mode, resolution, activeJobsCount, currentCreditBalance, requiredCredits } =
    params;

  if (!user) {
    throw new EngineAccessError(401, 'UNAUTHENTICATED', 'Silakan login dengan Google atau Apple.');
  }
  if (user.isSuspended) {
    throw new EngineAccessError(403, 'ACCOUNT_SUSPENDED', 'Akun Anda sedang ditangguhkan.');
  }
  if (!model.isActive) {
    throw new EngineAccessError(400, 'MODEL_INACTIVE', 'Model AI sedang tidak aktif.');
  }

  const effectiveTier = resolveEffectiveTier(user);
  const limits = getTierLimits(effectiveTier);

  if (model.isProOnly && effectiveTier !== 'PRO') {
    throw new EngineAccessError(
      403,
      'PRO_REQUIRED',
      `Model ${model.displayName} hanya tersedia untuk pengguna PRO.`
    );
  }

  if (!limits.allowedModes.includes(mode)) {
    throw new EngineAccessError(
      403,
      'MODE_LOCKED',
      `Mode ${mode} memerlukan akses PRO.`
    );
  }

  if (!limits.allowedResolutions.includes(resolution)) {
    throw new EngineAccessError(
      403,
      'RESOLUTION_LOCKED',
      `Resolusi ${resolution} memerlukan akses PRO.`
    );
  }

  if (activeJobsCount >= limits.maxConcurrentJobs) {
    throw new EngineAccessError(
      429,
      'CONCURRENCY_LIMIT_REACHED',
      `Batas maksimal ${limits.maxConcurrentJobs} proses bersamaan tercapai.`
    );
  }

  if (currentCreditBalance < requiredCredits) {
    throw new EngineAccessError(
      402,
      'INSUFFICIENT_CREDITS',
      `Kredit tidak cukup. Dibutuhkan ${requiredCredits} kredit, tersisa ${currentCreditBalance}.`
    );
  }

  return { effectiveTier };
}
