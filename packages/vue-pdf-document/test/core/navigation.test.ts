import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'

import { Document, Link, Page, renderToBuffer, Text, View } from '../../src'

const doc = (page: () => unknown) =>
  defineComponent(() => () => h(Document, null, () => h(Page, { size: [300, 300] } as never, page as never)))

const raw = (bytes: Uint8Array) => Buffer.from(bytes).toString('latin1')

describe('bookmarks', () => {
  it('writes one outline entry per bookmark, and a string is its title', async () => {
    const bytes = await renderToBuffer(
      doc(() => [h(View, { bookmark: 'Intro' } as never, () => h(Text, null, () => 'a'))]),
    )
    expect(raw(bytes)).toContain('/Outlines')
    expect(raw(bytes)).toContain('(Intro)')
    expect(raw(bytes).match(/\/Title \(/g)).toHaveLength(1)
  })

  it('lists outline entries in document order', async () => {
    const bytes = await renderToBuffer(
      doc(() => [
        h(View, { bookmark: 'First' } as never, () => h(Text, null, () => 'a')),
        h(View, { bookmark: 'Second' } as never, () => h(Text, null, () => 'b')),
        h(View, { bookmark: 'Third' } as never, () => h(Text, null, () => 'c')),
      ]),
    )
    const text = raw(bytes)
    expect(raw(bytes).match(/\/Title \(/g)).toHaveLength(3)
    expect([text.indexOf('(First)'), text.indexOf('(Second)'), text.indexOf('(Third)')]).toEqual(
      [...[text.indexOf('(First)'), text.indexOf('(Second)'), text.indexOf('(Third)')]].sort((a, b) => a - b),
    )
  })

  it('nests an entry under the entry whose ref is its parent', async () => {
    const bytes = await renderToBuffer(
      doc(() => [
        h(View, { bookmark: { title: 'Details', ref: 'details' } } as never, () => h(Text, null, () => 'a')),
        h(View, { bookmark: { title: 'Sub', parent: 'details' } } as never, () => h(Text, null, () => 'b')),
      ]),
    )
    const text = raw(bytes)
    // Object number of the object whose dictionary holds `marker`: the last `N 0 obj` before it.
    const objectNumber = (marker: string) => {
      const at = text.indexOf(marker)
      const header = text.lastIndexOf(' 0 obj', at)
      return text.slice(text.lastIndexOf('\n', header) + 1, header)
    }
    const details = objectNumber('/Title (Details)')
    const sub = objectNumber('/Title (Sub)')
    // pdfkit writes /Parent before /Title in the same dictionary, so read the dictionary that holds the title.
    const titleAt = text.indexOf('/Title (Sub)')
    const dictionary = text.slice(text.lastIndexOf(' 0 obj', titleAt), titleAt)
    expect(/\/Parent (\d+) 0 R/.exec(dictionary)?.[1]).toBe(details)
    expect(details).not.toBe(sub)
  })
})

describe('internal links', () => {
  it('forwards a #id href and writes a destination for the element with that id', async () => {
    const bytes = await renderToBuffer(
      doc(() => [
        h(Link, { src: '#terms' } as never, () => h(Text, null, () => 'Terms')),
        h(View, { id: 'terms' } as never, () => h(Text, null, () => 'T')),
      ]),
    )
    expect(raw(bytes)).toContain('/Subtype /Link')
    expect(raw(bytes)).toContain('terms')
  })
})

describe('unknown anchors', () => {
  it('warns when a #id link has no element with that id', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await renderToBuffer(doc(() => [h(Link, { src: '#missing' } as never, () => h(Text, null, () => 'x'))]))
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"#missing"'))
    warn.mockRestore()
  })

  it('stays quiet when the target exists', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await renderToBuffer(
      doc(() => [
        h(Link, { src: '#here' } as never, () => h(Text, null, () => 'x')),
        h(View, { id: 'here' } as never, () => h(Text, null, () => 'y')),
      ]),
    )
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})
