import { inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'

import { Document, Page, PdfRenderError, renderToBuffer, Text } from '../../src'

const doc = (props: Record<string, unknown>) =>
  defineComponent(() => () => h(Document, props as never, () => h(Page, null, () => h(Text, null, () => 'x'))))

const raw = (bytes: Uint8Array) => Buffer.from(bytes).toString('latin1')

/** The decompressed stream of the first embedded file. Byte offsets in `latin1` text match the bytes. */
const embeddedFile = (bytes: Uint8Array) => {
  const text = raw(bytes)
  const start = text.indexOf('stream\n', text.indexOf('/Type /EmbeddedFile')) + 'stream\n'.length
  const end = text.indexOf('\nendstream', start)
  return inflateSync(Buffer.from(bytes).subarray(start, end)).toString('utf8')
}

describe('PDF/A metadata', () => {
  it('rejects a conformant document without a language, naming the field', async () => {
    const render = renderToBuffer(doc({ conformance: 'PDF/A-2b', title: 'Invoice' }))
    await expect(render).rejects.toBeInstanceOf(PdfRenderError)
    await expect(render).rejects.toThrow(/language/)
  })

  it('rejects a conformant document without a title', async () => {
    await expect(renderToBuffer(doc({ conformance: 'PDF/A-2b', language: 'en' }))).rejects.toThrow(/title/)
  })

  it('renders a conformant document with title and language', async () => {
    const bytes = await renderToBuffer(doc({ conformance: 'PDF/A-2b', title: 'Invoice', language: 'en' }))
    expect(raw(bytes)).toContain('%PDF')
  })
})

describe('attachments', () => {
  it('embeds each attachment under its name', async () => {
    const bytes = await renderToBuffer(
      doc({ attachments: [{ name: 'factur-x.xml', data: '<Invoice/>', mimeType: 'text/xml' }] }),
    )
    expect(raw(bytes)).toContain('/EmbeddedFiles')
    expect(raw(bytes)).toContain('factur-x.xml')
    expect(embeddedFile(bytes)).toBe('<Invoice/>')
  })

  it('writes the PDF/A-3 relationship of an attachment', async () => {
    const bytes = await renderToBuffer(
      doc({ attachments: [{ name: 'factur-x.xml', data: '<Invoice/>', relationship: 'Data' }] }),
    )
    expect(raw(bytes)).toContain('/AFRelationship /Data')
  })

  it('rejects an empty name', async () => {
    await expect(renderToBuffer(doc({ attachments: [{ name: '', data: 'x' }] }))).rejects.toThrow(/name/)
  })

  it('rejects duplicate names', async () => {
    const render = renderToBuffer(
      doc({
        attachments: [
          { name: 'data.xml', data: 'a' },
          { name: 'data.xml', data: 'b' },
        ],
      }),
    )
    await expect(render).rejects.toThrow(/data\.xml/)
  })
})
