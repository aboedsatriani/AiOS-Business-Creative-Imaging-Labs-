// Business Pillar 1: Pulse — Daily narrative aggregation & cross-pillar signal evaluation.
// TODO(ANTIGRAVITY): Wire real SQL aggregation queries from Supabase (journal_entries, attendance_logs, catalog_items)
// and subscribe to crossPillarEventBus to publish real-time signal cards.

export {
  crossPillarEventBus,
  type CrossPillarEvent,
  type CrossPillarEventName,
} from '../../core/event-bus/index.ts';
