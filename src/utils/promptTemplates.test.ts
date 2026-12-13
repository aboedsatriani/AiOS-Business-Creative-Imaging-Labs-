import assert from 'node:assert/strict';
import test from 'node:test';
import { STUDIO_MEDIA_ASSETS } from '../data/mediaAssets';
import {
  getPromptTemplatesForMode,
  PROMPT_TEMPLATES,
} from '../data/promptTemplates';
import {
  ASPECT_RATIO_OPTIONS,
  STUDIO_MODES,
} from '../data/studioRegistry';

test('PROMPT_TEMPLATES provides exactly 4 templates for every StudioMode (16 total)', () => {
  assert.equal(PROMPT_TEMPLATES.length, 16);

  for (const mode of STUDIO_MODES) {
    const modeTemplates = getPromptTemplatesForMode(mode.id);
    assert.equal(
      modeTemplates.length,
      4,
      `Expected 4 templates for mode "${mode.id}", received ${modeTemplates.length}`,
    );
  }
});

test('PROMPT_TEMPLATES includes requested flagship bilingual titles', () => {
  const imageTitles = getPromptTemplatesForMode('image').map((t) => t.title);
  const videoTitles = getPromptTemplatesForMode('video').map((t) => t.title);

  assert.ok(
    imageTitles.includes('Cinematic Portrait'),
    'Image mode must include "Cinematic Portrait"',
  );
  assert.ok(
    videoTitles.includes('Slow Motion Macro'),
    'Video mode must include "Slow Motion Macro"',
  );
});

test('every PromptTemplate maps to valid media asset, valid aspect ratio, and complete prompt copy', () => {
  const ids = new Set<string>();

  for (const template of PROMPT_TEMPLATES) {
    assert.ok(!ids.has(template.id), `Duplicate template id: ${template.id}`);
    ids.add(template.id);

    assert.ok(
      STUDIO_MEDIA_ASSETS[template.previewAssetId],
      `Invalid previewAssetId "${template.previewAssetId}" on template "${template.id}"`,
    );
    assert.ok(
      ASPECT_RATIO_OPTIONS.includes(template.recommendedRatio),
      `Invalid recommendedRatio "${template.recommendedRatio}" on template "${template.id}"`,
    );
    assert.ok(
      template.promptText.trim().length >= 40,
      `Prompt text too short on template "${template.id}"`,
    );
  }
});
