import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMMERCIAL_CHANNELS,
  computeCoverCropRect,
  DEFAULT_BRAND_KIT,
  injectBrandKitIntoPrompt,
  normalizeHexColor,
} from '../engine/brandKitEngine';
import {
  evaluatePrintPreflight,
  PRINT_PRESETS,
} from '../engine/printPreflightEngine';
import {
  buildPaletteCssVariables,
  contrastRatio,
  extractPaletteFromRgba,
  rgbToHex,
} from '../engine/paletteExtractor';
import {
  generateQrMatrix,
  renderQrMatrixToSvg,
} from '../engine/qrAndWatermarkEngine';

test('brandKitEngine covers all 5 commercial AspectRatios and computes exact cover-crop rectangles', () => {
  const ratios = COMMERCIAL_CHANNELS.map((c) => c.aspectRatio);
  assert.deepEqual(ratios, ['1:1', '4:5', '9:16', '16:9', '3:2']);

  // Cropping 1600x900 landscape into 1:1 square should center-crop width to 900 at sx=350
  const cropSquare = computeCoverCropRect(1600, 900, 1200, 1200);
  assert.equal(cropSquare.sx, 350);
  assert.equal(cropSquare.sy, 0);
  assert.equal(cropSquare.sw, 900);
  assert.equal(cropSquare.sh, 900);

  // Brand prompt injection includes normalized hex palette and channel dimensions
  assert.equal(normalizeHexColor('#a8f0d6', '#000000'), '#A8F0D6');
  assert.equal(normalizeHexColor('invalid', '#10182D'), '#10182D');

  const injected = injectBrandKitIntoPrompt(
    'Botol serum kaca amber',
    DEFAULT_BRAND_KIT,
    COMMERCIAL_CHANNELS[1],
  );
  assert.equal(injected.channelAspectRatio, '4:5');
  assert.ok(injected.positiveDirective.includes('#10182D'));
  assert.ok(injected.positiveDirective.includes('1080x1350'));
  assert.ok(injected.negativeDirective.includes('warped logo'));
});

test('printPreflightEngine calculates limiting-axis DPI, 4x upscaled DPI, bleed px, and Paket 1 credit cost', () => {
  // 1024x1024 on A4 (21 x 29.7 cm -> height is 11.69 inches -> ~88 DPI -> NEEDS_4X_UPSCALE)
  const lowDpi = evaluatePrintPreflight({
    sourceWidthPx: 1024,
    sourceHeightPx: 1024,
    widthCm: PRINT_PRESETS[1].widthCm,
    heightCm: PRINT_PRESETS[1].heightCm,
    recommendedDpi: 300,
    bleedMm: 3,
  });
  assert.equal(lowDpi.status, 'NEEDS_4X_UPSCALE');
  assert.equal(lowDpi.effectiveDpi, 88);
  assert.equal(lowDpi.upscaledWidthPx, 4096);
  assert.equal(lowDpi.postUpscaleDpi, 350);
  // 3mm at 300 DPI = 35px
  assert.equal(lowDpi.bleedPxAtRecommendedDpi, 35);
  // upscaler-4x-clarity (3) * 4K (2.5) * UPSCALE_4X (2.0) * 1 = 15 credits
  assert.equal(lowDpi.estimatedUpscaleCredits, 15);

  // 1200x1200 on 10x10cm sticker (~305 DPI -> READY_300DPI)
  const readySticker = evaluatePrintPreflight({
    sourceWidthPx: 1200,
    sourceHeightPx: 1200,
    widthCm: 10,
    heightCm: 10,
    recommendedDpi: 300,
    bleedMm: 3,
  });
  assert.equal(readySticker.status, 'READY_300DPI');
  assert.ok(readySticker.effectiveDpi >= 300);
});

test('paletteExtractor quantizes distinct dominant swatches and computes exact WCAG 2.1 contrast', () => {
  // Build synthetic RGBA buffer: 60% Midnight Navy (#10182D), 25% Mint (#A8F0D6), 15% Gold (#F2C16B)
  const totalPixels = 200;
  const rgba = new Uint8ClampedArray(totalPixels * 4);
  for (let i = 0; i < totalPixels; i++) {
    const offset = i * 4;
    if (i < 120) {
      rgba[offset] = 16;
      rgba[offset + 1] = 24;
      rgba[offset + 2] = 45;
    } else if (i < 170) {
      rgba[offset] = 168;
      rgba[offset + 1] = 240;
      rgba[offset + 2] = 214;
    } else {
      rgba[offset] = 242;
      rgba[offset + 1] = 193;
      rgba[offset + 2] = 107;
    }
    rgba[offset + 3] = 255;
  }

  const swatches = extractPaletteFromRgba(rgba, 5);
  assert.equal(swatches.length, 3);
  assert.equal(swatches[0].hex, rgbToHex(16, 24, 45));
  assert.equal(swatches[1].hex, rgbToHex(168, 240, 214));
  assert.equal(swatches[1].wcagOnDark, 'AAA');
  assert.ok(contrastRatio([16, 24, 45], [244, 247, 251]) > 15);

  const css = buildPaletteCssVariables('Nusantara Botanica', swatches);
  assert.ok(css.includes('--nusantara-botanica-color-1: #10182D;'));
});

test('qrAndWatermarkEngine produces valid ISO/IEC 18004 QR matrices with finder patterns and clean SVG', () => {
  const shortQr = generateQrMatrix('https://cil.id');
  assert.equal(shortQr.version, 1);
  assert.equal(shortQr.size, 21);

  const mediumQr = generateQrMatrix('https://creativeimaginglabs.com/katalog?utm_source=packaging');
  assert.ok(mediumQr.version >= 4 && mediumQr.version <= 6);
  assert.equal(mediumQr.modules.length, mediumQr.size);

  // Verify top-left 7x7 finder outer border is dark and inner ring is light
  assert.equal(mediumQr.modules[0][0], true);
  assert.equal(mediumQr.modules[1][1], false);
  assert.equal(mediumQr.modules[3][3], true);

  const svg = renderQrMatrixToSvg(mediumQr, {
    fgHex: '#10182D',
    bgHex: '#F4F7FB',
    quietZone: 4,
    roundedModules: true,
  });
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(svg.includes('fill="#10182D"'));
  assert.ok(svg.endsWith('</svg>'));
});
