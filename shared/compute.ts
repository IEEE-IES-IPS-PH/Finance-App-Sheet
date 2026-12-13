/**
 * @fileoverview Number helpers shared by the form schemas, the PDF generator and
 * the API. Every derived figure is computed from base values, never typed in.
 */

export type Cell = string | number | null | undefined
export interface Row {
  _id: string
  [key: string]: Cell
}
export interface FormData {
  fields: Record<string, unknown>
  tables: Record<string, Row[]>
}

/** Parses input such as "₱ 1,250.50" into a number. Anything unreadable becomes 0. */
export function num(v: unknown): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0
  if (typeof v !== 'string') return 0
  const cleaned = v.replace(/[^0-9.-]/g, '')
  const n = Number.parseFloat(cleaned)
  return Number.isFinite(n) ? n : 0
}

/** Rounds to centavos without floating-point drift (for example 0.1 + 0.2). */
export const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100

export const sum = (values: number[]): number => round2(values.reduce((a, b) => a + b, 0))

export const product = (a: unknown, b: unknown): number => round2(num(a) * num(b))

/** Formats an amount as "₱ 1,234.00" (or "$" for USD), with a true minus sign. */
export function formatMoney(n: number, currency: 'PHP' | 'USD' = 'PHP'): string {
  const symbol = currency === 'USD' ? '$' : '₱'
  const s = Math.abs(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${n < 0 ? '−' : ''}${symbol} ${s}`
}

/** Formats money for PDFs, which use "PHP" because the built-in fonts have no ₱ glyph. */
export function formatMoneyPdf(n: number, currency: 'PHP' | 'USD' = 'PHP'): string {
  const s = Math.abs(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${n < 0 ? '-' : ''}${currency} ${s}`
}

export function formatNumber(n: number): string {
  return n.toLocaleString('en-PH', { maximumFractionDigits: 2 })
}

let counter = 0
/** Returns a short id that is unique within the page, for new table rows. */
export function rowId(): string {
  counter = (counter + 1) % 1e6
  return `r${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`
}
