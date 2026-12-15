import React, { useMemo } from 'react';

// Pure JS ISO/IEC 18004 QR Code encoder (Byte mode, ECC Level M, Versions 1-6)
// Zero external dependencies — renders crisp inline SVG.

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return EXP[LOG[a] + LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data, ecLen) {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Uint8Array(data.length + ecLen);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 1; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return Array.from(res.slice(data.length));
}

// ECC Level M specs for Versions 1-6:
// [version, size, totalDataCodewords, numBlocks, dataPerBlock, ecPerBlock, alignmentCenters]
const VERSION_SPECS = [
  { v: 1, size: 21, totalData: 16, blocks: 1, dataPerBlock: 16, ecPerBlock: 10, align: [] },
  { v: 2, size: 25, totalData: 28, blocks: 1, dataPerBlock: 28, ecPerBlock: 16, align: [6, 18] },
  { v: 3, size: 29, totalData: 44, blocks: 1, dataPerBlock: 44, ecPerBlock: 26, align: [6, 22] },
  { v: 4, size: 33, totalData: 64, blocks: 2, dataPerBlock: 32, ecPerBlock: 18, align: [6, 26] },
  { v: 5, size: 37, totalData: 86, blocks: 2, dataPerBlock: 43, ecPerBlock: 24, align: [6, 30] },
  { v: 6, size: 41, totalData: 108, blocks: 4, dataPerBlock: 27, ecPerBlock: 16, align: [6, 34] }
];

// Format info bits for ECC Level M (00) and masks 0..7 (pre-computed with BCH(15,5) + XOR 0x5412)
const FORMAT_BITS_M = [
  0x5412, // mask 0
  0x5125, // mask 1
  0x5e7c, // mask 2
  0x5b4b, // mask 3
  0x45f9, // mask 4
  0x40ce, // mask 5
  0x4f97, // mask 6
  0x4aa0  // mask 7
];

function encodeQrMatrix(text) {
  const bytes = Array.from(new TextEncoder().encode(String(text || '')));
  // Byte mode needs 4 mode bits + 8 length bits + 8*N data bits (+ up to 4 terminator bits)
  const spec = VERSION_SPECS.find((s) => bytes.length + 2 <= s.totalData) || VERSION_SPECS[VERSION_SPECS.length - 1];
  const maxBytes = spec.totalData - 2;
  const payload = bytes.slice(0, maxBytes);

  // 1. Bit stream: Byte mode (0100), 8-bit length, payload bytes, terminator, padding
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(payload.length, 8);
  for (const b of payload) pushBits(b, 8);
  const maxBits = spec.totalData * 8;
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCodewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    dataCodewords.push(byte);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataCodewords.length < spec.totalData) {
    dataCodewords.push(padBytes[padIdx % 2]);
    padIdx++;
  }

  // 2. Split into blocks, compute RS ECC, interleave
  const dataBlocks = [];
  const ecBlocks = [];
  for (let b = 0; b < spec.blocks; b++) {
    const start = b * spec.dataPerBlock;
    const block = dataCodewords.slice(start, start + spec.dataPerBlock);
    dataBlocks.push(block);
    ecBlocks.push(rsEncode(block, spec.ecPerBlock));
  }
  const finalCodewords = [];
  for (let i = 0; i < spec.dataPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) finalCodewords.push(dataBlocks[b][i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) finalCodewords.push(ecBlocks[b][i]);
  }

  // 3. Build function patterns
  const N = spec.size;
  const grid = Array.from({ length: N }, () => new Int8Array(N).fill(-1));
  const isFunc = Array.from({ length: N }, () => new Uint8Array(N));

  const setFunc = (r, c, val) => {
    if (r >= 0 && r < N && c >= 0 && c < N) {
      grid[r][c] = val ? 1 : 0;
      isFunc[r][c] = 1;
    }
  };

  const drawFinder = (top, left) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || rr >= N || cc < 0 || cc >= N) continue;
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setFunc(rr, cc, inOuter && (isBorder || isCenter));
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, N - 7);
  drawFinder(N - 7, 0);

  // Timing patterns
  for (let i = 8; i < N - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  for (const r of spec.align) {
    for (const c of spec.align) {
      if ((r === 6 && c === 6) || (r === 6 && c === N - 7) || (r === N - 7 && c === 6)) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFunc(r + dr, c + dc, dist !== 1);
        }
      }
    }
  }

  // Dark module & reserve format info areas
  setFunc(N - 8, 8, 1);
  for (let i = 0; i < 9; i++) {
    if (!isFunc[8][i]) setFunc(8, i, 0);
    if (!isFunc[i][8]) setFunc(i, 8, 0);
  }
  for (let i = 0; i < 8; i++) {
    if (!isFunc[8][N - 1 - i]) setFunc(8, N - 1 - i, 0);
    if (!isFunc[N - 1 - i][8]) setFunc(N - 1 - i, 8, 0);
  }

  // 4. Place data bits in zig-zag order
  const allBits = [];
  for (const cw of finalCodewords) {
    for (let i = 7; i >= 0; i--) allBits.push((cw >> i) & 1);
  }

  let bitIdx = 0;
  let upward = true;
  for (let right = N - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < N; vert++) {
      const r = upward ? N - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (!isFunc[r][c]) {
          grid[r][c] = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
        }
      }
    }
    upward = !upward;
  }

  // 5. Evaluate mask patterns 0..7 and pick lowest penalty
  const maskFn = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
  ];

  const applyFormat = (mGrid, maskIdx) => {
    const fmt = FORMAT_BITS_M[maskIdx];
    for (let i = 0; i < 6; i++) mGrid[8][i] = (fmt >> (14 - i)) & 1;
    mGrid[8][7] = (fmt >> 8) & 1;
    mGrid[8][8] = (fmt >> 7) & 1;
    mGrid[7][8] = (fmt >> 6) & 1;
    for (let i = 0; i < 6; i++) mGrid[5 - i][8] = (fmt >> (5 - i)) & 1;

    for (let i = 0; i < 8; i++) mGrid[8][N - 1 - i] = (fmt >> i) & 1;
    for (let i = 0; i < 7; i++) mGrid[N - 1 - i][8] = (fmt >> (14 - i)) & 1;
  };

  let bestGrid = null;
  let bestScore = Infinity;

  for (let m = 0; m < 8; m++) {
    const mGrid = grid.map((row, r) => {
      const copy = new Uint8Array(N);
      for (let c = 0; c < N; c++) {
        copy[c] = isFunc[r][c] ? row[c] : (maskFn[m](r, c) ? row[c] ^ 1 : row[c]);
      }
      return copy;
    });
    applyFormat(mGrid, m);

    // Simple balance + run-length penalty
    let score = 0;
    let dark = 0;
    for (let r = 0; r < N; r++) {
      let run = 1;
      for (let c = 0; c < N; c++) {
        dark += mGrid[r][c];
        if (c > 0 && mGrid[r][c] === mGrid[r][c - 1]) {
          run++;
          if (run === 5) score += 3;
          else if (run > 5) score += 1;
        } else {
          run = 1;
        }
      }
    }
    const ratio = Math.abs((dark * 100) / (N * N) - 50);
    score += Math.floor(ratio / 5) * 10;
    if (score < bestScore) {
      bestScore = score;
      bestGrid = mGrid;
    }
  }

  return bestGrid;
}

export default function HubQrCode({ value, size = 200, className = '' }) {
  const matrix = useMemo(() => {
    if (!value) return null;
    try {
      return encodeQrMatrix(value);
    } catch {
      return null;
    }
  }, [value]);

  if (!matrix) return null;

  const n = matrix.length;
  const quiet = 3;
  const viewSize = n + quiet * 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${viewSize} ${viewSize}`}
      shapeRendering="crispEdges"
      className={className}
      role="img"
      aria-label="Hub Handoff QR Code"
    >
      <rect width={viewSize} height={viewSize} fill="#FFFFFF" />
      {matrix.map((row, r) =>
        Array.from(row).map((cell, c) =>
          cell ? (
            <rect key={`${r}-${c}`} x={c + quiet} y={r + quiet} width={1} height={1} fill="#0F172A" />
          ) : null
        )
      )}
    </svg>
  );
}
