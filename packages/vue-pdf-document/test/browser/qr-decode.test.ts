import * as pdfjs from 'pdfjs-dist/build/pdf.mjs'
import jsQR from 'jsqr'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'

import { Document, Page, QrCode, renderToBlob } from '../../src'

pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.mjs', import.meta.url).toString()

const value = 'https://example.com/invoice/2026-001'

describe('the QR code in a rendered PDF', () => {
  it('decodes to the input value when a PDF reader rasterizes the page', async () => {
    const doc = h(Document, { title: 'QR' }, () =>
      h(Page, { size: 'A5' }, () => h(QrCode, { value, size: 160, errorCorrection: 'M' } as never)),
    )
    const data = new Uint8Array(await (await renderToBlob(doc)).arrayBuffer())
    const pdf = await pdfjs.getDocument({ data }).promise
    const page = await pdf.getPage(1)
    const viewport = page.getViewport({ scale: 3 })

    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)
    const context = canvas.getContext('2d')
    expect(context).not.toBeNull()
    await page.render({ canvasContext: context!, viewport, canvas }).promise

    const image = context!.getImageData(0, 0, canvas.width, canvas.height)
    const code = jsQR(image.data, image.width, image.height)
    expect(code?.data).toBe(value)
  })
})
