import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HERO_COMPARE_RENDERS,
  HERO_SHOWCASE_TILES,
  REGISTRY_MEDIA_MAP,
  SEO_GALLERY_MAP,
  STUDIO_MEDIA_ASSETS,
} from '../data/mediaAssets';
import { MODEL_REGISTRY } from '../data/phase2Registry';
import { SEO_TOOL_PAGES } from '../data/phase3Data';

test('all media manifest URLs follow reliable Unsplash 1200px format', () => {
  const entries = Object.values(STUDIO_MEDIA_ASSETS);
  assert.ok(entries.length >= 16);
  for (const asset of entries) {
    assert.match(
      asset.url,
      /^https:\/\/images\.unsplash\.com\/photo-[a-zA-Z0-9-]+\?auto=format&fit=crop&w=1200&q=85$/,
    );
    assert.ok(asset.alt.length > 10);
    assert.equal(asset.paletteSwatches.length, 4);
  }
});

test('showcase tiles and compare renders resolve to valid media assets', () => {
  assert.equal(HERO_SHOWCASE_TILES.length, 6);
  for (const tile of HERO_SHOWCASE_TILES) {
    assert.ok(STUDIO_MEDIA_ASSETS[tile.assetId], `Missing showcase asset ${tile.assetId}`);
  }

  assert.equal(HERO_COMPARE_RENDERS.length, 4);
  for (const render of HERO_COMPARE_RENDERS) {
    assert.ok(STUDIO_MEDIA_ASSETS[render.assetId], `Missing compare asset ${render.assetId}`);
  }
});

test('every MODEL_REGISTRY card and SEO_TOOL_PAGES route has living visual media', () => {
  for (const model of MODEL_REGISTRY) {
    const spec = REGISTRY_MEDIA_MAP[model.id];
    assert.ok(spec, `Missing REGISTRY_MEDIA_MAP for ${model.id}`);
    assert.ok(STUDIO_MEDIA_ASSETS[spec.assetId], `Missing asset ${spec.assetId}`);
  }

  for (const tool of SEO_TOOL_PAGES) {
    const gallery = SEO_GALLERY_MAP[tool.slug];
    assert.ok(gallery, `Missing SEO_GALLERY_MAP for ${tool.slug}`);
    assert.equal(gallery.length, 3);
    for (const tile of gallery) {
      assert.ok(STUDIO_MEDIA_ASSETS[tile.assetId], `Missing gallery asset ${tile.assetId}`);
    }
  }
});
