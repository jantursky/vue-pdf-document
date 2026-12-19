// pdf.js ships its types for the package entry, not for the browser build the tests load.
declare module 'pdfjs-dist/build/pdf.mjs' {
  export * from 'pdfjs-dist'
}
