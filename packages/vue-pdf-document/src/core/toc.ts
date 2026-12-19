import { shallowReactive, type InjectionKey } from 'vue'

/** One line of the table of contents: a bookmarked element's title and the page it lands on. */
export interface TocEntry {
  title: string
  page: number
}

/** Filled in by the renderer between its passes; the `TableOfContents` component reads it. */
export interface TocState {
  entries: TocEntry[]
}

export const tocKey: InjectionKey<TocState> = Symbol('toc')

export const createTocState = (): TocState => shallowReactive({ entries: [] })
