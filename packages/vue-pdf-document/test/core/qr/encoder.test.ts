// Each reference matrix was checked with zbarimg, which decodes it back to the same value. Regenerate them only
// after a decoder confirms the new output.
import { describe, expect, it } from 'vitest'

import { encodeQr, type QrMatrix } from '../../../src/core/qr/encoder'
import reference from './reference.json'

const asRows = (qr: QrMatrix) => qr.modules.map((row) => row.map((cell) => (cell ? '1' : '0')).join(''))

describe('encodeQr', () => {
  for (const fixture of reference) {
    it(`matches the reference for version ${fixture.version} at level ${fixture.level}`, () => {
      const qr = encodeQr(fixture.value, fixture.level as 'L' | 'M' | 'Q' | 'H', {
        version: fixture.version,
        mask: fixture.mask,
      })
      expect(qr.version).toBe(fixture.version)
      expect(asRows(qr)).toEqual(fixture.rows)
    })
  }

  it('picks the smallest version that fits', () => {
    expect(encodeQr('a', 'L').version).toBe(1)
    expect(encodeQr('https://example.com', 'L').version).toBe(2)
  })

  it('chooses a mask when none is given, and the size follows the version', () => {
    const qr = encodeQr('https://example.com/invoice/2026-001', 'M')
    expect(qr.size).toBe(17 + 4 * qr.version)
  })

  it('throws a RangeError when the value is too long for the supported versions', () => {
    expect(() => encodeQr('x'.repeat(400), 'H')).toThrow(RangeError)
  })

  it('fits exactly 271 bytes at level L in version 10 and rejects one more', () => {
    expect(encodeQr('x'.repeat(271), 'L').version).toBe(10)
    expect(() => encodeQr('x'.repeat(272), 'L')).toThrow(RangeError)
  })

  it('throws a RangeError when a forced version is too small', () => {
    expect(() => encodeQr('x'.repeat(50), 'H', { version: 1 })).toThrow(RangeError)
  })
})
