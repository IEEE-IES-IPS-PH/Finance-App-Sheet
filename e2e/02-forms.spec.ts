// PDF, Feature 1: event details on top, multi-entry, display entries, edit/delete with history.
// PDF, LoVE classifications: the 10 expense types.
import { expect, test } from '@playwright/test'
import { peso, signIn, totalsLine, waitForSave } from './helpers'
import { EVENTS, PDF_EXPENSE_TYPES } from './people'

const cell = (page: import('@playwright/test').Page, label: string, n: number) => page.getByLabel(`${label}, row ${n}`, { exact: true })

test('Finance member fills a multi-entry LoVE: details, entries, edits, deletes, history', async ({ page }) => {
  await signIn(page, 'member')

  await test.step('Forms → Pre-acts → List of Viable Expenses → New LoVE', async () => {
    const nav = page.getByRole('navigation', { name: 'Main' })
    await nav.getByRole('link', { name: 'Forms' }).click()
    await nav.getByRole('link', { name: 'List of Viable Expenses' }).click()
    await page.getByRole('button', { name: 'New LoVE' }).first().click()
    await page.waitForURL(/\/f\/\d+$/)
  })

  await test.step('Top portion: event, filled up by, submission date', async () => {
    await page.getByLabel('Event', { exact: true }).selectOption({ label: EVENTS.week.name })
    await expect(page.getByLabel('Filled up by').locator('option:checked')).toHaveText('Lia Navarro')
    await expect(page.getByText('Form submission date').locator('..')).toContainText('—')
    await page.getByLabel(/^Title of activity/).fill('IEEE Week 2026')
    await page.getByLabel(/^Date of activity/).fill('2026-10-24')
    await expect(page.getByLabel('Type of currency')).toHaveValue('PHP')
  })

  await test.step('Expense type lists exactly the 10 classifications from the PDF', async () => {
    await page.getByRole('button', { name: 'Add expense' }).click()
    await expect(cell(page, 'Expense type', 1).locator('option')).toHaveText(['Select…', ...PDF_EXPENSE_TYPES])
  })

  await test.step('Add three entries; amounts and total are computed', async () => {
    const rows = [
      ['Venue rental', 'Venue/Facilities', 'DLSU', '1', '5000'],
      ['Snacks', 'External Catering', 'Kitchen City', '40', '85.50'],
      ['Tarpaulin', 'Participant materials', 'PrintHub', '2', '750'],
    ]
    for (const [i, [what, type, where, qty, price]] of rows.entries()) {
      const n = i + 1
      if (n > 1) await page.getByRole('button', { name: 'Add expense' }).click()
      await cell(page, 'Particulars', n).fill(what)
      await cell(page, 'Expense type', n).selectOption(type)
      await cell(page, 'Establishment', n).fill(where)
      await cell(page, 'Quantity', n).fill(qty)
      await cell(page, 'Unit price', n).fill(price)
    }
    await expect(cell(page, 'Amount', 2)).toHaveText(peso(3420))
    await expect(totalsLine(page, 'Total viable expenses')).toHaveText(peso(9920))
  })

  await test.step('Edit an entry: 3 tarpaulins instead of 2', async () => {
    await cell(page, 'Quantity', 3).fill('3')
    await expect(totalsLine(page, 'Total viable expenses')).toHaveText(peso(10670))
  })

  await test.step('Delete an entry, undo it, then delete it for real', async () => {
    await page.getByRole('button', { name: 'Delete row 2' }).click()
    await expect(cell(page, 'Particulars', 2)).toHaveValue('Tarpaulin')
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(cell(page, 'Particulars', 2)).toHaveValue('Snacks')
    await page.getByRole('button', { name: 'Delete row 2' }).click()
    await expect(totalsLine(page, 'Total viable expenses')).toHaveText(peso(7250))
  })

  await test.step('Add a footnote', async () => {
    await page.getByRole('button', { name: 'Add footnote' }).click()
    await cell(page, 'Participant fee / note', 1).fill('Participant fee is ₱350 per head')
  })

  await test.step('Everything saves automatically and is still there after a reload', async () => {
    await waitForSave(page)
    await page.reload()
    await expect(cell(page, 'Particulars', 2)).toHaveValue('Tarpaulin')
    await expect(totalsLine(page, 'Total viable expenses')).toHaveText(peso(7250))
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('IEEE Week 2026')
  })

  await test.step('History shows who created and edited the form', async () => {
    await page.getByRole('button', { name: 'History' }).click()
    const history = page.getByRole('dialog', { name: 'Version history' })
    await expect(history).toContainText('Lia Navarro created')
    await expect(history).toContainText('Lia Navarro edited')
    await expect(history).toContainText('Summary of expenses')
    await page.keyboard.press('Escape')
  })
})
