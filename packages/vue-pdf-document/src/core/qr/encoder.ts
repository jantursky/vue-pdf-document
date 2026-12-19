import { ALIGNMENT_CENTRES, ECC_BLOCKS, type ErrorLevel } from './tables'

/** A QR code as a square of dark (`true`) and light modules, without the quiet zone. */
export interface QrMatrix {
  version: number
  size: number
  modules: boolean[][]
}

/** The largest version this encoder produces. */
export const MAX_VERSION = 10

type Grid = boolean[][]

const newGrid = (size: number): Grid => Array.from({ length: size }, () => new Array<boolean>(size).fill(false))

const cellAt = (grid: Grid, x: number, y: number): boolean => grid[y]?.[x] ?? false

const setCell = (grid: Grid, x: number, y: number, dark: boolean): void => {
  const row = grid[y]
  if (row && x >= 0 && x < row.length) row[x] = dark
}

// GF(256) arithmetic with the QR generator polynomial 0x11D.
const multiply = (x: number, y: number): number => {
  let z = 0
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d)
    z ^= ((y >>> i) & 1) * x
  }
  return z & 0xff
}

/** The Reed-Solomon generator polynomial with `degree` coefficients. */
const divisorOf = (degree: number): number[] => {
  const result = new Array<number>(degree).fill(0)
  result[degree - 1] = 1
  let root = 1
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = multiply(result[j] ?? 0, root)
      if (j + 1 < degree) result[j] = (result[j] ?? 0) ^ (result[j + 1] ?? 0)
    }
    root = multiply(root, 0x02)
  }
  return result
}

/** The `degree` error-correction codewords for `data`. */
const errorCodewords = (data: number[], degree: number): number[] => {
  const divisor = divisorOf(degree)
  const remainder = new Array<number>(degree).fill(0)
  for (const byte of data) {
    const factor = byte ^ (remainder.shift() ?? 0)
    remainder.push(0)
    divisor.forEach((coefficient, j) => {
      remainder[j] = (remainder[j] ?? 0) ^ multiply(coefficient, factor)
    })
  }
  return remainder
}

const ERROR_LEVEL_BITS: Record<ErrorLevel, number> = { L: 1, M: 0, Q: 3, H: 2 }

const dataCodewords = (version: number, level: ErrorLevel): number =>
  (ECC_BLOCKS[version]?.[level] ?? []).reduce((total, [blocks, , data]) => total + blocks * data, 0)

/** The data segment in bits: mode, character count, the UTF-8 bytes, terminator and padding to full codewords. */
const dataBits = (bytes: Uint8Array, version: number, level: ErrorLevel): number[] => {
  const bits: number[] = []
  const append = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1)
  }
  const capacity = dataCodewords(version, level) * 8
  append(0b0100, 4)
  append(bytes.length, version <= 9 ? 8 : 16)
  for (const byte of bytes) append(byte, 8)
  append(0, Math.min(4, capacity - bits.length))
  while (bits.length % 8 !== 0) bits.push(0)
  for (let pad = 0; bits.length < capacity; pad++) append(pad % 2 === 0 ? 0xec : 0x11, 8)
  return bits
}

/** Packs bits into bytes, most significant bit first. */
const bytesOf = (bits: number[]): number[] => {
  const bytes: number[] = []
  for (let i = 0; i < bits.length; i += 8) bytes.push(bits.slice(i, i + 8).reduce((value, bit) => value * 2 + bit, 0))
  return bytes
}

/** Splits the data into blocks, adds error correction, and interleaves the codewords as the standard requires. */
const codewords = (data: number[], version: number, level: ErrorLevel): number[] => {
  const blocks: { data: number[]; ecc: number[] }[] = []
  let offset = 0
  for (const [count, total, dataPerBlock] of ECC_BLOCKS[version]?.[level] ?? []) {
    for (let block = 0; block < count; block++) {
      const part = data.slice(offset, offset + dataPerBlock)
      offset += dataPerBlock
      blocks.push({ data: part, ecc: errorCodewords(part, total - dataPerBlock) })
    }
  }
  const longest = Math.max(0, ...blocks.map((block) => block.data.length))
  const eccLength = blocks[0]?.ecc.length ?? 0
  const result: number[] = []
  for (let i = 0; i < longest; i++) {
    for (const block of blocks) if (i < block.data.length) result.push(block.data[i] ?? 0)
  }
  for (let i = 0; i < eccLength; i++) {
    for (const block of blocks) result.push(block.ecc[i] ?? 0)
  }
  return result
}

/** Draws the finder, timing, alignment and version patterns, and reserves the format areas. */
const drawFunctionPatterns = (version: number, modules: Grid, fixed: Grid): void => {
  const size = modules.length
  const set = (x: number, y: number, dark: boolean) => {
    setCell(modules, x, y, dark)
    setCell(fixed, x, y, true)
  }
  const finder = (x0: number, y0: number) => {
    for (let dy = -1; dy <= 7; dy++) {
      for (let dx = -1; dx <= 7; dx++) {
        const x = x0 + dx
        const y = y0 + dy
        if (x < 0 || y < 0 || x >= size || y >= size) continue
        const distance = Math.max(Math.abs(dx - 3), Math.abs(dy - 3))
        set(x, y, distance !== 2 && distance !== 4 && distance <= 3)
      }
    }
  }
  finder(0, 0)
  finder(size - 7, 0)
  finder(0, size - 7)
  for (let i = 8; i < size - 8; i++) {
    set(6, i, i % 2 === 0)
    set(i, 6, i % 2 === 0)
  }
  const centres = ALIGNMENT_CENTRES[version] ?? []
  const last = centres[centres.length - 1]
  for (const cy of centres) {
    for (const cx of centres) {
      if ((cx === 6 && cy === 6) || (cx === 6 && cy === last) || (cx === last && cy === 6)) continue
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
      }
    }
  }
  // The format areas are written once the mask is known; reserve them now so data placement skips them.
  for (let i = 0; i < 9; i++) {
    if (!cellAt(fixed, i, 8)) set(i, 8, false)
    if (!cellAt(fixed, 8, i)) set(8, i, false)
  }
  for (let i = 0; i < 8; i++) {
    set(size - 1 - i, 8, false)
    set(8, size - 1 - i, false)
  }
  set(8, size - 8, true)
  if (version >= 7) drawVersion(version, size, set)
}

/** Writes the 18-bit version information (versions 7 and up) in both corners, BCH-protected. */
const drawVersion = (version: number, size: number, set: (x: number, y: number, dark: boolean) => void): void => {
  let remainder = version
  for (let i = 0; i < 12; i++) remainder = (remainder << 1) ^ ((remainder >>> 11) * 0x1f25)
  const bits = (version << 12) | remainder
  for (let i = 0; i < 18; i++) {
    const dark = ((bits >>> i) & 1) === 1
    const a = size - 11 + (i % 3)
    const b = Math.floor(i / 3)
    set(a, b, dark)
    set(b, a, dark)
  }
}

const maskCondition = (mask: number, x: number, y: number): boolean => {
  switch (mask) {
    case 0:
      return (x + y) % 2 === 0
    case 1:
      return y % 2 === 0
    case 2:
      return x % 3 === 0
    case 3:
      return (x + y) % 3 === 0
    case 4:
      return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0
    case 5:
      return ((x * y) % 2) + ((x * y) % 3) === 0
    case 6:
      return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0
    default:
      return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
  }
}

/** Writes the 15-bit format information (level and mask, BCH-protected and masked) in both copies. */
const drawFormat = (modules: Grid, level: ErrorLevel, mask: number): void => {
  const size = modules.length
  const data = (ERROR_LEVEL_BITS[level] << 3) | mask
  let remainder = data
  for (let i = 0; i < 10; i++) remainder = (remainder << 1) ^ ((remainder >>> 9) * 0x537)
  const bits = ((data << 10) | remainder) ^ 0x5412
  const bit = (i: number) => ((bits >>> i) & 1) === 1
  const put = (x: number, y: number, dark: boolean) => setCell(modules, x, y, dark)
  for (let i = 0; i <= 5; i++) put(8, i, bit(i))
  put(8, 7, bit(6))
  put(8, 8, bit(7))
  put(7, 8, bit(8))
  for (let i = 9; i < 15; i++) put(14 - i, 8, bit(i))
  for (let i = 0; i < 8; i++) put(size - 1 - i, 8, bit(i))
  for (let i = 8; i < 15; i++) put(8, size - 15 + i, bit(i))
  put(8, size - 8, true)
}

/** The standard penalty score: runs, 2x2 blocks, finder-like patterns and the dark proportion. */
const penalty = (modules: Grid): number => {
  const size = modules.length
  let score = 0
  const runs = (get: (i: number, j: number) => boolean) => {
    for (let i = 0; i < size; i++) {
      let run = 1
      for (let j = 1; j <= size; j++) {
        if (j < size && get(i, j) === get(i, j - 1)) run++
        else {
          if (run >= 5) score += 3 + (run - 5)
          run = 1
        }
      }
    }
  }
  runs((row, col) => cellAt(modules, col, row))
  runs((col, row) => cellAt(modules, col, row))
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const c = cellAt(modules, x, y)
      if (c === cellAt(modules, x + 1, y) && c === cellAt(modules, x, y + 1) && c === cellAt(modules, x + 1, y + 1)) {
        score += 3
      }
    }
  }
  const pattern = [true, false, true, true, true, false, true]
  const lightBefore = (line: (k: number) => boolean, j: number) => j >= 4 && [0, 1, 2, 3].every((k) => !line(j - 4 + k))
  const lightAfter = (line: (k: number) => boolean, j: number) =>
    j + 11 <= size && [0, 1, 2, 3].every((k) => !line(j + 7 + k))
  for (let i = 0; i < size; i++) {
    const row = (k: number) => cellAt(modules, k, i)
    const col = (k: number) => cellAt(modules, i, k)
    for (let j = 0; j + 7 <= size; j++) {
      if (pattern.every((value, k) => row(j + k) === value) && (lightBefore(row, j) || lightAfter(row, j))) score += 40
      if (pattern.every((value, k) => col(j + k) === value) && (lightBefore(col, j) || lightAfter(col, j))) score += 40
    }
  }
  let dark = 0
  for (const row of modules) for (const cell of row) if (cell) dark++
  const percent = (dark * 100) / (size * size)
  score += Math.floor(Math.abs(percent - 50) / 5) * 10
  return score
}

export interface EncodeOptions {
  /** One of the eight masks (0 to 7). Without it the mask with the lowest penalty is used. */
  mask?: number
  /** A version to use instead of the smallest that fits.  */
  version?: number
}

/**
 * Encodes `value` (as UTF-8 bytes) as a QR code in byte mode, using the smallest version that fits at `level`.
 * Throws a `RangeError` when the value does not fit the supported versions.
 */
export const encodeQr = (value: string, level: ErrorLevel, options: EncodeOptions = {}): QrMatrix => {
  const bytes = new TextEncoder().encode(value)
  const version = options.version ?? smallestVersion(bytes.length, level)
  const countBits = version <= 9 ? 8 : 16
  if (dataCodewords(version, level) * 8 < 4 + countBits + bytes.length * 8) {
    throw new RangeError(`The value does not fit version ${version} at level ${level}.`)
  }
  const size = 17 + 4 * version
  const fixed = newGrid(size)
  const base = newGrid(size)
  drawFunctionPatterns(version, base, fixed)

  const stream: number[] = []
  for (const byte of codewords(bytesOf(dataBits(bytes, version, level)), version, level)) {
    for (let i = 7; i >= 0; i--) stream.push((byte >>> i) & 1)
  }

  // Zig-zag placement from the bottom-right corner, skipping the timing column and the fixed modules.
  let index = 0
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right--
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j
        const upward = ((right + 1) & 2) === 0
        const y = upward ? size - 1 - vert : vert
        if (!cellAt(fixed, x, y)) {
          setCell(base, x, y, stream[index] === 1)
          index++
        }
      }
    }
  }

  const applyMask = (m: number): Grid => {
    const grid = base.map((row) => [...row])
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!cellAt(fixed, x, y) && maskCondition(m, x, y)) setCell(grid, x, y, !cellAt(grid, x, y))
      }
    }
    drawFormat(grid, level, m)
    return grid
  }

  if (options.mask !== undefined) return { version, size, modules: applyMask(options.mask) }
  let best = applyMask(0)
  let bestScore = penalty(best)
  for (let m = 1; m < 8; m++) {
    const candidate = applyMask(m)
    const score = penalty(candidate)
    if (score < bestScore) {
      best = candidate
      bestScore = score
    }
  }
  return { version, size, modules: best }
}

const smallestVersion = (bytes: number, level: ErrorLevel): number => {
  for (let version = 1; version <= MAX_VERSION; version++) {
    const countBits = version <= 9 ? 8 : 16
    if (4 + countBits + bytes * 8 <= dataCodewords(version, level) * 8) return version
  }
  throw new RangeError(
    `The value is too long for a QR code at level ${level}; at most ${MAX_VERSION} versions are supported.`,
  )
}
