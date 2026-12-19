/** The step a render failed in: building the layout input, laying it out, or writing the PDF. */
export type RenderPhase = 'snapshot' | 'layout' | 'render'

const PREFIX = '[vue-pdf-document] '

/** A failed render. `phase` says which step failed and `cause` holds the original error. */
export class PdfRenderError extends Error {
  readonly phase: RenderPhase

  constructor(phase: RenderPhase, cause: unknown) {
    const message = cause instanceof Error ? cause.message : String(cause)
    super(message.startsWith(PREFIX) ? message : PREFIX + message, { cause })
    this.name = 'PdfRenderError'
    this.phase = phase
  }
}
