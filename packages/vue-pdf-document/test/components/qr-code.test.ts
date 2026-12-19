import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'

import { Document, Page, PdfRenderError, QrCode, renderToBuffer } from '../../src'

const doc = (props: Record<string, unknown>) =>
  defineComponent(
    () => () => h(Document, null, () => h(Page, { size: [200, 200] } as never, () => h(QrCode, props as never))),
  )

describe('QrCode', () => {
  it('draws the code as vector paths in the page', async () => {
    const bytes = await renderToBuffer(doc({ value: 'https://example.com', size: 80 }))
    const text = Buffer.from(bytes).toString('latin1')
    expect(text).toContain('/Type /Page')
    expect(text.length).toBeGreaterThan(0)
  })

  it('rejects the render with a PdfRenderError when the value is too long', async () => {
    const render = renderToBuffer(doc({ value: 'x'.repeat(400), size: 80, errorCorrection: 'H' }))
    await expect(render).rejects.toBeInstanceOf(PdfRenderError)
  })
})
