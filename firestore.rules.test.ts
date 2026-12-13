import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesSource = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
const blueprint = JSON.parse(fs.readFileSync(path.resolve('firebase-blueprint.json'), 'utf8'));

test('firestore.rules covers every collection declared in firebase-blueprint.json', () => {
  const paths = Object.keys(blueprint.firestore);
  assert.ok(paths.length >= 8);
  for (const collectionPath of paths) {
    const matchDecl = `match ${collectionPath}`;
    assert.ok(
      rulesSource.includes(matchDecl),
      `Missing match block for ${collectionPath} in firestore.rules`,
    );
  }
});

test('Dirty Dozen #1–#4: Identity, RBAC, PII isolation, and unverified email spoof protections', () => {
  // Default-deny global safety net
  assert.ok(rulesSource.includes('match /{document=**}'));
  assert.ok(rulesSource.includes('allow read, write: if false;'));

  // Email spoofing check requires email_verified == true
  assert.ok(rulesSource.includes('request.auth.token.email_verified == true'));

  // Self-registration blocks role/tier escalation & forces USER/FREE/25 credits
  assert.ok(rulesSource.includes("incoming().role == 'USER'"));
  assert.ok(rulesSource.includes("incoming().tier == 'FREE'"));
  assert.ok(rulesSource.includes('incoming().is_suspended == false'));

  // PII isolation: /users only readable by owner or admin (no blanket list)
  assert.ok(rulesSource.includes('allow get: if isValidId(userId) && (isOwner(userId) || isAdmin());'));
  assert.ok(rulesSource.includes('allow list: if isAdmin();'));
});

test('Dirty Dozen #5–#8: Anti-minting, idempotency, atomic credit hold, and refund guards', () => {
  // Immutable credit ledger cannot be deleted
  assert.ok(rulesSource.includes('allow delete: if false;'));

  // Atomic HOLD checks user balance non-negative and matches generation_job credit_cost
  assert.ok(rulesSource.includes("incoming().entry_type == 'HOLD'"));
  assert.ok(rulesSource.includes('getAfter(/databases/$(database)/documents/users/$(request.auth.uid)).data.credit_balance >= 0'));

  // Atomic REFUND requires job status FAILED and exact negative hold cost
  assert.ok(rulesSource.includes("incoming().entry_type == 'REFUND'"));
  assert.ok(rulesSource.includes("getAfter(/databases/$(database)/documents/generation_jobs/$(incoming().job_id)).data.status == 'FAILED'"));

  // PRO-only models blocked for FREE users
  assert.ok(rulesSource.includes("get(/databases/$(database)/documents/users/$(request.auth.uid)).data.tier == 'PRO'"));
});

test('Dirty Dozen #9–#12: Terminal locking, ID poisoning guard, array guarding, and scoped list queries', () => {
  // Terminal state locking on generation_jobs & payment_transactions
  assert.ok(rulesSource.includes("existing().status in ['QUEUED', 'PROCESSING']"));
  assert.ok(rulesSource.includes("existing().status == 'PENDING'"));

  // Path variable hardening regex + max 128 chars
  assert.ok(rulesSource.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')"));
  assert.ok(rulesSource.includes('id.size() <= 128'));

  // Array guarding on output_storage_keys (max 4, string check)
  assert.ok(rulesSource.includes('listVal.size() <= 4'));
  assert.ok(rulesSource.includes('listVal[0] is string'));

  // Scoped list queries enforce resource.data ownership
  assert.ok(rulesSource.includes('allow list: if isSignedIn() && (resource.data.user_id == request.auth.uid || isAdmin());'));
});
