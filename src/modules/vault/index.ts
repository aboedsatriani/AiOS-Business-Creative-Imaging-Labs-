// Business Pillar 3: Vault — Double-Entry Ledger, AR/AP, Moving Avg COGS & Tax.
// TODO(ANTIGRAVITY): Implement PostgreSQL RPC post_balanced_journal() against 004_mature_accounting_and_strategy.sql
// and moving-average COGS calculator over recipe_bom_lines & inventory_movements.

export {
  validateBalancedJournalDraft,
  type BalancedJournalDraft,
  type JournalBalanceValidationResult,
  type JournalLineInput,
  type JournalSourceModule,
  type JournalTaxCode,
} from '../../core/contracts/architecture.contract.ts';
export { OperationalSupabaseRepository } from '../../engine/db/operational-repository.ts';
