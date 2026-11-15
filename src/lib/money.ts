/** Integer cents and a currency code as people read them: "USD 12,500.00". */
export function money(cents: unknown, currency: unknown): string {
  const n = typeof cents === 'number' ? cents : typeof cents === 'string' && cents.trim() ? Number(cents) : NaN
  if (!Number.isFinite(n)) return ''
  return `${(typeof currency === 'string' && currency ? currency : 'usd').toUpperCase()} ${(n / 100).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
/** A date (YYYY-MM-DD, read as that day) or a moment, as "November 16, 2026". */
export function longDate(v: unknown): string {
  if (typeof v !== 'string' || !v) return ''
  const day = /^\d{4}-\d{2}-\d{2}$/.test(v)
  const d = new Date(day ? `${v}T12:00:00Z` : v)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric', timeZone: day ? 'UTC' : 'America/Toronto' })
}
