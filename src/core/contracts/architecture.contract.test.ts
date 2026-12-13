import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  validateBalancedJournalDraft,
  type MultiModalPluginAdapter,
} from './architecture.contract.ts';
import { crossPillarEventBus } from '../event-bus/index.ts';
import { resolveWorkerLaneForFormula } from '../queue/index.ts';
import {
  processFormulaLaneJob,
  registerMultiModalPlugin,
} from '../../workers/formula-worker.ts';

test('sequential SQL migrations 001 through 005 exist with 004 double-entry trigger & RLS', () => {
  const migrationsDir = path.resolve(process.cwd(), 'supabase/migrations');
  const files = fs.readdirSync(migrationsDir).sort();
  assert.deepEqual(files, [
    '001_core_identity_and_workspaces.sql',
    '002_operational_hr_finance_stock.sql',
    '003_billing_email_idempotency.sql',
    '004_mature_accounting_and_strategy.sql',
    '005_attendance_photo_geofence.sql',
  ]);

  const sql004 = fs.readFileSync(
    path.join(migrationsDir, '004_mature_accounting_and_strategy.sql'),
    'utf8',
  );
  for (const requiredToken of [
    'public.branches',
    'public.sales_channels',
    'public.accounting_periods',
    'public.journal_entries',
    'public.journal_lines',
    'trg_journal_entries_balance_check',
    'trg_journal_lines_balance_check',
    'public.ar_ap_invoices',
    'public.recipe_bom_lines',
    'public.ingestion_staging_queue',
    'public.strategic_budgets',
    'ENABLE ROW LEVEL SECURITY',
  ]) {
    assert.ok(
      sql004.includes(requiredToken),
      `004 migration missing ${requiredToken}`,
    );
  }
});

test('validateBalancedJournalDraft enforces strict Sum(Debit) === Sum(Credit)', () => {
  const balanced = validateBalancedJournalDraft({
    workspaceId: 'ws-001',
    entryDate: '2026-12-12',
    sourceModule: 'PAYROLL',
    description: 'Posting Payroll Desember 2026',
    lines: [
      { accountCode: '5201', debitIdr: 53_862_000, creditIdr: 0, taxCode: 'PPH_21' },
      { accountCode: '1101', debitIdr: 0, creditIdr: 53_862_000, taxCode: 'NON_TAX' },
    ],
  });
  assert.equal(balanced.valid, true);
  assert.equal(balanced.imbalanceIdr, 0);
  assert.equal(balanced.totalDebitIdr, 53_862_000);

  const unbalanced = validateBalancedJournalDraft({
    workspaceId: 'ws-001',
    entryDate: '2026-12-12',
    sourceModule: 'MANUAL',
    description: 'Jurnal tidak seimbang',
    lines: [
      { accountCode: '5101', debitIdr: 1_000_000, creditIdr: 0 },
      { accountCode: '1101', debitIdr: 0, creditIdr: 950_000 },
    ],
  });
  assert.equal(unbalanced.valid, false);
  assert.equal(unbalanced.imbalanceIdr, 50_000);
});

test('worker lane router, plugin adapter & cross-pillar event bus operate end-to-end', async () => {
  assert.equal(resolveWorkerLaneForFormula('fin.cashflow_leak_radar'), 'fast-text');
  assert.equal(resolveWorkerLaneForFormula('studio.commercial_image_pack'), 'studio-image');
  assert.equal(resolveWorkerLaneForFormula('studio.short_promo_video'), 'heavy-media');

  let receivedEventName = '';
  const unsubscribe = crossPillarEventBus.subscribe(
    'STUDIO_ASSET_PUBLISHED',
    (ev) => {
      receivedEventName = ev.name;
    },
  );

  const testAdapter: MultiModalPluginAdapter = {
    providerSlug: 'unit-test-image-adapter',
    modality: 'image',
    async execute() {
      return {
        modality: 'image',
        providerSlug: 'unit-test-image-adapter',
        mimeType: 'image/webp',
        extension: 'webp',
        latencyMs: 12,
      };
    },
  };
  registerMultiModalPlugin(testAdapter);

  const outcome = await processFormulaLaneJob({
    runId: 'run-test-1',
    workspaceId: 'ws-001',
    userId: 'user-001',
    formulaId: 'studio.commercial_image_pack',
    lane: 'studio-image',
    inputs: { providerSlug: 'unit-test-image-adapter' },
    requestedAt: new Date().toISOString(),
  });

  unsubscribe();

  assert.equal(outcome.status, 'COMPLETED');
  assert.equal(outcome.result?.providerSlug, 'unit-test-image-adapter');
  assert.equal(receivedEventName, 'STUDIO_ASSET_PUBLISHED');
});

test('VPS deployment configs ecosystem.config.cjs and deploy/nginx-cil.conf contain required directives', () => {
  const pm2 = fs.readFileSync(
    path.resolve(process.cwd(), 'ecosystem.config.cjs'),
    'utf8',
  );
  assert.ok(pm2.includes('cil-web'));
  assert.ok(pm2.includes('cil-formula-worker'));
  assert.ok(pm2.includes('src/workers/formula-worker.ts'));

  const nginx = fs.readFileSync(
    path.resolve(process.cwd(), 'deploy/nginx-cil.conf'),
    'utf8',
  );
  assert.ok(nginx.includes('proxy_buffering off;'));
  assert.ok(nginx.includes('X-Accel-Buffering "no"'));
  assert.ok(nginx.includes('formulas/(runs/[^/]+/)?stream'));
  assert.ok(nginx.includes('missions/[^/]+/stream'));
});
