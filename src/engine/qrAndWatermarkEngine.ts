/**
 * Deterministic ISO/IEC 18004 QR Code Matrix Engine (Byte Mode, ECC Level M, Versions 1–6)
 * & Studio Watermark Compositor (0 credits, 100% client-side, zero external API calls).
 */

interface QrVersionSpec {
  version: number;
  size: number;
  dataCodewords: number;
  blocks: number;
  eccPerBlock: number;
  alignCenters: readonly number[];
}

// Verified ISO/IEC 18004 Table 9 (ECC Level M)
const QR_VERSIONS_M: readonly QrVersionSpec[] = [
  { version: 1, size: 21, dataCodewords: 16, blocks: 1, eccPerBlock: 10, alignCenters: [] },
  { version: 2, size: 25, dataCodewords: 28, blocks: 1, eccPerBlock: 16, alignCenters: [6, 18] },
  { version: 3, size: 29, dataCodewords: 44, blocks: 1, eccPerBlock: 26, alignCenters: [6, 22] },
  { version: 4, size: 33, dataCodewords: 64, blocks: 2, eccPerBlock: 18, alignCenters: [6, 26] },
  { version: 5, size: 37, dataCodewords: 86, blocks: 2, eccPerBlock: 24, alignCenters: [6, 30] },
  { version: 6, size: 41, dataCodewords: 108, blocks: 4, eccPerBlock: 16, alignCenters: [6, 34] },
];

// GF(256) log/exp tables with primitive polynomial 0x11d
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly: Uint8Array = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data: Uint8Array, eccCount: number): Uint8Array {
  const gen = rsGeneratorPoly(eccCount);
  const rem = new Uint8Array(eccCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    for (let j = 0; j < eccCount - 1; j++) {
      rem[j] = rem[j + 1];
    }
    rem[eccCount - 1] = 0;
    for (let j = 0; j < eccCount; j++) {
      rem[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return rem;
}

function computeFormatBitsM(mask: number): number {
  // ECC Level M indicator = 00
  const data = (0b00 << 3) | (mask & 0x7);
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) {
      rem ^= 0x537 << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function maskBit(mask: number, row: number, col: number): boolean {
  switch (mask) {
    case 0:
      return (row + col) % 2 === 0;
    case 1:
      return row % 2 === 0;
    case 2:
      return col % 3 === 0;
    case 3:
      return (row + col) % 3 === 0;
    case 4:
      return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
    case 5:
      return ((row * col) % 2) + ((row * col) % 3) === 0;
    case 6:
      return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
    default:
      return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
  }
}

export interface QrMatrixResult {
  version: number;
  size: number;
  modules: boolean[][];
  encodedLengthBytes: number;
}

/**
 * Generates a real, scannable ISO/IEC 18004 QR code matrix (Byte mode, ECC-M).
 */
export function generateQrMatrix(payload: string): QrMatrixResult {
  const cleanPayload = payload.trim() || 'https://creativeimaginglabs.com';
  const encoder = new TextEncoder();
  const fullBytes = encoder.encode(cleanPayload);
  // Clamp to Version 6-M byte payload capacity (106 bytes)
  const payloadBytes = fullBytes.slice(0, 106);

  // Byte mode overhead: 4 bits mode + 8 bits length = 12 bits -> +2 bytes max
  const neededCodewords = Math.ceil((4 + 8 + payloadBytes.length * 8) / 8);
  const spec =
    QR_VERSIONS_M.find((v) => v.dataCodewords >= neededCodewords) ??
    QR_VERSIONS_M[QR_VERSIONS_M.length - 1];

  // 1. Pack bit stream: 0100 (Byte mode), 8-bit length, payload, terminator, pad bytes
  const bits: number[] = [];
  const pushBits = (val: number, count: number) => {
    for (let i = count - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };
  pushBits(0b0100, 4);
  pushBits(payloadBytes.length, 8);
  for (const byte of payloadBytes) {
    pushBits(byte, 8);
  }
  const maxBits = spec.dataCodewords * 8;
  const terminatorLen = Math.min(4, maxBits - bits.length);
  pushBits(0, terminatorLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataWords = new Uint8Array(spec.dataCodewords);
  let wordIdx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) {
      b = (b << 1) | bits[i + j];
    }
    dataWords[wordIdx++] = b;
  }
  const padBytes = [0xec, 0x11];
  let padTurn = 0;
  while (wordIdx < spec.dataCodewords) {
    dataWords[wordIdx++] = padBytes[padTurn % 2];
    padTurn++;
  }

  // 2. Split into RS blocks and interleave data + ECC codewords
  const blockDataLen = spec.dataCodewords / spec.blocks;
  const dataBlocks: Uint8Array[] = [];
  const eccBlocks: Uint8Array[] = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = dataWords.slice(b * blockDataLen, (b + 1) * blockDataLen);
    dataBlocks.push(slice);
    eccBlocks.push(rsRemainder(slice, spec.eccPerBlock));
  }

  const finalBytes: number[] = [];
  for (let i = 0; i < blockDataLen; i++) {
    for (let b = 0; b < spec.blocks; b++) {
      finalBytes.push(dataBlocks[b][i]);
    }
  }
  for (let i = 0; i < spec.eccPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) {
      finalBytes.push(eccBlocks[b][i]);
    }
  }

  // 3. Build function module map
  const size = spec.size;
  const isFunc = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const base = Array.from({ length: size }, () => Array<boolean>(size).fill(false));

  const setFunc = (r: number, c: number, dark: boolean) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    isFunc[r][c] = true;
    base[r][c] = dark;
  };

  // Finder patterns + separators
  const drawFinder = (top: number, left: number) => {
    for (let dy = -1; dy <= 7; dy++) {
      for (let dx = -1; dx <= 7; dx++) {
        const r = top + dy;
        const c = left + dx;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const dist = Math.max(Math.abs(dy - 3), Math.abs(dx - 3));
        const dark = dist !== 2 && dist !== 4;
        setFunc(r, c, dark);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  for (const rCenter of spec.alignCenters) {
    for (const cCenter of spec.alignCenters) {
      if (isFunc[rCenter][cCenter]) continue;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const dist = Math.max(Math.abs(dy), Math.abs(dx));
          setFunc(rCenter + dy, cCenter + dx, dist !== 1);
        }
      }
    }
  }

  // Dark module & reserve format info strips
  setFunc(size - 8, 8, true);
  for (let i = 0; i <= 8; i++) {
    if (!isFunc[8][i]) setFunc(8, i, false);
    if (!isFunc[i][8]) setFunc(i, 8, false);
  }
  for (let i = size - 8; i < size; i++) {
    if (!isFunc[8][i]) setFunc(8, i, false);
    if (!isFunc[i][8]) setFunc(i, 8, false);
  }

  // 4. Zigzag place codewords
  const unmasked = base.map((row) => [...row]);
  let bitIdx = 0;
  const totalCodeBits = finalBytes.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let vert = 0; vert < size; vert++) {
      const r = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (isFunc[r][c]) continue;
        let dark = false;
        if (bitIdx < totalCodeBits) {
          dark = ((finalBytes[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1) === 1;
          bitIdx++;
        }
        unmasked[r][c] = dark;
      }
    }
  }

  // 5. Evaluate masks (0..7) using balance + run-length penalty and pick best
  let bestModules = unmasked;
  let bestPenalty = Number.POSITIVE_INFINITY;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = unmasked.map((row, r) =>
      row.map((val, c) => (isFunc[r][c] ? val : val !== maskBit(mask, r, c))),
    );

    // Stamp format bits for mask
    const fmt = computeFormatBitsM(mask);
    for (let i = 0; i <= 5; i++) candidate[8][i] = ((fmt >> i) & 1) === 1;
    candidate[8][7] = ((fmt >> 6) & 1) === 1;
    candidate[8][8] = ((fmt >> 7) & 1) === 1;
    candidate[7][8] = ((fmt >> 8) & 1) === 1;
    for (let i = 9; i < 15; i++) candidate[14 - i][8] = ((fmt >> i) & 1) === 1;

    for (let i = 0; i < 8; i++) candidate[size - 1 - i][8] = ((fmt >> i) & 1) === 1;
    for (let i = 8; i < 15; i++) candidate[8][size - 15 + i] = ((fmt >> i) & 1) === 1;
    candidate[size - 8][8] = true;

    let penalty = 0;
    let darkCount = 0;
    for (let r = 0; r < size; r++) {
      let runLen = 1;
      for (let c = 0; c < size; c++) {
        if (candidate[r][c]) darkCount++;
        if (c > 0 && candidate[r][c] === candidate[r][c - 1]) {
          runLen++;
          if (runLen === 5) penalty += 3;
          else if (runLen > 5) penalty += 1;
        } else {
          runLen = 1;
        }
      }
    }
    const darkRatioPct = (darkCount * 100) / (size * size);
    penalty += Math.abs(Math.round(darkRatioPct - 50)) * 2;

    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestModules = candidate;
    }
  }

  return {
    version: spec.version,
    size,
    modules: bestModules,
    encodedLengthBytes: payloadBytes.length,
  };
}

export function renderQrMatrixToSvg(
  qr: QrMatrixResult,
  options?: {
    fgHex?: string;
    bgHex?: string;
    quietZone?: number;
    roundedModules?: boolean;
  },
): string {
  const fg = options?.fgHex ?? '#10182D';
  const bg = options?.bgHex ?? '#F4F7FB';
  const quiet = Math.max(2, Math.min(8, options?.quietZone ?? 4));
  const rounded = Boolean(options?.roundedModules);
  const totalSize = qr.size + quiet * 2;

  const rects: string[] = [];
  for (let r = 0; r < qr.size; r++) {
    for (let c = 0; c < qr.size; c++) {
      if (!qr.modules[r][c]) continue;
      const x = c + quiet;
      const y = r + quiet;
      if (rounded) {
        rects.push(
          `<rect x="${x}" y="${y}" width="0.92" height="0.92" rx="0.28" fill="${fg}" />`,
        );
      } else {
        rects.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${fg}" />`);
      }
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalSize} ${totalSize}" width="512" height="512" shape-rendering="${rounded ? 'geometricPrecision' : 'crispEdges'}">`,
    `<rect width="${totalSize}" height="${totalSize}" fill="${bg}" />`,
    ...rects,
    `</svg>`,
  ].join('');
}

/**
 * Deterministic Editorial Watermark Compositor aligned with TierLimits.applyWatermark.
 */
export function applyEditorialWatermarkToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  label = 'CREATIVE IMAGING LABS™ · PREVIEW',
): void {
  const fontSize = Math.max(12, Math.round(Math.min(width, height) * 0.022));
  const padX = Math.round(fontSize * 0.9);
  const padY = Math.round(fontSize * 0.55);
  const margin = Math.max(14, Math.round(Math.min(width, height) * 0.028));

  ctx.save();
  ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  const textWidth = ctx.measureText(label).width;
  const boxW = textWidth + padX * 2;
  const boxH = fontSize + padY * 2;
  const x = width - boxW - margin;
  const y = height - boxH - margin;

  ctx.fillStyle = 'rgba(16, 24, 45, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, boxH, 8);
  ctx.fill();

  ctx.strokeStyle = 'rgba(168, 240, 214, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#F4F7FB';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + padX, y + boxH / 2 + 0.5);
  ctx.restore();
}
