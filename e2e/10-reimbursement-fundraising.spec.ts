// PDF: Reimbursement Form (links the signed LoVE) and Fund Raising Form (cash and deal sponsors, sales,
// donations, expenses, and the computed profit).
import { expect, test, type Page } from '@playwright/test'
import { createForm, peso, signIn, totalsLine } from './helpers'

const panel = (page: Page, title: string) => page.locator('section', { has: page.getByRole('heading', { name: title, exact: true }) })

test('Reimbursement links the event’s LoVE and totals the items bought', async ({ page }) => {
  await createForm('member', 'love', {
    fields: { activityTitle: 'Cohort 4 snacks', activityDate: '2027-01-10', currency: 'PHP' },
    tables: { items: [{ _id: 's', particulars: 'Snacks', expenseType: 'External Catering', qty: '30', unitPrice: '60' }] },
  })
  const cell = (label: string, n: number) => page.getByLabel(`${label}, row ${n}`, { exact: true })
  await signIn(page, 'member')

  await test.step('Start a Reimbursement', async () => {
    await page.goto('/forms/vr')
    await page.getByRole('button', { name: 'New Reimbursement' }).first().click()
    await page.waitForURL(/\/f\/\d+$/)
  })

  await test.step('Event details, the volunteer, and the LoVE it belongs to', async () => {
    await page.getByLabel(/^Title of activity/).fill('TinyTapeout Cohort 4')
    await page.getByLabel(/^Date/).fill('2027-01-10')
    await page.getByLabel(/^Volunteer’s name/).fill('Ana Cruz')
    await page.getByLabel('ID number').fill('12012345')
    await page.getByLabel('LoVE form in this app').selectOption({ label: 'Cohort 4 snacks (Ongoing)' })
    await expect(page.getByRole('link', { name: 'Open', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Reimbursement for Ana Cruz')
  })

  await test.step('Items bought and the total', async () => {
    const items = [['Bottled water', 'Puregold', '24', '15'], ['Paper plates', 'Puregold', '2', '120']]
    for (const [i, [what, where, qty, price]] of items.entries()) {
      await page.getByRole('button', { name: 'Add item' }).click()
      await cell('Particulars', i + 1).fill(what)
      await cell('Establishment', i + 1).fill(where)
      await cell('Quantity', i + 1).fill(qty)
      await cell('Unit price', i + 1).fill(price)
    }
    await expect(totalsLine(page, 'Total expense')).toHaveText(peso(600))
  })
})

test('Fund Raising works out income and profit from sponsors, sales, donations and expenses', async ({ page }) => {
  await signIn(page, 'member')

  await test.step('Start a Fund Raising form', async () => {
    await page.goto('/forms/frf')
    await page.getByRole('button', { name: 'New Fund Raising' }).first().click()
    await page.waitForURL(/\/f\/\d+$/)
    await page.getByLabel(/^Title of fundraising event/).fill('Christmas bazaar')
    await page.getByLabel(/^Fundraising event date/).fill('2026-12-18')
  })

  await test.step('I-A. Cash sponsor', async () => {
    const p = panel(page, 'I-A. Sponsorships in the form of cash')
    await p.getByRole('button', { name: 'Add sponsor' }).click()
    await p.getByLabel('Company / person name, row 1', { exact: true }).fill('Acme Electronics')
    await p.getByLabel('Amount of cash given, row 1', { exact: true }).fill('5000')
  })

  await test.step('I-B. Deal sponsor', async () => {
    const p = panel(page, 'I-B. Sponsorships in the form of deals')
    await p.getByRole('button', { name: 'Add deal' }).click()
    await p.getByLabel('Company / person name, row 1', { exact: true }).fill('PrintHub')
    await p.getByLabel('Deal received, row 1', { exact: true }).fill('Free tarpaulin printing')
    await p.getByLabel('Amount of deals given, row 1', { exact: true }).fill('1500')
  })

  await test.step('II. Sales: total amount sold is computed', async () => {
    const p = panel(page, 'II. Sales')
    await p.getByRole('button', { name: 'Add item' }).click()
    await p.getByLabel('Item, row 1', { exact: true }).fill('IEEE tote bag')
    await p.getByLabel('Price per item, row 1', { exact: true }).fill('120')
    await p.getByLabel('Total quantity sold, row 1', { exact: true }).fill('25')
    await expect(p.getByLabel('Total amount sold, row 1', { exact: true })).toHaveText(peso(3000))
  })

  await test.step('III. Donation and IV. Expense', async () => {
    const d = panel(page, 'III. Donations')
    await d.getByRole('button', { name: 'Add donation' }).click()
    await d.getByLabel('Donor, row 1', { exact: true }).fill('Alumni batch 2015')
    await d.getByLabel('Amount of donation received, row 1', { exact: true }).fill('1000')
    const e = panel(page, 'IV. Expenses')
    await e.getByRole('button', { name: 'Add expense' }).click()
    await e.getByLabel('Item, row 1', { exact: true }).fill('Tote bags (blank)')
    await e.getByLabel('Quantity, row 1', { exact: true }).fill('25')
    await e.getByLabel('Amount, row 1', { exact: true }).fill('2500')
    await e.getByLabel('Official receipt no., row 1', { exact: true }).fill('OR-10233')
  })

  await test.step('V. Profit is computed from everything above', async () => {
    await expect(totalsLine(page, 'V. Total income from cash')).toHaveText(peso(9000))
    await expect(totalsLine(page, 'Total expenses')).toHaveText(peso(2500))
    await expect(totalsLine(page, 'Total profit from cash')).toHaveText(peso(6500))
    await expect(totalsLine(page, 'Total income from deals')).toHaveText(peso(1500))
    await expect(totalsLine(page, 'Total profit from deals')).toHaveText(`−${peso(1000)}`)
  })
})
