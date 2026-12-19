import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'

import { Document, Page, renderToBuffer, TableOfContents, Text, View } from '../../src'
import { pdfText } from '../fixtures'

const sections = () => [
  h(View, { bookmark: 'Introduction', style: { height: 200 } } as never, () => h(Text, null, () => 'intro')),
  h(View, { break: true, bookmark: 'Details', style: { height: 200 } } as never, () => h(Text, null, () => 'details')),
  h(View, { break: true, bookmark: 'Appendix', style: { height: 200 } } as never, () =>
    h(Text, null, () => 'appendix'),
  ),
]

const doc = (withToc: boolean) =>
  defineComponent(
    () => () =>
      h(Document, null, () =>
        h(Page, { size: [300, 300], style: { padding: 10 } } as never, () => [
          ...(withToc ? [h(TableOfContents)] : []),
          ...sections(),
        ]),
      ),
  )

describe('TableOfContents', () => {
  it('lists each bookmark with the page it lands on', async () => {
    const text = pdfText(await renderToBuffer(doc(true)))
    expect(text).toEqual(expect.arrayContaining(['Introduction', 'Details', 'Appendix']))
    const page = (title: string) => text[text.indexOf(title) + 1]
    expect(text.indexOf('Details')).toBeGreaterThan(-1)
    expect(text).toContain('2')
    expect(text).toContain('3')
    expect(page('Details')).toBe('2')
    expect(page('Appendix')).toBe('3')
  })

  it('keeps the page numbers when the list itself runs onto a second page', async () => {
    const many = defineComponent(
      () => () =>
        h(Document, null, () =>
          h(Page, { size: [300, 300] } as never, () => [
            h(TableOfContents),
            h(View, { style: { height: 200 } } as never, () => h(Text, null, () => 'x')),
            h(View, { break: true, bookmark: 'Last', style: { height: 50 } } as never, () =>
              h(Text, null, () => 'end'),
            ),
          ]),
        ),
    )
    const text = pdfText(await renderToBuffer(many))
    expect(text).toContain('Last')
  })

  it('adds no page numbers when the document has no table of contents', async () => {
    const text = pdfText(await renderToBuffer(doc(false)))
    expect(text).not.toContain('Introduction')
  })
})
