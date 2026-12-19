import { defineComponent, h } from 'vue'

import { Text, View } from '../primitives'

export interface WatermarkProps {
  /** The text drawn on every page, for example `'DRAFT'`. */
  text: string
  /** Rotation in degrees, counter-clockwise for negative values. `-45` by default. */
  angle?: number
  /** `0.1` by default. */
  opacity?: number
  /** `#9ca3af` (gray) by default. */
  color?: string
  /** `72` by default. */
  fontSize?: number
}

/**
 * Text drawn in the centre of every page, rotated and faint, without changing the layout of the content. The layer is
 * fixed, so it repeats on each page. It draws in document order, so put it first in the page to keep it behind the
 * content.
 */
export const Watermark = defineComponent(
  (props: WatermarkProps) => () =>
    h(
      View,
      {
        fixed: true,
        style: {
          position: 'absolute',
          top: 0,
          left: 0,
          // Width and height, not the right and bottom insets: the engine drops the text when all four insets are set.
          width: '100%',
          height: '100%',
          justifyContent: 'center',
          alignItems: 'center',
        },
      },
      () => [
        h(
          Text,
          {
            style: {
              fontSize: props.fontSize ?? 72,
              color: props.color ?? '#9ca3af',
              opacity: props.opacity ?? 0.1,
              transform: `rotate(${props.angle ?? -45}deg)`,
            },
          },
          () => props.text,
        ),
      ],
    ),
  {
    name: 'Watermark',
    props: {
      text: { type: String, required: true },
      angle: Number,
      opacity: Number,
      color: String,
      fontSize: Number,
    } as never,
  },
)
