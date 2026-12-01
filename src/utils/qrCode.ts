import { toast } from '../stores/useToastStore';

/**
 * Production ISO/IEC 18004 Standard QR Code Generator
 * Pure TypeScript implementation (zero external dependencies)
 * Supports Versions 1 to 20, Error Correction Levels L, M, Q, H,
 * Canvas 2D rasterization (PNG) and scalable vector graphics (SVG).
 */

export type QrErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';

// Error correction enum codes according to ISO/IEC 18004
const EC_CODE: Record<QrErrorCorrectionLevel, number> = {
  L: 1,
  M: 0,
  Q: 3,
  H: 2
};

// Mode indicators
const MODE_8BIT_BYTE = 0x4;

// Galois Field (GF 256) tables
const EXP_TABLE = new Array<number>(256);
const LOG_TABLE = new Array<number>(256);

(() => {
  for (let i = 0; i < 8; i++) {
    EXP_TABLE[i] = 1 << i;
  }
  for (let i = 8; i < 256; i++) {
    EXP_TABLE[i] =
      EXP_TABLE[i - 4] ^ EXP_TABLE[i - 5] ^ EXP_TABLE[i - 6] ^ EXP_TABLE[i - 8];
  }
  for (let i = 0; i < 255; i++) {
    LOG_TABLE[EXP_TABLE[i]] = i;
  }
})();

function glog(n: number): number {
  if (n < 1) throw new Error(`glog(${n}) error`);
  return LOG_TABLE[n];
}

function gexp(n: number): number {
  while (n < 0) n += 255;
  while (n >= 256) n -= 255;
  return EXP_TABLE[n];
}

// Polynomial operations in GF(256)
class QRPolynomial {
  num: number[];

  constructor(num: number[], shift = 0) {
    let offset = 0;
    while (offset < num.length && num[offset] === 0) {
      offset++;
    }
    this.num = new Array(num.length - offset + shift);
    for (let i = 0; i < num.length - offset; i++) {
      this.num[i] = num[i + offset];
    }
    for (let i = num.length - offset; i < this.num.length; i++) {
      this.num[i] = 0;
    }
  }

  get(index: number): number {
    return this.num[index];
  }

  getLength(): number {
    return this.num.length;
  }

  multiply(e: QRPolynomial): QRPolynomial {
    const num = new Array(this.getLength() + e.getLength() - 1).fill(0);
    for (let i = 0; i < this.getLength(); i++) {
      for (let j = 0; j < e.getLength(); j++) {
        num[i + j] ^= gexp(glog(this.get(i)) + glog(e.get(j)));
      }
    }
    return new QRPolynomial(num);
  }

  mod(e: QRPolynomial): QRPolynomial {
    if (this.getLength() - e.getLength() < 0) {
      return this;
    }
    const ratio = glog(this.get(0)) - glog(e.get(0));
    const num = new Array(this.getLength());
    for (let i = 0; i < this.getLength(); i++) {
      num[i] = this.get(i);
    }
    for (let i = 0; i < e.getLength(); i++) {
      num[i] ^= gexp(glog(e.get(i)) + ratio);
    }
    return new QRPolynomial(num).mod(e);
  }
}

// RS Block definition: [count, totalCount, dataCount]
interface RSBlock {
  totalCount: number;
  dataCount: number;
}

const RS_BLOCK_TABLE: Record<number, Record<number, number[]>> = {
  1: { 1: [1, 26, 19], 0: [1, 26, 16], 3: [1, 26, 13], 2: [1, 26, 9] },
  2: { 1: [1, 44, 34], 0: [1, 44, 28], 3: [1, 44, 22], 2: [1, 44, 16] },
  3: { 1: [1, 70, 55], 0: [1, 70, 44], 3: [2, 35, 17], 2: [2, 35, 13] },
  4: { 1: [1, 100, 80], 0: [2, 50, 32], 3: [2, 50, 24], 2: [4, 25, 9] },
  5: { 1: [1, 134, 108], 0: [2, 67, 43], 3: [2, 33, 15, 2, 34, 16], 2: [2, 33, 11, 2, 34, 12] },
  6: { 1: [2, 86, 68], 0: [4, 43, 27], 3: [4, 43, 19], 2: [4, 43, 15] },
  7: { 1: [2, 98, 78], 0: [4, 49, 31], 3: [2, 32, 14, 4, 33, 15], 2: [4, 39, 13, 1, 40, 14] },
  8: { 1: [2, 121, 97], 0: [2, 60, 38, 2, 61, 39], 3: [4, 40, 18, 2, 41, 19], 2: [4, 40, 14, 2, 41, 15] },
  9: { 1: [2, 146, 116], 0: [3, 58, 36, 2, 59, 37], 3: [4, 36, 16, 4, 37, 17], 2: [4, 36, 12, 4, 37, 13] },
  10: { 1: [2, 86, 68, 2, 87, 69], 0: [4, 69, 43, 1, 70, 44], 3: [6, 43, 19, 2, 44, 20], 2: [6, 43, 15, 2, 44, 16] },
  11: { 1: [4, 101, 81], 0: [1, 80, 50, 4, 81, 51], 3: [4, 50, 22, 4, 51, 23], 2: [3, 36, 12, 8, 37, 13] },
  12: { 1: [2, 116, 92, 2, 117, 93], 0: [6, 58, 36, 2, 59, 37], 3: [4, 46, 20, 6, 47, 21], 2: [7, 42, 14, 4, 43, 15] },
  13: { 1: [4, 133, 107], 0: [8, 59, 37, 1, 60, 38], 3: [8, 44, 20, 4, 45, 21], 2: [12, 33, 11, 4, 34, 12] },
  14: { 1: [3, 145, 115, 1, 146, 116], 0: [4, 64, 40, 5, 65, 41], 3: [11, 36, 16, 5, 37, 17], 2: [11, 36, 12, 5, 37, 13] },
  15: { 1: [5, 109, 87, 1, 110, 88], 0: [5, 65, 41, 5, 66, 42], 3: [5, 54, 24, 7, 55, 25], 2: [11, 36, 12, 7, 37, 13] },
  16: { 1: [5, 122, 98, 1, 123, 99], 0: [7, 73, 45, 3, 74, 46], 3: [15, 43, 19, 2, 44, 20], 2: [3, 45, 15, 13, 46, 16] },
  17: { 1: [1, 135, 107, 5, 136, 108], 0: [10, 74, 46, 1, 75, 47], 3: [1, 50, 22, 15, 51, 23], 2: [2, 42, 14, 17, 43, 15] },
  18: { 1: [5, 150, 120, 1, 151, 121], 0: [9, 69, 43, 4, 70, 44], 3: [17, 50, 22, 1, 51, 23], 2: [2, 42, 14, 19, 43, 15] },
  19: { 1: [3, 141, 113, 4, 142, 114], 0: [3, 70, 44, 11, 71, 45], 3: [17, 47, 21, 4, 48, 22], 2: [9, 39, 13, 16, 40, 14] },
  20: { 1: [3, 135, 107, 5, 136, 108], 0: [3, 67, 41, 13, 68, 42], 3: [15, 54, 24, 5, 55, 25], 2: [15, 43, 15, 10, 44, 16] }
};

function getRSBlocks(version: number, errorCorrectionLevel: number): RSBlock[] {
  const rsBlock = RS_BLOCK_TABLE[version]?.[errorCorrectionLevel];
  if (!rsBlock) {
    throw new Error(`Unsupported QR version ${version} with EC level ${errorCorrectionLevel}`);
  }
  const length = rsBlock.length / 3;
  const list: RSBlock[] = [];
  for (let i = 0; i < length; i++) {
    const count = rsBlock[i * 3 + 0];
    const totalCount = rsBlock[i * 3 + 1];
    const dataCount = rsBlock[i * 3 + 2];
    for (let j = 0; j < count; j++) {
      list.push({ totalCount, dataCount });
    }
  }
  return list;
}

// Alignment pattern coordinate table
const ALIGNMENT_PATTERN_TABLE: Record<number, number[]> = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
  11: [6, 30, 54],
  12: [6, 32, 58],
  13: [6, 34, 62],
  14: [6, 26, 46, 66],
  15: [6, 26, 48, 70],
  16: [6, 26, 50, 74],
  17: [6, 30, 54, 78],
  18: [6, 30, 56, 82],
  19: [6, 30, 58, 86],
  20: [6, 34, 62, 90]
};

// BitBuffer implementation
class QRBitBuffer {
  buffer: number[] = [];
  length = 0;

  get(index: number): boolean {
    const bufIndex = Math.floor(index / 8);
    return ((this.buffer[bufIndex] >>> (7 - (index % 8))) & 1) === 1;
  }

  put(num: number, length: number): void {
    for (let i = 0; i < length; i++) {
      this.putBit(((num >>> (length - i - 1)) & 1) === 1);
    }
  }

  putBit(bit: boolean): void {
    const bufIndex = Math.floor(this.length / 8);
    if (this.buffer.length <= bufIndex) {
      this.buffer.push(0);
    }
    if (bit) {
      this.buffer[bufIndex] |= 0x80 >>> (this.length % 8);
    }
    this.length++;
  }
}

// Error correction polynomial
function getErrorCorrectionPolynomial(errorCorrectionLength: number): QRPolynomial {
  let a = new QRPolynomial([1], 0);
  for (let i = 0; i < errorCorrectionLength; i++) {
    a = a.multiply(new QRPolynomial([1, gexp(i)], 0));
  }
  return a;
}

// BCH Format (G15 = x^10 + x^8 + x^5 + x^4 + x^2 + x + 1) and Version (G18) generator polynomials
const BCH_FORMAT_INFO = 0x537;
const BCH_FORMAT_MASK = 0x5412;
const BCH_VERSION_INFO = 0x1f25;

function getBCHTypeInfo(data: number): number {
  let d = data << 10;
  while (getBCHDigit(d) - getBCHDigit(BCH_FORMAT_INFO) >= 0) {
    d ^= BCH_FORMAT_INFO << (getBCHDigit(d) - getBCHDigit(BCH_FORMAT_INFO));
  }
  return ((data << 10) | d) ^ BCH_FORMAT_MASK;
}

function getBCHTypeNumber(data: number): number {
  let d = data << 12;
  while (getBCHDigit(d) - getBCHDigit(BCH_VERSION_INFO) >= 0) {
    d ^= BCH_VERSION_INFO << (getBCHDigit(d) - getBCHDigit(BCH_VERSION_INFO));
  }
  return (data << 12) | d;
}

function getBCHDigit(data: number): number {
  let digit = 0;
  while (data !== 0) {
    digit++;
    data >>>= 1;
  }
  return digit;
}

// Mask condition evaluations
function getMask(maskPattern: number, i: number, j: number): boolean {
  switch (maskPattern) {
    case 0:
      return (i + j) % 2 === 0;
    case 1:
      return i % 2 === 0;
    case 2:
      return j % 3 === 0;
    case 3:
      return (i + j) % 3 === 0;
    case 4:
      return (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0;
    case 5:
      return ((i * j) % 2) + ((i * j) % 3) === 0;
    case 6:
      return (((i * j) % 2) + ((i * j) % 3)) % 2 === 0;
    case 7:
      return (((i * j) % 3) + ((i + j) % 2)) % 2 === 0;
    default:
      throw new Error(`Invalid mask pattern: ${maskPattern}`);
  }
}

// Lost point penalty calculations for mask selection
function getLostPoint(modules: (boolean | null)[][]): number {
  const moduleCount = modules.length;
  let lostPoint = 0;

  // Level 1: Five consecutive same-color modules
  for (let row = 0; row < moduleCount; row++) {
    for (let col = 0; col < moduleCount; col++) {
      let sameCount = 0;
      const dark = modules[row][col];
      for (let r = -1; r <= 1; r++) {
        if (row + r < 0 || moduleCount <= row + r) continue;
        for (let c = -1; c <= 1; c++) {
          if (col + c < 0 || moduleCount <= col + c) continue;
          if (r === 0 && c === 0) continue;
          if (dark === modules[row + r][col + c]) {
            sameCount++;
          }
        }
      }
      if (sameCount > 5) {
        lostPoint += 3 + sameCount - 5;
      }
    }
  }

  // Level 2: 2x2 blocks of same color
  for (let row = 0; row < moduleCount - 1; row++) {
    for (let col = 0; col < moduleCount - 1; col++) {
      let count = 0;
      if (modules[row][col]) count++;
      if (modules[row + 1][col]) count++;
      if (modules[row][col + 1]) count++;
      if (modules[row + 1][col + 1]) count++;
      if (count === 0 || count === 4) {
        lostPoint += 3;
      }
    }
  }

  // Level 3: 1:1:3:1:1 pattern check
  for (let row = 0; row < moduleCount; row++) {
    for (let col = 0; col < moduleCount - 6; col++) {
      if (
        modules[row][col] &&
        !modules[row][col + 1] &&
        modules[row][col + 2] &&
        modules[row][col + 3] &&
        modules[row][col + 4] &&
        !modules[row][col + 5] &&
        modules[row][col + 6]
      ) {
        lostPoint += 40;
      }
    }
  }

  for (let col = 0; col < moduleCount; col++) {
    for (let row = 0; row < moduleCount - 6; row++) {
      if (
        modules[row][col] &&
        !modules[row + 1][col] &&
        modules[row + 2][col] &&
        modules[row + 3][col] &&
        modules[row + 4][col] &&
        !modules[row + 5][col] &&
        modules[row + 6][col]
      ) {
        lostPoint += 40;
      }
    }
  }

  // Level 4: Dark/light module ratio
  let darkCount = 0;
  for (let col = 0; col < moduleCount; col++) {
    for (let row = 0; row < moduleCount; row++) {
      if (modules[row][col]) darkCount++;
    }
  }
  const ratio = Math.abs((100 * darkCount) / moduleCount / moduleCount - 50) / 5;
  lostPoint += ratio * 10;

  return lostPoint;
}

/**
 * Core QR Code Generator
 */
export class QRCodeGenerator {
  version: number;
  errorCorrectionLevel: number;
  modules: (boolean | null)[][] = [];
  moduleCount = 0;

  constructor(version: number, errorCorrectionLevel: QrErrorCorrectionLevel) {
    this.version = version;
    this.errorCorrectionLevel = EC_CODE[errorCorrectionLevel];
    this.moduleCount = version * 4 + 17;
  }

  /**
   * Determine minimum version needed to encode UTF-8 data
   */
  static findMinimumVersion(
    dataBytes: Uint8Array,
    ecLevel: QrErrorCorrectionLevel
  ): number {
    const ecCode = EC_CODE[ecLevel];
    for (let v = 1; v <= 20; v++) {
      const rsBlocks = getRSBlocks(v, ecCode);
      let totalDataCount = 0;
      for (const b of rsBlocks) {
        totalDataCount += b.dataCount;
      }
      // Mode (4 bits) + length (8 or 16 bits) + data bits
      const lengthBits = v < 10 ? 8 : 16;
      const totalBitsNeeded = 4 + lengthBits + dataBytes.length * 8;
      if (totalBitsNeeded <= totalDataCount * 8) {
        return v;
      }
    }
    throw new Error('Data is too long for QR Code (max ~1,000 bytes)');
  }

  make(text: string): boolean[][] {
    const encoder = new TextEncoder();
    const dataBytes = encoder.encode(text);

    // Auto-adjust version if required
    const minVersion = QRCodeGenerator.findMinimumVersion(
      dataBytes,
      this.getEcLevelName()
    );
    if (this.version < minVersion) {
      this.version = minVersion;
      this.moduleCount = this.version * 4 + 17;
    }

    const buffer = new QRBitBuffer();
    buffer.put(MODE_8BIT_BYTE, 4);
    const lengthBits = this.version < 10 ? 8 : 16;
    buffer.put(dataBytes.length, lengthBits);
    for (let i = 0; i < dataBytes.length; i++) {
      buffer.put(dataBytes[i], 8);
    }

    // Determine total data capacity in bits
    const rsBlocks = getRSBlocks(this.version, this.errorCorrectionLevel);
    let totalDataCount = 0;
    for (const b of rsBlocks) {
      totalDataCount += b.dataCount;
    }
    const totalDataBits = totalDataCount * 8;

    // Terminator
    if (buffer.length + 4 <= totalDataBits) {
      buffer.put(0, 4);
    } else {
      buffer.put(0, totalDataBits - buffer.length);
    }

    // Padding to byte boundary
    while (buffer.length % 8 !== 0) {
      buffer.putBit(false);
    }

    // Fill with alternating padding bytes 0xEC, 0x11
    while (buffer.length < totalDataBits) {
      buffer.put(0xec, 8);
      if (buffer.length < totalDataBits) {
        buffer.put(0x11, 8);
      }
    }

    // Create interleaved data with Reed-Solomon Error Correction
    const finalData = this.createBytes(buffer, rsBlocks);

    // Find best mask pattern
    let bestMaskPattern = 0;
    let minLostPoint = Infinity;

    for (let mask = 0; mask < 8; mask++) {
      this.initModules();
      this.setupPositionProbePattern(0, 0);
      this.setupPositionProbePattern(this.moduleCount - 7, 0);
      this.setupPositionProbePattern(0, this.moduleCount - 7);
      this.setupPositionAdjustPattern();
      this.setupTimingPattern();
      this.setupTypeInfo(true, mask);
      if (this.version >= 7) {
        this.setupTypeNumber(true);
      }
      this.mapData(finalData, mask);

      const lostPoint = getLostPoint(this.modules);
      if (lostPoint < minLostPoint) {
        minLostPoint = lostPoint;
        bestMaskPattern = mask;
      }
    }

    // Apply best mask
    this.initModules();
    this.setupPositionProbePattern(0, 0);
    this.setupPositionProbePattern(this.moduleCount - 7, 0);
    this.setupPositionProbePattern(0, this.moduleCount - 7);
    this.setupPositionAdjustPattern();
    this.setupTimingPattern();
    this.setupTypeInfo(false, bestMaskPattern);
    if (this.version >= 7) {
      this.setupTypeNumber(false);
    }
    this.mapData(finalData, bestMaskPattern);

    return this.modules.map((row) => row.map((cell) => cell === true));
  }

  private getEcLevelName(): QrErrorCorrectionLevel {
    for (const [k, v] of Object.entries(EC_CODE)) {
      if (v === this.errorCorrectionLevel) return k as QrErrorCorrectionLevel;
    }
    return 'M';
  }

  private initModules(): void {
    this.modules = [];
    for (let row = 0; row < this.moduleCount; row++) {
      this.modules.push(new Array(this.moduleCount).fill(null));
    }
  }

  private setupPositionProbePattern(row: number, col: number): void {
    for (let r = -1; r <= 7; r++) {
      if (row + r <= -1 || this.moduleCount <= row + r) continue;
      for (let c = -1; c <= 7; c++) {
        if (col + c <= -1 || this.moduleCount <= col + c) continue;
        if (
          (0 <= r && r <= 6 && (c === 0 || c === 6)) ||
          (0 <= c && c <= 6 && (r === 0 || r === 6)) ||
          (2 <= r && r <= 4 && 2 <= c && c <= 4)
        ) {
          this.modules[row + r][col + c] = true;
        } else {
          this.modules[row + r][col + c] = false;
        }
      }
    }
  }

  private setupTimingPattern(): void {
    for (let r = 8; r < this.moduleCount - 8; r++) {
      if (this.modules[r][6] !== null) continue;
      this.modules[r][6] = r % 2 === 0;
    }
    for (let c = 8; c < this.moduleCount - 8; c++) {
      if (this.modules[6][c] !== null) continue;
      this.modules[6][c] = c % 2 === 0;
    }
  }

  private setupPositionAdjustPattern(): void {
    const pos = ALIGNMENT_PATTERN_TABLE[this.version] || [];
    for (let i = 0; i < pos.length; i++) {
      for (let j = 0; j < pos.length; j++) {
        const row = pos[i];
        const col = pos[j];
        if (this.modules[row][col] !== null) continue;

        for (let r = -2; r <= 2; r++) {
          for (let c = -2; c <= 2; c++) {
            if (
              r === -2 ||
              r === 2 ||
              c === -2 ||
              c === 2 ||
              (r === 0 && c === 0)
            ) {
              this.modules[row + r][col + c] = true;
            } else {
              this.modules[row + r][col + c] = false;
            }
          }
        }
      }
    }
  }

  private setupTypeNumber(test: boolean): void {
    const bits = getBCHTypeNumber(this.version);
    for (let i = 0; i < 18; i++) {
      const mod = !test && ((bits >> i) & 1) === 1;
      this.modules[Math.floor(i / 3)][(i % 3) + this.moduleCount - 8 - 3] = mod;
    }
    for (let i = 0; i < 18; i++) {
      const mod = !test && ((bits >> i) & 1) === 1;
      this.modules[(i % 3) + this.moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
    }
  }

  private setupTypeInfo(test: boolean, maskPattern: number): void {
    const data = (this.errorCorrectionLevel << 3) | maskPattern;
    const bits = getBCHTypeInfo(data);

    // Vertical
    for (let i = 0; i < 15; i++) {
      const mod = !test && ((bits >> i) & 1) === 1;
      if (i < 6) {
        this.modules[i][8] = mod;
      } else if (i < 8) {
        this.modules[i + 1][8] = mod;
      } else {
        this.modules[this.moduleCount - 15 + i][8] = mod;
      }
    }

    // Horizontal
    for (let i = 0; i < 15; i++) {
      const mod = !test && ((bits >> i) & 1) === 1;
      if (i < 8) {
        this.modules[8][this.moduleCount - i - 1] = mod;
      } else if (i === 8) {
        this.modules[8][7] = mod;
      } else {
        this.modules[8][14 - i] = mod;
      }
    }

    // Fixed dark module
    this.modules[this.moduleCount - 8][8] = !test;
  }

  private mapData(data: number[], maskPattern: number): void {
    let inc = -1;
    let row = this.moduleCount - 1;
    let bitIndex = 7;
    let byteIndex = 0;

    for (let col = this.moduleCount - 1; col > 0; col -= 2) {
      if (col === 6) col--;

      while (true) {
        for (let c = 0; c < 2; c++) {
          if (this.modules[row][col - c] === null) {
            let dark = false;
            if (byteIndex < data.length) {
              dark = ((data[byteIndex] >>> bitIndex) & 1) === 1;
            }
            const mask = getMask(maskPattern, row, col - c);
            if (mask) {
              dark = !dark;
            }
            this.modules[row][col - c] = dark;
            bitIndex--;
            if (bitIndex === -1) {
              byteIndex++;
              bitIndex = 7;
            }
          }
        }

        row += inc;
        if (row < 0 || this.moduleCount <= row) {
          row -= inc;
          inc = -inc;
          break;
        }
      }
    }
  }

  private createBytes(buffer: QRBitBuffer, rsBlocks: RSBlock[]): number[] {
    let offset = 0;
    let maxDcCount = 0;
    let maxEcCount = 0;

    const dcData: number[][] = new Array(rsBlocks.length);
    const ecData: number[][] = new Array(rsBlocks.length);

    for (let r = 0; r < rsBlocks.length; r++) {
      const dcCount = rsBlocks[r].dataCount;
      const ecCount = rsBlocks[r].totalCount - dcCount;

      maxDcCount = Math.max(maxDcCount, dcCount);
      maxEcCount = Math.max(maxEcCount, ecCount);

      dcData[r] = new Array(dcCount);
      for (let i = 0; i < dcData[r].length; i++) {
        dcData[r][i] = 0xff & buffer.buffer[i + offset];
      }
      offset += dcCount;

      const rsPoly = getErrorCorrectionPolynomial(ecCount);
      const rawPoly = new QRPolynomial(dcData[r], rsPoly.getLength() - 1);
      const modPoly = rawPoly.mod(rsPoly);

      ecData[r] = new Array(rsPoly.getLength() - 1);
      for (let i = 0; i < ecData[r].length; i++) {
        const modIndex = i + modPoly.getLength() - ecData[r].length;
        ecData[r][i] = modIndex >= 0 ? modPoly.get(modIndex) : 0;
      }
    }

    let totalCodeCount = 0;
    for (let i = 0; i < rsBlocks.length; i++) {
      totalCodeCount += rsBlocks[i].totalCount;
    }

    const data = new Array(totalCodeCount);
    let index = 0;

    for (let i = 0; i < maxDcCount; i++) {
      for (let r = 0; r < rsBlocks.length; r++) {
        if (i < dcData[r].length) {
          data[index++] = dcData[r][i];
        }
      }
    }

    for (let i = 0; i < maxEcCount; i++) {
      for (let r = 0; r < rsBlocks.length; r++) {
        if (i < ecData[r].length) {
          data[index++] = ecData[r][i];
        }
      }
    }

    return data;
  }
}

// ============================================================================
// PUBLIC QR CODE UTILITY HELPERS (Canvas, SVG, Downloads, Printing)
// ============================================================================

export interface QrRenderOptions {
  size?: number; // Canvas size in pixels (e.g. 512, 1024)
  margin?: number; // Quiet zone in modules (standard is 4)
  fgColor?: string; // Hex foreground color
  bgColor?: string; // Hex background color
  errorCorrectionLevel?: QrErrorCorrectionLevel;
  includeBadge?: boolean; // Center pharmacy pill badge
  badgeText?: string;
}

/**
 * Generate 2D Boolean matrix of QR Code modules
 */
export function generateQrMatrix(
  data: string,
  errorCorrectionLevel: QrErrorCorrectionLevel = 'M'
): { matrix: boolean[][]; version: number; size: number } {
  if (!data || data.trim().length === 0) {
    throw new Error('URL / Data cannot be empty');
  }
  const qr = new QRCodeGenerator(1, errorCorrectionLevel);
  const matrix = qr.make(data);
  return {
    matrix,
    version: qr.version,
    size: matrix.length
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  if (typeof (ctx as any).roundRect === 'function') {
    (ctx as any).roundRect(x, y, w, h, r);
  } else {
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}

/**
 * Render QR Code onto an HTML5 Canvas element
 */
export function renderQrToCanvas(
  canvas: HTMLCanvasElement,
  data: string,
  options: QrRenderOptions = {}
): void {
  const {
    size = 400,
    margin = 4,
    fgColor = '#0f172a',
    bgColor = '#ffffff',
    errorCorrectionLevel = 'M',
    includeBadge = false
  } = options;

  const { matrix } = generateQrMatrix(data, errorCorrectionLevel);
  const moduleCount = matrix.length;
  const totalModules = moduleCount + margin * 2;
  const modulePixelSize = size / totalModules;

  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, size, size);

  // Draw modules using exact pixel boundaries so dark modules never bleed into light gaps
  ctx.fillStyle = fgColor;
  for (let r = 0; r < moduleCount; r++) {
    const y1 = Math.round((r + margin) * modulePixelSize);
    const y2 = Math.round((r + margin + 1) * modulePixelSize);
    for (let c = 0; c < moduleCount; c++) {
      if (matrix[r][c]) {
        const x1 = Math.round((c + margin) * modulePixelSize);
        const x2 = Math.round((c + margin + 1) * modulePixelSize);
        ctx.fillRect(x1, y1, Math.max(1, x2 - x1), Math.max(1, y2 - y1));
      }
    }
  }

  // Center badge / pill icon if requested (kept <=14% width to stay safely within ECC capacity)
  if (includeBadge) {
    const badgeSize = Math.floor(size * 0.14);
    const backingPad = Math.max(2, Math.round(size * 0.008));
    const badgeX = (size - badgeSize) / 2;
    const badgeY = (size - badgeSize) / 2;
    const cornerRadius = badgeSize * 0.25;

    // White backing box with shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.15)';
    ctx.shadowBlur = Math.max(4, Math.round(size * 0.02));
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1;
    ctx.fillStyle = bgColor;

    drawRoundedRect(
      ctx,
      badgeX - backingPad,
      badgeY - backingPad,
      badgeSize + backingPad * 2,
      badgeSize + backingPad * 2,
      cornerRadius + 2
    );
    ctx.fill();
    ctx.restore();

    // Pharmacy Cross & Capsule Brand Logo in center (Left Blue #0038A8 / Right Green #00B127)
    const s = badgeSize / 100;
    const traceCross = () => {
      ctx.beginPath();
      ctx.moveTo(31, 11);
      ctx.arcTo(31, 3, 39, 3, 8);
      ctx.lineTo(61, 3);
      ctx.arcTo(69, 3, 69, 11, 8);
      ctx.lineTo(69, 31);
      ctx.lineTo(89, 31);
      ctx.arcTo(97, 31, 97, 39, 8);
      ctx.lineTo(97, 61);
      ctx.arcTo(97, 69, 89, 69, 8);
      ctx.lineTo(69, 69);
      ctx.lineTo(69, 89);
      ctx.arcTo(69, 97, 61, 97, 8);
      ctx.lineTo(39, 97);
      ctx.arcTo(31, 97, 31, 89, 8);
      ctx.lineTo(31, 69);
      ctx.lineTo(11, 69);
      ctx.arcTo(3, 69, 3, 61, 8);
      ctx.lineTo(3, 39);
      ctx.arcTo(3, 31, 11, 31, 8);
      ctx.closePath();
    };

    ctx.save();
    ctx.translate(badgeX, badgeY);
    ctx.scale(s, s);

    // Left Half (Royal Blue)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 48.2, 100);
    ctx.clip();
    traceCross();
    ctx.fillStyle = '#0038A8';
    ctx.fill();
    ctx.restore();

    // Right Half (Vibrant Green)
    ctx.save();
    ctx.beginPath();
    ctx.rect(51.8, 0, 48.2, 100);
    ctx.clip();
    traceCross();
    ctx.fillStyle = '#00B127';
    ctx.fill();
    ctx.restore();

    // White Capsule Outline
    drawRoundedRect(ctx, 19, 36, 62, 28, 14);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4.2;
    ctx.stroke();

    // Center Vertical White Divider
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(48.2, 3, 3.6, 94);

    ctx.restore();
  }
}

/**
 * Generate clean SVG string for high-resolution vector printing
 */
export function generateQrSvgString(
  data: string,
  options: QrRenderOptions = {}
): string {
  const {
    margin = 4,
    fgColor = '#0f172a',
    bgColor = '#ffffff',
    errorCorrectionLevel = 'M'
  } = options;

  const { matrix } = generateQrMatrix(data, errorCorrectionLevel);
  const moduleCount = matrix.length;
  const totalModules = moduleCount + margin * 2;

  let pathD = '';
  for (let r = 0; r < moduleCount; r++) {
    for (let c = 0; c < moduleCount; c++) {
      if (matrix[r][c]) {
        const x = c + margin;
        const y = r + margin;
        pathD += `M${x},${y}h1v1h-1z `;
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalModules} ${totalModules}" shape-rendering="crispEdges">
  <rect width="${totalModules}" height="${totalModules}" fill="${bgColor}" />
  <path d="${pathD.trim()}" fill="${fgColor}" />
</svg>`;
}

/**
 * Trigger immediate browser download of QR code as PNG image
 */
export function downloadQrAsPng(
  data: string,
  filename = 'pharmacy-qr-code.png',
  options: QrRenderOptions = {}
): void {
  const highResSize = options.size || 1024; // Default to ultra-crisp 1024px PNG
  const canvas = document.createElement('canvas');
  renderQrToCanvas(canvas, data, { ...options, size: highResSize });

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Trigger immediate browser download of QR code as SVG vector file
 */
export function downloadQrAsSvg(
  data: string,
  filename = 'pharmacy-qr-code.svg',
  options: QrRenderOptions = {}
): void {
  const svgContent = generateQrSvgString(data, options);
  const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.download = filename.endsWith('.svg') ? filename : `${filename}.svg`;
  link.href = url;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Open a professional print layout window for the QR code
 */
function escapeHtml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function printQrCode(
  data: string,
  title = 'Scan to Open Link',
  subtitle = 'PharmaSys Retail Pharmacy',
  options: QrRenderOptions = {}
): void {
  const svgContent = generateQrSvgString(data, { ...options, margin: 4 });
  const safeTitle = escapeHtml(title);
  const safeSubtitle = escapeHtml(subtitle);
  const safeData = escapeHtml(data);

  const printWindow = window.open('', '_blank', 'width=800,height=900');
  if (!printWindow) {
    toast.warning('Please allow browser popups to print the QR Code.');
    return;
  }

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Print QR Code - ${safeTitle}</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 20mm;
          }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            margin: 0;
            padding: 40px;
            text-align: center;
            color: #0f172a;
            background: #ffffff;
          }
          .card {
            max-width: 480px;
            margin: 0 auto;
            border: 2px solid #e2e8f0;
            border-radius: 24px;
            padding: 40px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.05);
          }
          .header {
            margin-bottom: 24px;
          }
          .brand {
            font-size: 14px;
            text-transform: uppercase;
            letter-spacing: 1.5px;
            font-weight: 700;
            color: #059669;
            margin-bottom: 6px;
          }
          .title {
            font-size: 26px;
            font-weight: 800;
            color: #0f172a;
            margin: 0 0 8px 0;
          }
          .subtitle {
            font-size: 14px;
            color: #64748b;
            margin: 0;
          }
          .qr-wrapper {
            max-width: 320px;
            margin: 32px auto;
            padding: 16px;
            border-radius: 16px;
            background: #ffffff;
            border: 1px solid #e2e8f0;
          }
          .qr-wrapper svg {
            width: 100%;
            height: auto;
            display: block;
          }
          .url-box {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 12px;
            padding: 12px 16px;
            font-family: monospace;
            font-size: 12px;
            color: #334155;
            word-break: break-all;
            margin-top: 24px;
          }
          .instructions {
            margin-top: 20px;
            font-size: 13px;
            color: #64748b;
          }
          @media print {
            body { padding: 0; }
            .card { border: none; box-shadow: none; padding: 20px 0; }
          }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="header">
            <div class="brand">${safeSubtitle}</div>
            <h1 class="title">${safeTitle}</h1>
            <p class="subtitle">Open camera on your iPhone or Android to scan</p>
          </div>
          <div class="qr-wrapper">
            ${svgContent}
          </div>
          <div class="url-box">${safeData}</div>
          <div class="instructions">
            Point your smartphone camera at the QR code above.<br>
            A prompt will appear to automatically open the web page.
          </div>
        </div>
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 500);
          };
        </script>
      </body>
    </html>
  `);

  printWindow.document.close();
}
