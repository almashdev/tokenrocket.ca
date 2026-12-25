'use client'

/** Prints the page (or saves it as a PDF from the print dialog). */
export const PrintButton = ({ className }: { className: string }) => <button type="button" data-bm="ghost" onClick={() => window.print()} className={className}>Print or save as PDF</button>
