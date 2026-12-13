import crypto from 'node:crypto';

export type EngineUserRole = 'USER' | 'ADMIN';
export type EngineUserTier = 'FREE' | 'PRO';

export interface EngineUser {
  id: string;
  email: string;
  fullName: string | null;
  oauthProvider: 'google' | 'apple';
  role: EngineUserRole;
  tier: EngineUserTier;
  proExpiresAt: Date | null;
  isSuspended: boolean;
  isPrivateRelay?: boolean;
  lastLoginAt?: string | null;
  createdAt?: string;
}

export type EngineAccessErrorCode =
  | 'UNAUTHENTICATED'
  | 'ACCOUNT_SUSPENDED'
  | 'ADMIN_ONLY'
  | 'PRO_REQUIRED'
  | 'ADMIN_SECRET_UNCONFIGURED';

export class EngineAccessError extends Error {
  public readonly code: EngineAccessErrorCode;
  public readonly statusCode: number;

  constructor(
    code: EngineAccessErrorCode,
    message: string,
    statusCode: number,
  ) {
    super(message);
    this.name = 'EngineAccessError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function constantTimeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Menentukan tier efektif pengguna berdasarkan masa berlaku pro_expires_at dan status suspend.
 */
export function resolveEffectiveTier(
  user: Pick<EngineUser, 'tier' | 'proExpiresAt' | 'isSuspended'>,
  now: Date = new Date(),
): EngineUserTier {
  if (user.isSuspended) return 'FREE';
  if (
    user.tier === 'PRO' &&
    user.proExpiresAt &&
    user.proExpiresAt.getTime() > now.getTime()
  ) {
    return 'PRO';
  }
  return 'FREE';
}

/**
 * Guard RBAC ketat khusus ADMIN:
 * - User belum login (null) -> HTTP 401 UNAUTHENTICATED
 * - Akun ditangguhkan -> HTTP 403 ACCOUNT_SUSPENDED
 * - User biasa (FREE maupun PRO) -> HTTP 403 ADMIN_ONLY
 */
export function assertAdminAccess(
  user: EngineUser | null | undefined,
): asserts user is EngineUser {
  if (!user) {
    throw new EngineAccessError(
      'UNAUTHENTICATED',
      'Sesi autentikasi admin tidak ditemukan.',
      401,
    );
  }
  if (user.isSuspended) {
    throw new EngineAccessError(
      'ACCOUNT_SUSPENDED',
      'Akun admin sedang ditangguhkan.',
      403,
    );
  }
  if (user.role !== 'ADMIN') {
    throw new EngineAccessError(
      'ADMIN_ONLY',
      'Akses ditolak: hanya akun dengan peran ADMIN yang diizinkan.',
      403,
    );
  }
}

/**
 * Guard entitlement PRO untuk fitur berbayar.
 */
export function assertProAccess(
  user: EngineUser | null | undefined,
  now: Date = new Date(),
): asserts user is EngineUser {
  if (!user) {
    throw new EngineAccessError(
      'UNAUTHENTICATED',
      'Silakan masuk terlebih dahulu.',
      401,
    );
  }
  if (user.isSuspended) {
    throw new EngineAccessError(
      'ACCOUNT_SUSPENDED',
      'Akun Anda sedang ditangguhkan.',
      403,
    );
  }
  if (resolveEffectiveTier(user, now) !== 'PRO') {
    throw new EngineAccessError(
      'PRO_REQUIRED',
      'Fitur ini memerlukan langganan PRO aktif.',
      403,
    );
  }
}

import {
  getAdminAuthMode,
  verifyIssuedAdminSessionToken,
} from './admin-session.ts';

/**
 * Verifikasi Bearer token server-side (`ADMIN_API_SECRET` atau sesi admin terverifikasi)
 * agar header `x-cil-user-id` tidak pernah dapat dipalsukan oleh klien eksternal.
 */
export function assertValidAdminBearer(headers: Headers): void {
  const configuredSecret = process.env.ADMIN_API_SECRET?.trim();
  const authMode = getAdminAuthMode();

  if (!configuredSecret && !authMode.claimed) {
    throw new EngineAccessError(
      'ADMIN_SECRET_UNCONFIGURED',
      'ADMIN_API_SECRET belum dikonfigurasi di server.',
      503,
    );
  }

  const authHeader = headers.get('authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new EngineAccessError(
      'UNAUTHENTICATED',
      'Header Authorization Bearer wajib disertakan.',
      401,
    );
  }

  const presented = authHeader.slice('Bearer '.length).trim();
  if (!presented) {
    throw new EngineAccessError(
      'UNAUTHENTICATED',
      'Token otorisasi admin kosong.',
      401,
    );
  }

  if (configuredSecret && constantTimeEqual(presented, configuredSecret)) {
    return;
  }

  if (verifyIssuedAdminSessionToken(presented)) {
    return;
  }

  throw new EngineAccessError(
    'ADMIN_ONLY',
    'Kredensial otorisasi admin tidak valid.',
    403,
  );
}
