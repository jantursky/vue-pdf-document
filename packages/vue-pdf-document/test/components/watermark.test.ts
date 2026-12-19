import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'

import { Document, Page, renderToBuffer, Text, View, Watermark } from '../../src'
import { layoutBoxes, pdfText } from '../fixtures'

const doc = (withWatermark: boolean) =>
  defineComponent(
    () => () =>
      h(Document, null, () =>
        h(Page, { size: [300, 300] } as never, () => [
          ...(withWatermark ? [h(Watermark, { text: 'DRAFT' })] : []),
          h(View, { style: { padding: 20 } }, () => h(Text, null, () => 'Body text')),
        ]),
      ),
  )

describe('Watermark', () => {
  it('draws its text on the page', async () => {
    const bytes = await renderToBuffer(doc(true))
    expect(pdfText(bytes)).toContain('DRAFT')
  })

  it('leaves the content layout unchanged', async () => {
    const content = (withWatermark: boolean) =>
      layoutBoxes(doc(withWatermark)).then((boxes) =>
        boxes.filter((box) => box.text === 'Body text').map((box) => [box.x, box.y, box.width]),
      )
    expect(await content(true)).toEqual(await content(false))
  })
})
