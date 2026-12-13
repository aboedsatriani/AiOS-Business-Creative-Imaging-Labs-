import test from 'node:test';
import assert from 'node:assert/strict';
import { MODEL_REGISTRY } from '../data/phase2Registry';
import { FAQ_ITEMS, LEGAL_DOCS, SEO_TOOL_PAGES } from '../data/phase3Data';
import {
  buildFaqPageJsonLd,
  buildSoftwareAppJsonLd,
  buildToolHash,
  filterFaqItems,
  getAllToolStaticParams,
  getOtherSeoTools,
  parseHashRoute,
} from './phase3Helpers';

test('SEO_TOOL_PAGES covers every single slug in MODEL_REGISTRY with zero drift', () => {
  assert.equal(SEO_TOOL_PAGES.length, 7);
  const registrySlugs = MODEL_REGISTRY.map((m) => m.id);
  const seoSlugs = SEO_TOOL_PAGES.map((p) => p.slug);
  assert.deepEqual(seoSlugs, registrySlugs);
  assert.equal(getAllToolStaticParams().length, 7);

  for (const model of MODEL_REGISTRY) {
    const seoPage = SEO_TOOL_PAGES.find((p) => p.slug === model.id);
    assert.ok(seoPage, `Missing SEO page for ${model.id}`);
    assert.equal(seoPage.creditCost, model.creditCost);
    assert.equal(seoPage.creditDisplay, model.creditLabel);
    assert.equal(seoPage.tierCapacities[0].monthlyCredits, 100);
    assert.equal(seoPage.tierCapacities[1].monthlyCredits, 300);
    assert.equal(seoPage.tierCapacities[2].monthlyCredits, 600);
  }
});

test('parseHashRoute resolves valid tool routes, home anchors, and unknown hashes safely', () => {
  const veoRoute = parseHashRoute('#/tools/veo-video');
  assert.equal(veoRoute.view, 'tool');
  if (veoRoute.view === 'tool') {
    assert.equal(veoRoute.slug, 'veo-video');
    assert.equal(veoRoute.tool.creditCost, 50);
  }

  const anchorRoute = parseHashRoute('#pricing');
  assert.equal(anchorRoute.view, 'home');
  if (anchorRoute.view === 'home') {
    assert.equal(anchorRoute.anchorId, 'pricing');
  }

  const unknownRoute = parseHashRoute('#/tools/nonexistent-engine');
  assert.equal(unknownRoute.view, 'home');

  assert.equal(buildToolHash('gemini-image'), '#/tools/gemini-image');
  assert.equal(getOtherSeoTools('gemini-image').length, 6);
});

test('FAQ_ITEMS has 8 categorized items and valid FAQPage JSON-LD structure', () => {
  assert.equal(FAQ_ITEMS.length, 8);
  assert.equal(filterFaqItems('all').length, 8);
  assert.equal(filterFaqItems('Kredit & Harga').length, 4);
  assert.equal(filterFaqItems('Engine & Workflow').length, 2);
  assert.equal(filterFaqItems('Privasi & UU PDP').length, 2);

  const jsonLd = buildFaqPageJsonLd(FAQ_ITEMS);
  assert.equal(jsonLd['@type'], 'FAQPage');
  assert.equal(jsonLd.mainEntity.length, 8);
});

test('LEGAL_DOCS provides all 4 policies and SoftwareApplication JSON-LD builds cleanly', () => {
  assert.deepEqual(
    LEGAL_DOCS.map((d) => d.id),
    ['privacy-uupdp', 'terms', 'refund-credits', 'trademark-notice'],
  );

  const schema = buildSoftwareAppJsonLd(SEO_TOOL_PAGES[0]);
  assert.equal(schema['@type'], 'SoftwareApplication');
  assert.ok(schema.name.includes('Gemini Image Engine'));
});
