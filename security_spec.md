# Core Engine Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants

1. **Identity & PII Isolation (`/users/{userId}`)**:
   - A user can only read their own `/users/{userId}` document (`request.auth.uid == userId`) or be an verified Admin. No blanket `list` on `/users` for non-admins.
   - Self-registration MUST enforce `role == 'USER'`, `tier == 'FREE'`, `is_suspended == false`, and `credit_balance == 25` atomically paired with the one-time idempotent `credit_ledger/welcome_{uid}` BONUS entry (`+25` credits).
   - Users can never escalate `role`, `tier`, `is_suspended`, or alter immutable `id`, `created_at`, `oauth_provider`, `oauth_provider_id`.
2. **Atomic Credit Balance & Anti-Double-Spend (`/credit_ledger/{ledgerId}` + `/users/{userId}`)**:
   - `credit_ledger` entries are NEVER deletable (`allow delete: if false`).
   - A `HOLD` entry MUST use document ID `hold_{jobId}`, have `amount < 0`, reference a newly created `generation_jobs/{jobId}` in the same transaction (`existsAfter`), and atomically decrement `users/{uid}.credit_balance` by the exact `amount` while guaranteeing `credit_balance >= 0`.
   - `HOLD` -> `DEBIT` transition may ONLY mutate `entry_type` from `'HOLD'` to `'DEBIT'` when `generation_jobs/{jobId}` is `'COMPLETED'`.
   - `REFUND` entry MUST use document ID `refund_{jobId}`, have `amount == -get(hold_{jobId}).data.amount`, require `generation_jobs/{jobId}` status `'FAILED'`, and atomically restore `users/{uid}.credit_balance`.
   - `TOPUP`, `EXPIRE`, and `ADMIN_ADJUST` entries are strictly Admin-only.
3. **Job Queue Integrity & Terminal State Locking (`/generation_jobs/{jobId}`)**:
   - Every new job MUST reference an active `/model_registry/{modelId}` document (`exists(...) && get(...).data.is_active == true`), have `status == 'QUEUED'`, `credit_cost > 0`, and an atomic matching `credit_ledger/hold_{jobId}` write (`existsAfter`).
   - Once a job reaches terminal state (`COMPLETED` or `FAILED`), no non-admin updates are permitted.
4. **Catalog & Presets Integrity (`/model_registry/{modelId}`, `/prompt_presets/{presetId}`)**:
   - Active documents (`is_active == true`) are readable; inactive documents and all mutations are strictly Admin-only.
5. **Payment & Admin Audit Isolation (`/payment_transactions/{txId}`, `/admin_audit_logs/{logId}`)**:
   - Users can read only their own `payment_transactions` and create `PENDING` checkout records with `credits_granted == 0` and `pro_days_granted == 0`. Settlement (`PAID`/`REFUNDED`) is Admin-only and terminal states are locked.
   - `/admin_audit_logs` is strictly Admin-only read/create, never updatable or deletable.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)

| # | Attack Class | Target Path | Adversarial Payload / Action | Violated Pillar |
|---|---|---|---|---|
| 1 | Self-Role Escalation | `POST /users/{uid}` | `{ role: "ADMIN", tier: "PRO", credit_balance: 999999, ... }` | Tiered Identity / RBAC |
| 2 | Ghost Field Shadow Update | `PATCH /users/{uid}` | `{ full_name: "Hacker", isVerified: true, updated_at: serverTimestamp() }` | Validation Blueprint (`hasOnly`) |
| 3 | Unverified Email Admin Spoof | `POST /model_registry/hack` | Auth token `email: "clipopaentertainment@gmail.com"`, `email_verified: false` | Email Verification Gate |
| 4 | PII Blanket Read | `GET /users/{otherUid}` | Authenticated as `uidA` reading `uidB`'s email/profile | PII Isolation |
| 5 | Arbitrary Credit Minting | `POST /credit_ledger/free_money` | `{ user_id: uid, entry_type: "TOPUP", amount: 50000, ... }` | Anti-Minting / RBAC |
| 6 | Duplicate Welcome Bonus | `POST /credit_ledger/welcome2_{uid}` | `{ user_id: uid, entry_type: "BONUS", amount: 25, ... }` | Idempotency & Atomicity |
| 7 | Orphaned Job Without Credit Hold | `POST /generation_jobs/{jobId}` | Creating job without atomic `credit_ledger/hold_{jobId}` in same transaction | Atomicity Guarantee (`existsAfter`) |
| 8 | Phantom Refund Without Failed Job | `POST /credit_ledger/refund_{jobId}` | Claiming refund while job is `QUEUED` or `COMPLETED` | State Integrity / Atomicity |
| 9 | Terminal State Tampering | `PATCH /generation_jobs/{completedJobId}` | Updating `status` from `COMPLETED` back to `FAILED` to trigger refund | Terminal State Locking |
| 10 | Document ID Poisoning | `POST /generation_jobs/../../etc$passwd` | Invalid characters or >128 char doc ID | Path Variable Hardening (`isValidId`) |
| 11 | Value Poisoning (Oversized / Wrong Type) | `PATCH /generation_jobs/{jobId}` | Updating `output_storage_keys` with 50 items or non-string element | Total Array Guarding & `isValid` on Update |
| 12 | Unscoped List Query Scraping | `LIST /generation_jobs` | Non-admin querying all `generation_jobs` without `where('user_id', '==', uid)` | Secure List Queries (`resource.data`) |
