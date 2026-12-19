import { defineComponent, h } from 'vue'

import { PdfRenderError } from '../../core/errors'
import { encodeQr, type QrMatrix } from '../../core/qr/encoder'
import type { ErrorLevel } from '../../core/qr/tables'
import { Path, Svg } from '../primitives'

export interface QrCodeProps {
  /** The text to encode, as UTF-8. Version 10 is the largest: 271 bytes at level L, 119 at level H. */
  value: string
  /** Width and height of the code in points, quiet zone included. */
  size: number
  /** Error correction level: `'M'` by default. Higher levels survive more damage and hold less. */
  errorCorrection?: ErrorLevel
  /** Colour of the dark modules: `'#000000'` by default. */
  color?: string
}

/** The quiet zone around the code, in modules. The standard asks for four. */
const QUIET_ZONE = 4

/** One path with a rectangle per run of dark modules, so the code stays a few hundred bytes of vector data. */
const pathFor = (qr: QrMatrix): string => {
  const commands: string[] = []
  qr.modules.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      if (!row[x]) {
        x++
        continue
      }
      const start = x
      while (x < row.length && row[x]) x++
      commands.push(`M${start + QUIET_ZONE} ${y + QUIET_ZONE}h${x - start}v1h-${x - start}Z`)
    }
  })
  return commands.join('')
}

/**
 * A QR code drawn as vector shapes, so it prints sharp at any size and needs no image file. The encoder is built in,
 * so the component adds no dependency. Encoding failures reject the render with a `PdfRenderError`.
 */
export const QrCode = /*#__PURE__*/ defineComponent(
  (props: QrCodeProps) => () => {
    let qr: QrMatrix
    try {
      qr = encodeQr(props.value, props.errorCorrection ?? 'M')
    } catch (error) {
      throw new PdfRenderError('render', error)
    }
    const modules = qr.size + 2 * QUIET_ZONE
    return h(Svg, { viewBox: `0 0 ${modules} ${modules}`, width: props.size, height: props.size }, () =>
      h(Path, { d: pathFor(qr), fill: props.color ?? '#000000' }),
    )
  },
  {
    name: 'QrCode',
    props: {
      value: { type: String, required: true },
      size: { type: Number, required: true },
      errorCorrection: String,
      color: String,
    } as never,
  },
)
