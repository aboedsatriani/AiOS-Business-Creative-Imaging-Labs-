// Core Database Boundary — Single entry point for Supabase repositories and operational persistence.
// TODO(ANTIGRAVITY): Add PostgreSQL transaction helpers (withTransaction / postBalancedJournal) backed by Supabase RPC or pg Pool.

export { SupabaseEngineRepository } from '../../engine/db/supabase-repository.ts';
export { OperationalSupabaseRepository } from '../../engine/db/operational-repository.ts';
export {
  validateBalancedJournalDraft,
  type BalancedJournalDraft,
  type JournalLineInput,
} from '../contracts/architecture.contract.ts';
