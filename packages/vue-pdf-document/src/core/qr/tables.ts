// Block layout and alignment positions of QR versions 1 to 10, from the ISO/IEC 18004 tables as published in
// segno (BSD 3-Clause, Copyright (c) 2016 - 2024 Lars Heuer). Data only; the encoder reads it.

export type ErrorLevel = 'L' | 'M' | 'Q' | 'H'

/** Error-correction block layout per version (1-10) and level: [blocks, codewords per block, data codewords per block] per group. */
export const ECC_BLOCKS: Record<number, Record<ErrorLevel, [number, number, number][]>> = {
  1: {
    L: [[1, 26, 19]],
    M: [[1, 26, 16]],
    Q: [[1, 26, 13]],
    H: [[1, 26, 9]],
  },
  2: {
    L: [[1, 44, 34]],
    M: [[1, 44, 28]],
    Q: [[1, 44, 22]],
    H: [[1, 44, 16]],
  },
  3: {
    L: [[1, 70, 55]],
    M: [[1, 70, 44]],
    Q: [[2, 35, 17]],
    H: [[2, 35, 13]],
  },
  4: {
    L: [[1, 100, 80]],
    M: [[2, 50, 32]],
    Q: [[2, 50, 24]],
    H: [[4, 25, 9]],
  },
  5: {
    L: [[1, 134, 108]],
    M: [[2, 67, 43]],
    Q: [
      [2, 33, 15],
      [2, 34, 16],
    ],
    H: [
      [2, 33, 11],
      [2, 34, 12],
    ],
  },
  6: {
    L: [[2, 86, 68]],
    M: [[4, 43, 27]],
    Q: [[4, 43, 19]],
    H: [[4, 43, 15]],
  },
  7: {
    L: [[2, 98, 78]],
    M: [[4, 49, 31]],
    Q: [
      [2, 32, 14],
      [4, 33, 15],
    ],
    H: [
      [4, 39, 13],
      [1, 40, 14],
    ],
  },
  8: {
    L: [[2, 121, 97]],
    M: [
      [2, 60, 38],
      [2, 61, 39],
    ],
    Q: [
      [4, 40, 18],
      [2, 41, 19],
    ],
    H: [
      [4, 40, 14],
      [2, 41, 15],
    ],
  },
  9: {
    L: [[2, 146, 116]],
    M: [
      [3, 58, 36],
      [2, 59, 37],
    ],
    Q: [
      [4, 36, 16],
      [4, 37, 17],
    ],
    H: [
      [4, 36, 12],
      [4, 37, 13],
    ],
  },
  10: {
    L: [
      [2, 86, 68],
      [2, 87, 69],
    ],
    M: [
      [4, 69, 43],
      [1, 70, 44],
    ],
    Q: [
      [6, 43, 19],
      [2, 44, 20],
    ],
    H: [
      [6, 43, 15],
      [2, 44, 16],
    ],
  },
}

/** Alignment pattern centres per version (version 1 has none). */
export const ALIGNMENT_CENTRES: Record<number, number[]> = {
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
}
