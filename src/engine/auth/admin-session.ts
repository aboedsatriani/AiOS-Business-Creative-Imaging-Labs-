import crypto from 'node:crypto';
import { constantTimeEqual } from './entitlement-guard.ts';

interface ClaimedAdminCredential {
  saltHex: string;
  hashHex: string;
  claimedAt: string;
}

interface AdminSessionRecord {
  adminId: string;
  createdAt: number;
  expiresAt: number;
}

const SESSION_TTL_MS = 4 * 60 * 60 * 1000; // 4 jam

let claimedCredential: ClaimedAdminCredential | null = null;
const activeSessions = new Map<string, AdminSessionRecord>();

function hashPasscodeWithScrypt(passcode: string, saltHex: string): string {
  return crypto
    .scryptSync(passcode, Buffer.from(saltHex, 'hex'), 64)
    .toString('hex');
}

function pruneExpiredSessions(): void {
  const now = Date.now();
  for (const [token, session] of activeSessions) {
    if (now >= session.expiresAt) {
      activeSessions.delete(token);
    }
  }
}

function issueAdminSessionToken(adminId = 'admin-root'): string {
  pruneExpiredSessions();
  const token = `cil_adm_${crypto.randomBytes(32).toString('hex')}`;
  const now = Date.now();
  activeSessions.set(token, {
    adminId,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  });
  return token;
}

export function getAdminAuthMode(): {
  mode: 'ENV_SECRET' | 'CLAIMED_LOCAL' | 'UNCLAIMED_SETUP';
  envConfigured: boolean;
  claimed: boolean;
} {
  const envConfigured = Boolean(process.env.ADMIN_API_SECRET?.trim());
  if (envConfigured) {
    return { mode: 'ENV_SECRET', envConfigured: true, claimed: true };
  }
  if (claimedCredential) {
    return { mode: 'CLAIMED_LOCAL', envConfigured: false, claimed: true };
  }
  return { mode: 'UNCLAIMED_SETUP', envConfigured: false, claimed: false };
}

/**
 * First-run atomic admin claim (hanya aktif ketika ADMIN_API_SECRET belum diset di env
 * dan belum pernah diklaim). Passcode di-hash menggunakan scrypt + random salt.
 */
export function claimFirstRunAdminPasscode(passcode: string): {
  token: string;
  adminId: string;
} {
  const clean = passcode.trim();
  if (process.env.ADMIN_API_SECRET?.trim()) {
    throw new Error('ADMIN_API_SECRET sudah dikonfigurasi di server; setup awal dikunci.');
  }
  if (claimedCredential) {
    throw new Error('Passcode admin lokal sudah diklaim sebelumnya. Silakan masuk.');
  }
  if (clean.length < 10) {
    throw new Error('Passcode admin wajib minimal 10 karakter.');
  }

  const saltHex = crypto.randomBytes(16).toString('hex');
  const hashHex = hashPasscodeWithScrypt(clean, saltHex);
  claimedCredential = {
    saltHex,
    hashHex,
    claimedAt: new Date().toISOString(),
  };

  return {
    token: issueAdminSessionToken('admin-root'),
    adminId: 'admin-root',
  };
}

/**
 * Verifikasi passcode admin (env ADMIN_API_SECRET selalu lebih diprioritaskan dari fallback lokal)
 * dan menerbitkan Bearer token sesi singkat yang disimpan di memori React klien.
 */
export function loginAdminWithPasscode(passcode: string): {
  token: string;
  adminId: string;
} | null {
  const clean = passcode.trim();
  if (!clean) return null;

  const envSecret = process.env.ADMIN_API_SECRET?.trim();
  if (envSecret) {
    if (!constantTimeEqual(clean, envSecret)) return null;
    return {
      token: issueAdminSessionToken('admin-root'),
      adminId: 'admin-root',
    };
  }

  if (!claimedCredential) return null;
  const computed = hashPasscodeWithScrypt(clean, claimedCredential.saltHex);
  if (!constantTimeEqual(computed, claimedCredential.hashHex)) return null;

  return {
    token: issueAdminSessionToken('admin-root'),
    adminId: 'admin-root',
  };
}

export function verifyIssuedAdminSessionToken(token: string): boolean {
  pruneExpiredSessions();
  const session = activeSessions.get(token);
  if (!session) return false;
  if (Date.now() >= session.expiresAt) {
    activeSessions.delete(token);
    return false;
  }
  return true;
}

export function revokeAdminSessionToken(token: string): void {
  activeSessions.delete(token);
}
