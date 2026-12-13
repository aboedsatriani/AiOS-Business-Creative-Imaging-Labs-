import test from 'node:test';
import assert from 'node:assert/strict';
import {
  estimateCreditCost,
  getDefaultModelForMode,
  getModeMeta,
  getModelsForMode,
  validateAndBuildDispatchPayload,
} from './studioOrchestrator';

test('getModelsForMode returns exact unit-economics models for all 4 studio modes', () => {
  assert.equal(getModelsForMode('image').length, 4);
  assert.equal(getModelsForMode('video').length, 3);
  assert.equal(getModelsForMode('compare').length, 1);
  assert.equal(getModelsForMode('upscale').length, 1);
});

test('estimateCreditCost matches exact locked credit readouts per mode and model', () => {
  assert.equal(estimateCreditCost('image', 'auto-best-image').creditEstimateText, 'Mulai 2 kredit / gambar');
  assert.equal(estimateCreditCost('image', 'gemini-image').creditEstimateText, '2 kredit / gambar');
  assert.equal(estimateCreditCost('image', 'flux-pro').creditEstimateText, '2 kredit / gambar');
  assert.equal(estimateCreditCost('image', 'gpt-image').creditEstimateText, '4 kredit / gambar');

  assert.equal(estimateCreditCost('video', 'auto-best-video').creditEstimateText, 'Mulai 25 kredit / 5 dtk');
  assert.equal(estimateCreditCost('video', 'kling-omni').creditEstimateText, '25 kredit / 5 dtk');
  assert.equal(estimateCreditCost('video', 'veo-video').creditEstimateText, '50 kredit / 5 dtk');

  assert.equal(estimateCreditCost('compare', 'compare-quad-parallel').creditEstimateText, '10 kredit / 4 hasil');
  assert.equal(estimateCreditCost('upscale', 'cil-upscale-4x').creditEstimateText, '2 kredit / aset');
});

test('upscale mode hides aspect ratio in meta and emits null aspectRatio in payload', () => {
  const meta = getModeMeta('upscale');
  assert.equal(meta.showAspectRatio, false);

  const upscaleModel = getDefaultModelForMode('upscale');
  const result = validateAndBuildDispatchPayload({
    mode: 'upscale',
    modelId: upscaleModel.id,
    aspectRatio: '16:9',
    prompt: 'Pertahankan serat kain alami untuk cetak 300 DPI.',
    referenceFileName: 'lookbook-raw.png',
    now: new Date('2026-12-05T12:00:00.000Z'),
  });

  assert.equal(result.ok, true);
  assert.equal(result.payload?.aspectRatio, null);
  assert.equal(result.payload?.estimatedCredits, 2);
  assert.equal(result.payload?.creditEstimateText, '2 kredit / aset');
  assert.equal(result.payload?.policy.autoRefundOnModeration, true);
});

test('validateAndBuildDispatchPayload rejects empty or too-short prompts cleanly', () => {
  const imageModel = getDefaultModelForMode('image');
  const emptyRes = validateAndBuildDispatchPayload({
    mode: 'image',
    modelId: imageModel.id,
    aspectRatio: '1:1',
    prompt: '   ',
    referenceFileName: null,
  });
  assert.equal(emptyRes.ok, false);

  const upscaleModel = getDefaultModelForMode('upscale');
  const emptyUpscale = validateAndBuildDispatchPayload({
    mode: 'upscale',
    modelId: upscaleModel.id,
    aspectRatio: '1:1',
    prompt: '',
    referenceFileName: null,
  });
  assert.equal(emptyUpscale.ok, false);
});

test('validateAndBuildDispatchPayload succeeds for valid image prompt with GPT Image Engine', () => {
  const res = validateAndBuildDispatchPayload({
    mode: 'image',
    modelId: 'gpt-image',
    aspectRatio: '4:5',
    prompt: 'Botol serum kaca amber di atas travertine hangat dengan cahaya pagi lembut.',
    referenceFileName: null,
    now: new Date('2026-12-05T12:00:00.000Z'),
  });

  assert.equal(res.ok, true);
  assert.equal(res.payload?.mode, 'image');
  assert.equal(res.payload?.aspectRatio, '4:5');
  assert.equal(res.payload?.estimatedCredits, 4);
  assert.equal(res.payload?.creditEstimateText, '4 kredit / gambar');
});
