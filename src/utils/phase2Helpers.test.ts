import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MODEL_REGISTRY,
  PRICING_TIERS,
  TOPUP_PACKS,
} from '../data/phase2Registry';
import {
  clampSliderPercent,
  filterRegistryModels,
  getTierDisplayPrice,
} from './phase2Helpers';

test('filterRegistryModels returns all 7 models and accurate category subsets', () => {
  assert.equal(MODEL_REGISTRY.length, 7);
  assert.equal(filterRegistryModels('all').length, 7);
  assert.equal(filterRegistryModels('image').length, 3);
  assert.equal(filterRegistryModels('video').length, 2);
  assert.equal(filterRegistryModels('utility').length, 2);
});

test('MODEL_REGISTRY credit labels match locked unit economics', () => {
  const map = new Map(MODEL_REGISTRY.map((m) => [m.id, m.creditLabel]));
  assert.equal(map.get('gemini-image'), '2 kredit / gambar');
  assert.equal(map.get('flux-pro'), '2 kredit / gambar');
  assert.equal(map.get('gpt-image'), '4 kredit / gambar');
  assert.equal(map.get('cil-upscale-4x'), '2 kredit / aset');
  assert.equal(map.get('kling-omni'), '25 kredit / 5 dtk');
  assert.equal(map.get('veo-video'), '50 kredit / 5 dtk');
  assert.equal(map.get('cil-deterministic-suite'), '0 kredit (Unlimited)');
});

test('clampSliderPercent clamps bounds cleanly and handles non-finite inputs', () => {
  assert.equal(clampSliderPercent(-15), 0);
  assert.equal(clampSliderPercent(130), 100);
  assert.equal(clampSliderPercent(52.4), 52);
  assert.equal(clampSliderPercent(Number.NaN), 50);
});

test('PRICING_TIERS return exact IDR/USD monthly and 15% yearly numbers', () => {
  const starter = PRICING_TIERS[0];
  const creator = PRICING_TIERS[1];
  const pro = PRICING_TIERS[2];

  assert.equal(getTierDisplayPrice(starter, 'IDR', 'monthly').formattedActive, 'Rp48.000');
  assert.equal(getTierDisplayPrice(starter, 'IDR', 'yearly').formattedActive, 'Rp40.800');
  assert.equal(getTierDisplayPrice(starter, 'IDR', 'yearly').billingCaption, '/ bln · ditagih Rp489.600/thn');
  assert.equal(getTierDisplayPrice(starter, 'USD', 'monthly').formattedActive, '$3');
  assert.equal(getTierDisplayPrice(starter, 'USD', 'yearly').formattedActive, '$2.55');
  assert.equal(getTierDisplayPrice(starter, 'USD', 'yearly').billingCaption, '/ mo · billed $30.60/yr');

  assert.equal(creator.highlighted, true);
  assert.equal(getTierDisplayPrice(creator, 'IDR', 'monthly').formattedActive, 'Rp128.000');
  assert.equal(getTierDisplayPrice(creator, 'IDR', 'yearly').formattedActive, 'Rp108.800');
  assert.equal(getTierDisplayPrice(creator, 'USD', 'yearly').formattedActive, '$6.80');

  assert.equal(getTierDisplayPrice(pro, 'IDR', 'monthly').formattedActive, 'Rp240.000');
  assert.equal(getTierDisplayPrice(pro, 'IDR', 'yearly').formattedActive, 'Rp204.000');
  assert.equal(getTierDisplayPrice(pro, 'USD', 'yearly').formattedActive, '$12.75');
});

test('TOPUP_PACKS expose exact +180/+400/+620 packs in IDR and USD', () => {
  assert.equal(TOPUP_PACKS.length, 3);
  assert.deepEqual(
    TOPUP_PACKS.map((p) => [p.name, p.creditsLabel, p.prices.IDR, p.prices.USD]),
    [
      ['Top-Up Ringan', '+180 Kredit', 'Rp80.000', '$5'],
      ['Top-Up Produksi', '+400 Kredit', 'Rp160.000', '$10'],
      ['Top-Up Kampanye', '+620 Kredit', 'Rp240.000', '$15'],
    ],
  );
});
