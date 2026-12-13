import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCashflowTrendSeries,
  buildSmoothSvgPath,
  computeDonutGeometry,
  computeSparklineGeometry,
  deriveAdminAnalyticsSegments,
  formatAnimatedValue,
  getUserAvatarMeta,
} from './visualsMath';
import type {
  AdminMonitoringResponse,
  AdminMonitoringUserRow,
} from '../types/admin-monitoring.types';

test('computeDonutGeometry produces exact 100% shares for Pulse revenue composition', () => {
  const result = computeDonutGeometry(
    [
      { id: 'hpp', label: 'HPP', value: 33.8, displayValue: 'Rp62,5 jt', color: '#F2C16B' },
      { id: 'gaji', label: 'Gaji', value: 19.2, displayValue: 'Rp35,5 jt', color: '#8FEAFF' },
      { id: 'ops', label: 'Operasional', value: 18.6, displayValue: 'Rp34,4 jt', color: '#FF7A8A' },
      { id: 'laba', label: 'Laba Bersih', value: 28.4, displayValue: 'Rp52,5 jt', color: '#A8F0D6' },
    ],
    68,
    3,
  );

  assert.equal(Number(result.total.toFixed(1)), 100.0);
  assert.equal(result.segments.length, 4);
  assert.equal(result.segments[0].sharePct, 33.8);
  assert.equal(result.segments[3].sharePct, 28.4);
  assert.equal(result.segments[0].dashOffset, 0);
  assert.ok(result.segments[1].dashOffset < 0);
  assert.ok(result.segments.every((seg) => Number.isFinite(seg.dashLength) && seg.dashLength > 0));
});

test('computeDonutGeometry handles all-zero inputs safely without NaN', () => {
  const result = computeDonutGeometry(
    [
      { id: 'a', label: 'A', value: 0, displayValue: '0', color: '#A8F0D6' },
      { id: 'b', label: 'B', value: -5, displayValue: '0', color: '#8FEAFF' },
    ],
    60,
  );

  assert.equal(result.total, 0);
  assert.equal(result.segments[0].sharePct, 0);
  assert.equal(result.segments[0].dashLength, 0);
  assert.equal(result.segments[1].dashLength, 0);
});

test('formatAnimatedValue formats IDR, USD, percent, and integer numbers consistently', () => {
  assert.equal(formatAnimatedValue(148650000, 'idr'), 'Rp148.650.000');
  assert.equal(formatAnimatedValue(1250.5, 'usd'), '$1,250.50');
  assert.equal(formatAnimatedValue(28.4, 'percent', 1), '28,4%');
  assert.equal(formatAnimatedValue(1204, 'number'), '1.204');
});

test('getUserAvatarMeta derives clean 2-letter initials and deterministic palette', () => {
  const named = getUserAvatarMeta('Nadia Kusuma', 'nadia@example.com', 'google');
  assert.equal(named.initials, 'NK');
  assert.ok(named.bgClass.startsWith('bg-'));

  const unnamed = getUserAvatarMeta(null, 'relay99@privaterelay.appleid.com', 'apple');
  assert.equal(unnamed.initials, 'RE');

  const repeat = getUserAvatarMeta('Nadia Kusuma', 'nadia@example.com', 'google');
  assert.equal(repeat.bgClass, named.bgClass);
});

test('deriveAdminAnalyticsSegments highlights Apple Hide My Email and separates PRO Expired', () => {
  const kpi: AdminMonitoringResponse['kpi'] = {
    totalUsers: 10,
    oauthBreakdown: { google: 6, apple: 4 },
    activeProUsers: 3,
    conversionRatePct: 30,
    revenue: { idr: 4_500_000, usd: 120 },
    paidTransactionsCount: 8,
    failedTransactionsCount: 1,
    failedWebhooksCount: 0,
  };

  const users: AdminMonitoringUserRow[] = [
    {
      id: 'u1',
      email: 'a@privaterelay.appleid.com',
      full_name: 'Apple Relay 1',
      oauth_provider: 'apple',
      is_private_relay: true,
      role: 'USER',
      tier: 'PRO',
      effectiveTier: 'FREE',
      pro_expires_at: '2025-01-01T00:00:00Z',
      is_suspended: false,
      last_login_at: '2026-12-10T00:00:00Z',
      created_at: '2026-01-01T00:00:00Z',
    },
    {
      id: 'u2',
      email: 'b@privaterelay.appleid.com',
      full_name: 'Apple Relay 2',
      oauth_provider: 'apple',
      is_private_relay: true,
      role: 'USER',
      tier: 'PRO',
      effectiveTier: 'PRO',
      pro_expires_at: '2027-01-01T00:00:00Z',
      is_suspended: false,
      last_login_at: '2026-12-10T00:00:00Z',
      created_at: '2026-01-01T00:00:00Z',
    },
  ];

  const analytics = deriveAdminAnalyticsSegments(kpi, users);
  assert.equal(analytics.applePrivateRelayCount, 2);
  assert.equal(analytics.applePrivateRelayPct, 50);
  assert.equal(analytics.expiredProCount, 1);

  const proSeg = analytics.tierSegments.find((s) => s.id === 'PRO');
  const freeSeg = analytics.tierSegments.find((s) => s.id === 'FREE');
  const expiredSeg = analytics.tierSegments.find((s) => s.id === 'PRO_EXPIRED');

  assert.equal(proSeg?.value, 3);
  assert.equal(expiredSeg?.value, 1);
  assert.equal(freeSeg?.value, 6);
});

test('buildSmoothSvgPath generates cubic Bezier commands cleanly for 0, 1, and N points', () => {
  assert.equal(buildSmoothSvgPath([]), '');
  assert.equal(buildSmoothSvgPath([{ x: 10, y: 20 }]), 'M 10.00 20.00');

  const path = buildSmoothSvgPath([
    { x: 0, y: 100 },
    { x: 50, y: 40 },
    { x: 100, y: 60 },
  ]);
  assert.ok(path.startsWith('M 0.00 100.00 C '));
  assert.ok(path.includes('100.00 60.00'));
});

test('buildCashflowTrendSeries aggregates daily inflow/outflow in chronological order', () => {
  const series = buildCashflowTrendSeries([
    { date: '2026-12-10', type: 'IN', amount: 12_000_000 },
    { date: '2026-12-10', type: 'OUT', amount: 4_500_000 },
    { date: '2026-12-08', type: 'IN', amount: 8_000_000 },
    { date: '2026-12-08', type: 'OUT', amount: 3_000_000 },
    { date: '2026-12-10', type: 'IN', amount: 2_000_000 },
  ]);

  assert.equal(series.length, 2);
  assert.equal(series[0].dateKey, '2026-12-08');
  assert.equal(series[0].label, '8 Des');
  assert.equal(series[0].net, 5_000_000);
  assert.equal(series[1].dateKey, '2026-12-10');
  assert.equal(series[1].inflow, 14_000_000);
  assert.equal(series[1].outflow, 4_500_000);
  assert.equal(series[1].net, 9_500_000);
});

test('computeSparklineGeometry handles empty and single-point series without NaN', () => {
  const empty = computeSparklineGeometry([]);
  assert.equal(empty.coords.length, 0);
  assert.equal(empty.inflowPath, '');

  const single = computeSparklineGeometry([
    { dateKey: '2026-12-10', label: '10 Des', inflow: 10_000_000, outflow: 4_000_000, net: 6_000_000 },
  ]);
  assert.equal(single.coords.length, 2);
  assert.ok(single.inflowPath.startsWith('M '));
  assert.ok(single.inflowAreaPath.endsWith('Z'));
  assert.ok(single.coords.every((c) => Number.isFinite(c.x) && Number.isFinite(c.yInflow) && Number.isFinite(c.yOutflow)));
});
