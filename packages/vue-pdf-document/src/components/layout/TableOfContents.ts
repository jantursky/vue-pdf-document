import { defineComponent, h, inject } from 'vue'

import { tocKey } from '../../core/toc'
import { Text, View } from '../primitives'
import type { PdfStyle, Style } from '../types'

export interface TableOfContentsProps {
  /** Style for the whole list, merged after the defaults. */
  style?: PdfStyle
}

/**
 * Lists every element with a `bookmark`, in document order, with the page it is on. The page numbers come from a
 * layout pass before the final one, so the list itself does not shift them.
 */
export const TableOfContents = /*#__PURE__*/ defineComponent(
  (props: TableOfContentsProps) => () => {
    const toc = inject(tocKey, null)
    const entries = toc?.entries ?? []
    const defaults: Style = { flexDirection: 'column' }
    const style: PdfStyle = props.style ? [defaults, ...[props.style].flat()] : defaults
    return h(View, { tableOfContents: true, style }, () =>
      entries.map((entry) =>
        h(View, { style: { flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 4 } }, () => [
          h(Text, { style: { flexGrow: 1 } }, () => entry.title),
          h(Text, null, () => String(entry.page)),
        ]),
      ),
    )
  },
  {
    name: 'TableOfContents',
    props: { style: null } as never,
  },
)
