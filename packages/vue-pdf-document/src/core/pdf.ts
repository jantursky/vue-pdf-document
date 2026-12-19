// Apps that type-check this source through a `paths` alias don't include the shim on their own.
// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="../shims.d.ts" />
import { upperFirst } from '@react-pdf/fns'
import FontStore from '@react-pdf/font'
import layoutDocument from '@react-pdf/layout'
import renderPDF from '@react-pdf/render'
import PDFDocument from 'pdfkit'
import { h, nextTick, toValue, type App, type AppContext, type Component, type MaybeRefOrGetter } from 'vue'

import type { DocumentAttachment, DocumentPropsOf, PropsOptional, RenderInfo, Style } from '../components/types'
import { createRoot, type PdfRoot, type Props } from './nodes'
import { PdfRenderError, type RenderPhase } from './errors'
import { renderer } from './renderer'
import { toLayoutPages, type Layout } from './inspect'
import { snapshot, type LayoutNode } from './snapshot'
import { createTocState, tocKey, type TocEntry, type TocState } from './toc'

let store: FontStore | undefined
// The store opens the standard fonts through pdfkit as soon as it's built, so it's built
// on first use. Importing the package then stays free of side effects, which keeps
// server-side bundles that inline pdfkit (and break its lazy font requires) working.
const fontStore = (): FontStore => (store ??= new FontStore())

/** Registers fonts, emoji sources and hyphenation for every document. Same API as react-pdf's `Font`. */
export const Font: FontStore = new Proxy({} as FontStore, {
  get(_, key) {
    const target = fontStore()
    const value: unknown = Reflect.get(target, key, target)
    return typeof value === 'function' ? (value as (...args: unknown[]) => unknown).bind(target) : value
  },
})

/** An identity helper, kept for parity with react-pdf so style objects can be shared. */
export const StyleSheet = {
  create: <T extends Record<string, Style>>(styles: T): T => styles,
}

export interface RenderOptions {
  /** Aborts the render. The call then rejects with a `DOMException` named `AbortError`. */
  signal?: AbortSignal
}

export interface PdfOptions {
  /** Called with the document's Vue app before it mounts, to install plugins or provide values. */
  setup?: (app: App) => void
}

export { PdfRenderError, type RenderPhase } from './errors'

export interface PdfInstance {
  /** Lays out and renders the current tree. */
  toBlob: (options?: RenderOptions) => Promise<Blob>
  toBuffer: (options?: RenderOptions) => Promise<Uint8Array>
  /** Renders the current tree as a stream of PDF chunks. Cancelling the stream aborts the render. */
  toStream: (options?: RenderOptions) => ReadableStream<Uint8Array>
  /** Lays out the current tree without writing a PDF and resolves to its pages, boxes and text. */
  toLayout: (options?: RenderOptions) => Promise<Layout>
  /** Pages of the last finished render, or `null` before the first one. */
  readonly pageCount: number | null
  /** Calls `listener` after Vue patches the tree, for example when a prop it reads changes. */
  onChange: (listener: () => void) => () => void
  /** Unmounts the Vue app behind the document. The instance can't render afterwards. */
  unmount: () => void
}

const omitUndefined = (object: Props): Props =>
  Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined))

// Layout's declarations show one parameter; at runtime every step also receives the font store.
const layout = layoutDocument as unknown as (doc: LayoutNode, fonts: FontStore) => Promise<LayoutNode>
const render = renderPDF as unknown as (ctx: PDFDocument, doc: LayoutNode) => PDFDocument

const createContext = (props: Props): PDFDocument => {
  const conformance = props.conformance as string | undefined
  const ctx = new PDFDocument({
    compress: true,
    subset: conformance,
    // PDF/A-1 needs PDF 1.4 and PDF/A-2/3 need 1.7; pdfkit's default 1.3 skips the PDF/A metadata.
    pdfVersion: props.pdfVersion ?? (conformance ? (conformance.startsWith('PDF/A-1') ? '1.4' : '1.7') : undefined),
    lang: props.language,
    displayTitle: true,
    autoFirstPage: false,
    ownerPassword: props.ownerPassword,
    userPassword: props.userPassword,
    permissions: props.permissions,
    pageLayout: props.pageLayout,
    info: omitUndefined({
      Title: props.title,
      Author: props.author,
      Subject: props.subject,
      Keywords: props.keywords,
      Creator: props.creator ?? 'vue-pdf-document',
      Producer: props.producer ?? 'vue-pdf-document',
      CreationDate: props.creationDate ?? new Date(),
      ModificationDate: props.modificationDate,
    }),
  })
  if (typeof props.pageMode === 'string') ctx._root.data.PageMode = upperFirst(props.pageMode)
  // pdfkit embeds files with `file()`, which its typings leave out.
  const embed = (ctx as PDFDocument & { file: (src: Uint8Array, options: object) => void }).file.bind(ctx)
  for (const attachment of attachments(props)) {
    const data = typeof attachment.data === 'string' ? new TextEncoder().encode(attachment.data) : attachment.data
    embed(data, {
      name: attachment.name,
      type: attachment.mimeType,
      description: attachment.description,
      relationship: attachment.relationship,
    })
  }
  return ctx
}

/** The attachments a document declares. */
const attachments = (props: Props): DocumentAttachment[] =>
  (props.attachments as DocumentAttachment[] | undefined) ?? []

/** A document setting that the output cannot meet, or `undefined` when all is well. Checked before layout. */
const documentProblem = (props: Props): string | undefined => {
  if (typeof props.conformance === 'string') {
    if (!props.title) return 'A PDF/A document needs a title: set `title` on <Document>.'
    if (!props.language) return 'A PDF/A document needs a language: set `language` on <Document>.'
  }
  const names = new Set<string>()
  for (const attachment of attachments(props)) {
    if (!attachment.name) return 'Every attachment needs a name.'
    if (names.has(attachment.name)) return `Two attachments are named "${attachment.name}"; names must be unique.`
    names.add(attachment.name)
  }
  return undefined
}

// Checked by name: DOM shims (happy-dom, jsdom) bring their own `DOMException` class.
export const isAbortError = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { name?: unknown }).name === 'AbortError'

const abortError = (signal: AbortSignal): DOMException =>
  isAbortError(signal.reason)
    ? (signal.reason as DOMException)
    : new DOMException('[vue-pdf-document] The render was aborted.', 'AbortError')

const checkpoint = (signal: AbortSignal | undefined): void => {
  if (signal?.aborted) throw abortError(signal)
}

const wrap =
  (phase: RenderPhase) =>
  (error: unknown): never => {
    throw isAbortError(error) || error instanceof PdfRenderError ? error : new PdfRenderError(phase, error)
  }

/** Settles with `promise`, or rejects as soon as `signal` aborts. Layout itself can't be interrupted. */
const untilAborted = <T>(promise: Promise<T>, signal: AbortSignal | undefined): Promise<T> => {
  if (!signal) return promise
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(abortError(signal))
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort))
  })
}

const writePdf = (doc: LayoutNode, laidOut: LayoutNode, onChunk: (chunk: Uint8Array) => void, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    let settled = false
    const settle = (error?: unknown) => {
      if (settled) return
      settled = true
      signal?.removeEventListener('abort', onAbort)
      if (error === undefined) resolve()
      // Engine errors pass through as they are; `run` wraps them.
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
      else reject(error)
    }
    const onAbort = () => {
      if (signal) settle(abortError(signal))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
    try {
      const stream = render(createContext(doc.props ?? {}), laidOut)
      stream.on('data', (chunk: Uint8Array) => {
        if (!settled) onChunk(chunk)
      })
      stream.on('end', () => settle())
      stream.on('error', (error: unknown) => settle(error))
    } catch (error) {
      settle(error)
    }
  })

/** Snapshots and lays out `root`, checking `signal` between the steps. Shared by PDF renders and `toLayout`. */
/** Every node in `node` that has a bookmark, in document order. */
const bookmarkedNodes = (node: LayoutNode, found: { title: string; page?: number }[] = []) => {
  const bookmark = node.props?.bookmark
  if (bookmark && typeof bookmark === 'object' && 'title' in bookmark && typeof bookmark.title === 'string') {
    found.push({ title: bookmark.title })
  }
  for (const child of node.children ?? []) bookmarkedNodes(child, found)
  return found
}

const hasTableOfContents = (node: LayoutNode): boolean =>
  node.props?.tableOfContents === true || (node.children ?? []).some(hasTableOfContents)

/** Each bookmark's page in a laid-out tree, in the same order `bookmarkedNodes` lists them. */
const bookmarkPages = (laidOut: LayoutNode): TocEntry[] => {
  const entries: TocEntry[] = []
  ;(laidOut.children ?? []).forEach((page, index) => {
    for (const { title } of bookmarkedNodes(page)) entries.push({ title, page: index + 1 })
  })
  return entries
}

/**
 * Lays out `root`. A document with a `TableOfContents` takes two extra steps first: its titles are collected, then one
 * layout pass finds their pages and the list is filled with them before the final layout.
 */
const layOut = async (
  root: PdfRoot,
  context: AppContext,
  signal?: AbortSignal,
  toc?: TocState,
): Promise<{ doc: LayoutNode; laidOut: LayoutNode }> => {
  checkpoint(signal)
  let doc: LayoutNode
  try {
    doc = snapshot(root, context)
  } catch (error) {
    return wrap('snapshot')(error)
  }
  warnUnknownAnchors(doc)
  const problem = documentProblem(doc.props ?? {})
  if (problem) return wrap('snapshot')(new Error(problem))
  if (toc && hasTableOfContents(doc)) {
    const titles = bookmarkedNodes(doc)
    toc.entries = titles.map(({ title }) => ({ title, page: 0 }))
    await nextTick()
    doc = snapshot(root, context)
    checkpoint(signal)
    const firstPass = await untilAborted(layout(doc, fontStore()), signal).catch(wrap('layout'))
    const pages = bookmarkPages(firstPass)
    toc.entries = titles.map(({ title }, index) => ({ title, page: pages[index]?.page ?? 0 }))
    await nextTick()
    doc = snapshot(root, context)
  }
  checkpoint(signal)
  const laidOut = await untilAborted(layout(doc, fontStore()), signal).catch(wrap('layout'))
  checkpoint(signal)
  return { doc, laidOut }
}

/**
 * A `#id` link to an element that no longer exists is written without a target and fails silently in the viewer.
 * Warn at render time so the missing id shows up in the console.
 */
const warnUnknownAnchors = (doc: LayoutNode): void => {
  const ids = new Set<string>()
  const targets: string[] = []
  const visit = (node: LayoutNode): void => {
    const id = node.props?.id
    if (typeof id === 'string') ids.add(id)
    for (const key of ['src', 'href'] as const) {
      const value = node.props?.[key]
      if (typeof value === 'string' && value.startsWith('#')) targets.push(value.slice(1))
    }
    node.children?.forEach(visit)
  }
  visit(doc)
  for (const target of new Set(targets)) {
    if (!ids.has(target)) console.warn(`vue-pdf-document: link to "#${target}" has no element with id "${target}".`)
  }
}

/** Snapshots, lays out and writes `root`. Resolves to the page count. */
const run = async (
  root: PdfRoot,
  context: AppContext,
  onChunk: (chunk: Uint8Array) => void,
  signal?: AbortSignal,
  toc?: TocState,
): Promise<number> => {
  const { doc, laidOut } = await layOut(root, context, signal, toc)
  await writePdf(doc, laidOut, onChunk, signal).catch(wrap('render'))
  return laidOut.children?.length ?? 0
}

const concat = (chunks: Uint8Array[]): Uint8Array => {
  const result = new Uint8Array(chunks.reduce((total, chunk) => total + chunk.length, 0))
  let offset = 0
  for (const chunk of chunks) {
    result.set(chunk, offset)
    offset += chunk.length
  }
  return result
}

/** `pdf()`'s arguments after the document: props are required when the document requires some. */
export type PdfArgs<C> =
  PropsOptional<C> extends true
    ? [props?: MaybeRefOrGetter<DocumentPropsOf<C> | undefined>, options?: PdfOptions]
    : [props: MaybeRefOrGetter<DocumentPropsOf<C>>, options?: PdfOptions]

/** The one-shot functions' arguments after the document. */
export type RenderArgs<C> =
  PropsOptional<C> extends true
    ? [props?: DocumentPropsOf<C>, options?: RenderOptions & PdfOptions]
    : [props: DocumentPropsOf<C>, options?: RenderOptions & PdfOptions]

export const mountDocument = (
  document: Component,
  props?: MaybeRefOrGetter<Props | undefined>,
  options: PdfOptions = {},
): PdfInstance => {
  const root = createRoot()
  const listeners = new Set<() => void>()
  root.onChange = () => {
    for (const listener of [...listeners]) listener()
  }
  const app = renderer.createApp({ render: () => h(document, toValue(props)) })
  const toc = createTocState()
  app.provide(tocKey, toc)
  options.setup?.(app)
  app.mount(root)
  let mounted = true
  let pageCount: number | null = null

  const renderRoot = async (onChunk: (chunk: Uint8Array) => void, signal?: AbortSignal): Promise<number> => {
    if (!mounted) throw new PdfRenderError('snapshot', new Error('This document was unmounted.'))
    pageCount = await run(root, app._context, onChunk, signal, toc)
    return pageCount
  }

  const toChunks = async (signal?: AbortSignal): Promise<[chunks: Uint8Array[], pages: number]> => {
    const chunks: Uint8Array[] = []
    const pages = await renderRoot((chunk) => chunks.push(chunk), signal)
    return [chunks, pages]
  }

  return {
    async toBlob({ signal } = {}) {
      const [chunks, pages] = await toChunks(signal)
      const blob = new Blob(chunks as BlobPart[], { type: 'application/pdf' })
      const onRender = root.children[0]?.kind === 'element' ? root.children[0].props.onRender : undefined
      if (typeof onRender === 'function') (onRender as (info: RenderInfo) => void)({ blob, pageCount: pages })
      return blob
    },
    async toBuffer({ signal } = {}) {
      return concat((await toChunks(signal))[0])
    },
    async toLayout({ signal } = {}) {
      if (!mounted) throw new PdfRenderError('snapshot', new Error('This document was unmounted.'))
      const { laidOut } = await layOut(root, app._context, signal, toc)
      pageCount = laidOut.children?.length ?? 0
      return toLayoutPages(laidOut)
    },
    toStream({ signal } = {}) {
      const controller = new AbortController()
      const abort = () => controller.abort(signal?.reason)
      if (signal?.aborted) abort()
      else signal?.addEventListener('abort', abort, { once: true })
      let cancelled = false
      return new ReadableStream<Uint8Array>({
        start(stream) {
          renderRoot((chunk) => stream.enqueue(chunk), controller.signal)
            .then(
              () => {
                if (!cancelled) stream.close()
              },
              (error: unknown) => {
                if (!cancelled) stream.error(error)
              },
            )
            .finally(() => signal?.removeEventListener('abort', abort))
        },
        cancel() {
          cancelled = true
          controller.abort()
        },
      })
    },
    get pageCount() {
      return pageCount
    },
    onChange(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    unmount() {
      if (!mounted) return
      mounted = false
      listeners.clear()
      root.onChange = null
      app.unmount()
    },
  }
}

/**
 * Mounts `document` with the PDF renderer and returns a handle to render it. The
 * component must render a `<Document>`. Props are read through `toValue`, so a ref or
 * getter keeps the tree in sync with the data and `onChange` fires when it moves.
 */
export const pdf = <C extends Component>(document: C, ...[props, options]: PdfArgs<C>): PdfInstance =>
  mountDocument(document, props, options)

const once = async <T>(
  document: Component,
  [props, options]: [props?: unknown, options?: RenderOptions & PdfOptions],
  use: (instance: PdfInstance, options?: RenderOptions) => Promise<T>,
) => {
  const instance = mountDocument(document, props as Props | undefined, options)
  try {
    return await use(instance, options)
  } finally {
    instance.unmount()
  }
}

/** Renders `document` once to PDF bytes. Works in Node, workers and the browser. */
export const renderToBuffer = <C extends Component>(document: C, ...args: RenderArgs<C>): Promise<Uint8Array> =>
  once(document, args, (instance, options) => instance.toBuffer(options))

/** Renders `document` once to a PDF `Blob`. */
export const renderToBlob = <C extends Component>(document: C, ...args: RenderArgs<C>): Promise<Blob> =>
  once(document, args, (instance, options) => instance.toBlob(options))

/** Lays `document` out once, without writing a PDF, and resolves to its pages, boxes and text. */
export const renderToLayout = <C extends Component>(document: C, ...args: RenderArgs<C>): Promise<Layout> =>
  once(document, args, (instance, options) => instance.toLayout(options))

/**
 * Renders `document` once as a stream of PDF chunks. The document is unmounted when the
 * stream closes, fails or is cancelled. Convert it for Node with `Readable.fromWeb()`.
 */
export const renderToStream = <C extends Component>(
  document: C,
  ...[props, options]: RenderArgs<C>
): ReadableStream<Uint8Array> => {
  const instance = mountDocument(document, props, options)
  const reader = instance.toStream(options).getReader()
  return new ReadableStream<Uint8Array>({
    async pull(stream) {
      try {
        const { done, value } = await reader.read()
        if (!done) {
          stream.enqueue(value)
          return
        }
        instance.unmount()
        stream.close()
      } catch (error) {
        instance.unmount()
        stream.error(error)
      }
    },
    async cancel(reason) {
      await reader.cancel(reason)
      instance.unmount()
    },
  })
}
