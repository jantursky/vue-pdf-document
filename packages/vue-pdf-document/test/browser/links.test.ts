import * as pdfjs from 'pdfjs-dist/build/pdf.mjs'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'

import { Document, Link, Page, renderToBlob, Text, View } from '../../src'

// pdf.js reads the bytes the way a viewer does: annotations and named destinations.
pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.mjs', import.meta.url).toString()

describe('internal links in a real engine', () => {
  it('opens the page with the target from a link on page 1', async () => {
    const doc = h(Document, { title: 'Links' }, () => [
      h(Page, { size: 'A6' }, () => h(Link, { src: '#target' } as never, () => h(Text, null, () => 'Go to the end'))),
      h(Page, { size: 'A6' }, () => h(Text, null, () => 'Middle')),
      h(Page, { size: 'A6' }, () => h(Text, null, () => 'Middle')),
      h(Page, { size: 'A6' }, () => h(View, { id: 'target' } as never, () => h(Text, null, () => 'The end'))),
    ])
    const data = new Uint8Array(await (await renderToBlob(doc)).arrayBuffer())
    const pdf = await pdfjs.getDocument({ data }).promise
    const annotations = await (await pdf.getPage(1)).getAnnotations()
    const link = annotations.find((annotation) => annotation.subtype === 'Link')
    expect(link).toBeDefined()

    const dest = typeof link?.dest === 'string' ? await pdf.getDestination(link.dest) : link?.dest
    expect(dest).toBeTruthy()
    expect(await pdf.getPageIndex(dest[0])).toBe(3)
  })
})
