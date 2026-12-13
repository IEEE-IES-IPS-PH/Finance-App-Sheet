// Builds the printable PDF of a form in the browser, following the templates in "PDF SAMPLES".
// Approved forms carry each signer's name, date and drawn signature; anything else is watermarked DRAFT.

import { jsPDF, GState } from 'jspdf'
import { autoTable } from 'jspdf-autotable'
import { formatMoneyPdf, formatNumber, num } from '../../shared/compute'
import { cellValue, tableTotals, type FieldDef, type FormDef } from '../../shared/forms'
import { ORG_NAME } from '../../shared/org'
import type { FormRecord } from '../../shared/types'
import { fmtDate, fmtDateTime, fmtMonth } from '../lib/format'

const NAVY: [number, number, number] = [26, 59, 110]
const INK: [number, number, number] = [19, 33, 55]
const SLATE: [number, number, number] = [86, 101, 126]
const HAZE: [number, number, number] = [232, 237, 243]
const MARGIN = 16

let logoCache: string | null = null
async function logoDataUrl(): Promise<string | null> {
  if (logoCache) return logoCache
  try {
    const blob = await (await fetch('/brand/logo.png')).blob()
    logoCache = await new Promise<string>((res, rej) => {
      const r = new FileReader()
      r.onload = () => res(String(r.result))
      r.onerror = rej
      r.readAsDataURL(blob)
    })
    return logoCache
  } catch {
    return null
  }
}

function fieldText(f: FieldDef, v: unknown, currency: 'PHP' | 'USD'): string {
  if (v === undefined || v === null || v === '') return '—'
  if (Array.isArray(v)) return v.filter((x) => String(x).trim()).join(', ') || '—'
  if (f.type === 'money') return formatMoneyPdf(num(v), currency)
  if (f.type === 'date') return fmtDate(String(v))
  if (f.type === 'month') return fmtMonth(String(v))
  if (f.type === 'formRef') return `Form #${v} in the Finance app`
  return String(v)
}

const lastY = (doc: jsPDF): number => (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? MARGIN

function ensureSpace(doc: jsPDF, y: number, needed: number): number {
  if (y + needed > doc.internal.pageSize.getHeight() - 18) {
    doc.addPage()
    return MARGIN + 4
  }
  return y
}

export function pdfFileName(def: FormDef, rec: FormRecord): string {
  const safe = `${def.short} ${rec.title} ${rec.status === 'Approved' ? '' : 'DRAFT'}`.replace(/[^\p{L}\p{N} ._-]/gu, ' ').replace(/\s+/g, ' ').trim()
  return `${safe}.pdf`
}

export async function generatePdf(def: FormDef, rec: FormRecord): Promise<void> {
  const landscape = def.key === 'mft' || def.key === 'eft'
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: landscape ? 'landscape' : 'portrait' })
  const W = doc.internal.pageSize.getWidth()
  const currency = (def.currencyField && rec.data.fields[def.currencyField] === 'USD' ? 'USD' : 'PHP') as 'PHP' | 'USD'
  const data = rec.data

  // Header: logo, title, organisation, brand rule
  const logo = await logoDataUrl()
  if (logo) doc.addImage(logo, 'PNG', MARGIN, 10, 27, 17.7)
  const tx = logo ? MARGIN + 32 : MARGIN
  doc.setFont('helvetica', 'bold').setFontSize(15).setTextColor(...NAVY)
  doc.text(def.pdfTitle, tx, 18)
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...SLATE)
  doc.text(ORG_NAME, tx, 23.5)
  if (rec.event_name) doc.text(`Event: ${rec.event_name}`, tx, 28)
  const ruleY = 32
  doc.setDrawColor(...NAVY).setLineWidth(0.5)
  doc.line(MARGIN, ruleY, W - MARGIN, ruleY)

  let y = ruleY + 6
  const valueW = (W - 2 * MARGIN - 80) / 2

  // Header fields, two label/value pairs per row
  for (const section of def.headerSections) {
    const pairs = section.fields.map((f) => [f.label, fieldText(f, data.fields[f.key], currency)])
    const body: string[][] = []
    for (let i = 0; i < pairs.length; i += 2) body.push([...pairs[i], ...(pairs[i + 1] ?? ['', ''])])
    y = ensureSpace(doc, y, 14)
    if (section.title) {
      doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...NAVY)
      doc.text(section.title.toUpperCase(), MARGIN, y + 3)
      y += 5
    }
    autoTable(doc, {
      startY: y,
      body,
      theme: 'plain',
      margin: { left: MARGIN, right: MARGIN },
      styles: { fontSize: 9, cellPadding: { top: 1.2, bottom: 1.2, left: 1.5, right: 2 }, textColor: INK, overflow: 'linebreak' },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 40 }, 1: { cellWidth: valueW },
        2: { fontStyle: 'bold', cellWidth: 40 }, 3: { cellWidth: valueW },
      },
    })
    y = lastY(doc) + 4
  }

  // Entry tables
  for (const t of def.tables) {
    const rows = data.tables[t.key] ?? []
    y = ensureSpace(doc, y, 22)
    doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...NAVY)
    doc.text(t.title.toUpperCase(), MARGIN, y + 3)
    const totals = tableTotals(t, data)
    const fmt = (type: string, v: number) => (type === 'money' ? formatMoneyPdf(v, currency) : formatNumber(v))
    const head = [[...(t.numbered ? ['No.'] : []), ...t.columns.map((c) => c.label)]]
    const body = rows.map((r, index) => [
      ...(t.numbered ? [String(index + 1).padStart(3, '0')] : []),
      ...t.columns.map((c) => {
        const v = cellValue(c, r, { rows, index, data })
        if (c.compute || c.type === 'money') return v === '' ? '' : fmt(c.type, num(v))
        if (c.type === 'date') return v ? fmtDate(String(v)) : ''
        if (c.type === 'url') return v ? String(v).replace(/^https?:\/\//, '').slice(0, 40) : ''
        return String(v ?? '')
      }),
    ])
    const foot = Object.keys(totals).length && rows.length
      ? [[...(t.numbered ? [''] : []), ...t.columns.map((c, i) => (c.key in totals ? fmt(c.type, totals[c.key]) : i === 0 ? 'TOTAL' : ''))]]
      : undefined
    const rightCols: Record<number, { halign: 'right'; minCellWidth: number }> = {}
    t.columns.forEach((c, i) => {
      if (c.type === 'money' || c.type === 'number' || c.compute) rightCols[i + (t.numbered ? 1 : 0)] = { halign: 'right', minCellWidth: c.type === 'number' ? 14 : 25 }
    })
    autoTable(doc, {
      startY: y + 5,
      head,
      body: body.length ? body : [[{ content: 'No entries', colSpan: head[0].length, styles: { halign: 'center', textColor: SLATE } }]],
      foot,
      theme: 'grid',
      margin: { left: MARGIN, right: MARGIN },
      styles: { fontSize: landscape ? 7.5 : 8.5, cellPadding: 1.8, lineColor: [219, 226, 236], lineWidth: 0.2, textColor: INK },
      headStyles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold' },
      footStyles: { fillColor: HAZE, textColor: INK, fontStyle: 'bold' },
      columnStyles: rightCols,
      showFoot: 'lastPage',
    })
    y = lastY(doc) + 6
  }

  // Computed summary
  const summary = def.summary?.(data) ?? []
  if (summary.length) {
    y = ensureSpace(doc, y, 8 + summary.length * 6)
    autoTable(doc, {
      startY: y,
      body: summary.map((l) => [l.label, l.money ? formatMoneyPdf(l.value, currency) : formatNumber(l.value)]),
      theme: 'plain',
      margin: { left: W / 2 - (landscape ? 20 : 0), right: MARGIN },
      styles: { fontSize: 9, cellPadding: 1.4, textColor: INK },
      columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
      didParseCell: (h) => {
        if (summary[h.row.index]?.strong) { h.cell.styles.fontStyle = 'bold'; h.cell.styles.fillColor = HAZE }
      },
    })
    y = lastY(doc) + 6
  }

  // Footer fields (e.g. justification)
  for (const f of def.footer ?? []) {
    const text = fieldText(f, data.fields[f.key], currency)
    y = ensureSpace(doc, y, 20)
    autoTable(doc, {
      startY: y,
      head: [[f.label]],
      body: [[text]],
      theme: 'grid',
      margin: { left: MARGIN, right: MARGIN },
      styles: { fontSize: 9, cellPadding: 2.5, lineColor: [219, 226, 236], lineWidth: 0.2, textColor: INK },
      headStyles: { fillColor: HAZE, textColor: INK, fontStyle: 'bold' },
    })
    y = lastY(doc) + 6
  }

  // Signature blocks: preparer + every printed approval step
  const live = rec.signoffs.filter((s) => !s.superseded)
  const submit = [...live].reverse().find((s) => s.action === 'submit')
  const blocks = [
    { label: 'Prepared by', name: submit?.user_name ?? rec.filled_by_name ?? '', position: submit?.user_position || 'Creator', sig: submit?.signature ?? null, date: submit?.created_at ?? null },
    ...def.chain.map((step, i) => ({ step, i })).filter(({ step }) => step.printed).map(({ step, i }) => {
      const s = [...live].reverse().find((x) => x.step === i + 1 && x.action === 'approve')
      return { label: 'Approved by', name: s?.user_name ?? '', position: step.signLabel, sig: s?.signature ?? null, date: s?.created_at ?? null }
    }),
  ]
  y = ensureSpace(doc, y + 4, 42)
  const bw = (W - 2 * MARGIN) / blocks.length
  blocks.forEach((b, i) => {
    const x = MARGIN + i * bw
    const lineY = y + 22
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...SLATE)
    doc.text(b.label, x, y + 2)
    if (b.sig) {
      try { doc.addImage(b.sig, 'PNG', x + 2, y + 5, Math.min(bw - 12, 42), 14, undefined, 'FAST') } catch { /* skip unreadable image */ }
    } else if (b.name && b.date) {
      doc.setFont('helvetica', 'italic').setFontSize(8).setTextColor(...SLATE)
      doc.text('Signed electronically in the Finance app', x + 2, y + 17)
    }
    doc.setDrawColor(...INK).setLineWidth(0.3)
    doc.line(x, lineY, x + bw - 10, lineY)
    doc.setFont('helvetica', 'bold').setFontSize(9.5).setTextColor(...INK)
    doc.text(b.name || ' ', x, lineY + 5)
    doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...SLATE)
    doc.text(b.position, x, lineY + 9.5)
    if (b.date) doc.text(`Signed ${fmtDateTime(b.date)}`, x, lineY + 13.5)
  })

  // Watermark + page footers
  const pages = doc.getNumberOfPages()
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p)
    const H = doc.internal.pageSize.getHeight()
    if (rec.status !== 'Approved') {
      doc.saveGraphicsState()
      doc.setGState(new GState({ opacity: 0.09 }))
      doc.setFont('helvetica', 'bold').setFontSize(landscape ? 110 : 96).setTextColor(...NAVY)
      doc.text('DRAFT', W / 2, H / 2 + 20, { align: 'center', angle: 32 })
      doc.restoreGraphicsState()
    }
    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...SLATE)
    doc.text(`${def.name}, form no. ${rec.id}. Status: ${rec.status}. Generated ${fmtDateTime(new Date().toISOString())}.`, MARGIN, H - 8)
    doc.text(`Page ${p} of ${pages}`, W - MARGIN, H - 8, { align: 'right' })
  }

  doc.save(pdfFileName(def, rec))
}
