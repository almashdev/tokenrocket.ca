/** How long someone has waited, in words (ported from the reference platform). */
export function waitWords(min: number): string {
  const m = Math.max(0, Math.round(min))
  if (m < 60) return `${m} min`
  if (m < 1440) return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`
  return `${Math.floor(m / 1440)} d ${Math.floor((m % 1440) / 60)} h`
}
