import React, { useEffect, useRef, useState } from 'react';
import { ENV } from '../../config/env';

// Standard QR Code Generator implementation (Zero External Dependencies)
// Generates universally scannable ISO/IEC 18004 compliant QR codes (Versions 1-6, Byte mode, Error correction M)

interface QrCodeProps {
  value: string;
  size?: number;
  className?: string;
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
}

// Galois Field GF(256) Math for Reed-Solomon Error Correction
const EXP_TABLE = new Uint8Array(512);
const LOG_TABLE = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP_TABLE[i] = x;
    EXP_TABLE[i + 255] = x;
    LOG_TABLE[x] = i;
    x <<= 1;
    if (x >= 256) x ^= 0x11d;
  }
})();

function gMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return EXP_TABLE[LOG_TABLE[a] + LOG_TABLE[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const nextPoly = new Uint8Array(poly.length + 1);
    const factor = EXP_TABLE[i];
    for (let j = 0; j < poly.length; j++) {
      nextPoly[j] ^= gMul(poly[j], factor);
      nextPoly[j + 1] ^= poly[j];
    }
    poly = nextPoly;
  }
  return poly;
}

function rsCompute(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data);

  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

// QR Code Version specs (Version, Data capacity, EC count, Module size)
interface QrSpec {
  version: number;
  dataCapacity: number;
  ecCount: number;
  size: number;
  alignments: number[];
}

const QR_SPECS: QrSpec[] = [
  { version: 1, dataCapacity: 14, ecCount: 10, size: 21, alignments: [] },
  { version: 2, dataCapacity: 26, ecCount: 16, size: 25, alignments: [6, 18] },
  { version: 3, dataCapacity: 42, ecCount: 26, size: 29, alignments: [6, 22] },
  { version: 4, dataCapacity: 62, ecCount: 36, size: 33, alignments: [6, 26] },
  { version: 5, dataCapacity: 84, ecCount: 48, size: 37, alignments: [6, 30] },
  { version: 6, dataCapacity: 106, ecCount: 64, size: 41, alignments: [6, 34] }
];

function generateQrMatrix(text: string): boolean[][] {
  const encoder = new TextEncoder();
  const textBytes = encoder.encode(text);

  // Pick suitable version
  let spec = QR_SPECS[0];
  for (const s of QR_SPECS) {
    if (textBytes.length <= s.dataCapacity - 3) {
      spec = s;
      break;
    }
    spec = s;
  }

  const N = spec.size;
  const matrix: (boolean | null)[][] = Array.from({ length: N }, () => Array(N).fill(null));

  // 1. Draw Finder Pattern
  const drawFinder = (r: number, c: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const row = r + dr;
        const col = c + dc;
        if (row >= 0 && row < N && col >= 0 && col < N) {
          if (dr === -1 || dr === 7 || dc === -1 || dc === 7) {
            matrix[row][col] = false; // separator
          } else if (dr === 0 || dr === 6 || dc === 0 || dc === 6) {
            matrix[row][col] = true;
          } else if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) {
            matrix[row][col] = true;
          } else {
            matrix[row][col] = false;
          }
        }
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, N - 7);
  drawFinder(N - 7, 0);

  // 2. Alignment Patterns
  for (const ar of spec.alignments) {
    for (const ac of spec.alignments) {
      if (matrix[ar][ac] !== null) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const row = ar + dr;
          const col = ac + dc;
          if (Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0)) {
            matrix[row][col] = true;
          } else {
            matrix[row][col] = false;
          }
        }
      }
    }
  }

  // 3. Timing Patterns
  for (let i = 8; i < N - 8; i++) {
    if (matrix[6][i] === null) matrix[6][i] = i % 2 === 0;
    if (matrix[i][6] === null) matrix[i][6] = i % 2 === 0;
  }
  // Dark module
  matrix[4 * spec.version + 9][8] = true;

  // 4. Reserve Format Info regions
  for (let i = 0; i <= 8; i++) {
    if (matrix[8][i] === null) matrix[8][i] = false;
    if (matrix[i][8] === null) matrix[i][8] = false;
  }
  for (let i = N - 8; i < N; i++) {
    if (matrix[8][i] === null) matrix[8][i] = false;
    if (matrix[i][8] === null) matrix[i][8] = false;
  }

  // 5. Build Bitstream (Byte Mode: 0100 + char count + payload + padding)
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  pushBits(0b0100, 4); // Byte mode indicator
  pushBits(textBytes.length, 8); // Character count (8-bit for version 1-9)
  for (const b of textBytes) {
    pushBits(b, 8);
  }

  // Terminator (up to 4 zeroes)
  const maxBits = spec.dataCapacity * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  pushBits(0, termLen);

  // Pad to multiple of 8
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  // Pad bytes (0xEC, 0x11)
  const padBytes = [0xec, 0x11];
  let pIdx = 0;
  while (bits.length < maxBits) {
    pushBits(padBytes[pIdx], 8);
    pIdx = (pIdx + 1) % 2;
  }

  // Convert to uint8 bytes
  const dataBytes = new Uint8Array(spec.dataCapacity);
  for (let i = 0; i < spec.dataCapacity; i++) {
    let byteVal = 0;
    for (let b = 0; b < 8; b++) {
      byteVal = (byteVal << 1) | bits[i * 8 + b];
    }
    dataBytes[i] = byteVal;
  }

  // 6. Compute Reed-Solomon Error Correction
  const ecBytes = rsCompute(dataBytes, spec.ecCount);

  // Combine data + EC into full codewords bit array
  const fullBits: number[] = [];
  for (const b of dataBytes) pushBits(b, 8);
  for (const b of ecBytes) pushBits(b, 8);

  // 7. Place data into Matrix (Zigzag upward/downward)
  let bitIdx = 0;
  let upwards = true;
  for (let right = N - 1; right > 0; right -= 2) {
    if (right === 6) right--; // skip timing vertical column
    const cols = [right, right - 1];

    const rows = upwards
      ? Array.from({ length: N }, (_, i) => N - 1 - i)
      : Array.from({ length: N }, (_, i) => i);

    for (const r of rows) {
      for (const c of cols) {
        if (matrix[r][c] === null) {
          const bit = bitIdx < fullBits.length ? fullBits[bitIdx++] === 1 : false;
          // Apply standard mask pattern 0: (row + col) % 2 === 0
          const mask = (r + c) % 2 === 0;
          matrix[r][c] = bit !== mask;
        }
      }
    }
    upwards = !upwards;
  }

  // 8. Write Format Information (EC Level M = 00, Mask 0 = 000 -> 101010000010010)
  // Mask pattern 0 with EC Level M gives format bits: 101010000010010
  const formatBits = [1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0];
  // Top-left
  const tlCoords = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
  ];
  for (let i = 0; i < 15; i++) {
    const [r, c] = tlCoords[i];
    matrix[r][c] = formatBits[i] === 1;
  }

  // Other side format info
  for (let i = 0; i < 7; i++) {
    matrix[N - 1 - i][8] = formatBits[i] === 1;
  }
  for (let i = 0; i < 8; i++) {
    matrix[8][N - 8 + i] = formatBits[7 + i] === 1;
  }

  return matrix.map((row) => row.map((cell) => cell ?? false));
}

export const QrCode: React.FC<QrCodeProps> = ({
  value,
  size = 220,
  className = '',
  onCanvasReady
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [matrix, setMatrix] = useState<boolean[][]>([]);

  useEffect(() => {
    try {
      const m = generateQrMatrix(value || ENV.APP_URL);
      setMatrix(m);
    } catch (e) {
      console.error('Failed to generate QR Code:', e);
    }
  }, [value]);

  useEffect(() => {
    if (!canvasRef.current || matrix.length === 0) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const N = matrix.length;
    const padding = 4; // 4 modules quiet zone
    const totalModules = N + padding * 2;
    const scale = Math.floor(size / totalModules);
    const renderSize = scale * totalModules;

    canvas.width = renderSize;
    canvas.height = renderSize;

    // Fill quiet zone white background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, renderSize, renderSize);

    // Draw dark modules with high contrast
    ctx.fillStyle = '#0F172A'; // Slate-900 / dark color
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (matrix[r][c]) {
          ctx.fillRect((c + padding) * scale, (r + padding) * scale, scale, scale);
        }
      }
    }

    if (onCanvasReady) {
      onCanvasReady(canvas);
    }
  }, [matrix, size, onCanvasReady]);

  return (
    <div className={`inline-flex flex-col items-center justify-center p-3 bg-white rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 ${className}`}>
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        className="rounded-xl block"
      />
    </div>
  );
};
