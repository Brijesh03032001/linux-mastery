// Print only the cheat sheet, black on white. Everything that neither is the sheet nor contains it is
// hidden (`:has` keeps the sheet's ancestors). Colours here are deliberately absolute: a printout is
// black and white whatever the screen theme is.
export const PRINT_CSS = `
@media print {
  @page { margin: 12mm; }
  html, body { background: #fff !important; }
  body *:not(:has([data-print-sheet])):not([data-print-sheet]):not([data-print-sheet] *) { display: none !important; }
  [data-print-sheet], [data-print-sheet] * {
    color: #000 !important;
    background: transparent !important;
    box-shadow: none !important;
    text-shadow: none !important;
  }
  [data-print-sheet] * { border-color: #9a9a9a !important; }
  [data-print-sheet] button, [data-print-sheet] [data-print-hide] { display: none !important; }
  [data-print-sheet] a { text-decoration: none !important; }
  [data-print-sheet] :is(section, tr, li, pre, figure) { break-inside: avoid; }
  [data-print-sheet] :is(h1, h2, h3) { break-after: avoid; }
  [data-print-sheet] pre { white-space: pre-wrap !important; overflow: visible !important; }
  [data-print-sheet] .overflow-x-auto { overflow: visible !important; }
}
`
