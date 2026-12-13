// PDF, Feature 4 (summary): counts per form and member for each status, current balance, links, org chart.
// PDF, Layout: separate Bookkeeping and Forms sections.
import { expect, test } from '@playwright/test'
import { createForm, peso, signIn, submitAndSign, totalsLine, waitForSave } from './helpers'

// The September 2026 sheet from the FINANCE MASTERSHEET: 8,226 opening, four transactions, 22,861 closing.
const LEDGER = [
  { desc: 'Registration (TinyTapeOut Cohort 3)', dAcc: 'Asset', dSub: 'Cash', d: '48750', cAcc: 'Income', cSub: 'Registration', c: '48750', worth: 56976 },
  { desc: 'Expenses (TinyTapeOut Cohort 3)', dAcc: 'Expense', dSub: 'Event expense', d: '35923', cAcc: 'Asset', cSub: 'Cash', c: '35923', worth: 21053 },
  { desc: 'Donation (Women In Tech)', dAcc: 'Asset', dSub: 'Cash', d: '9108', cAcc: 'Income', cSub: 'Donations', c: '9108', worth: 30161 },
  { desc: 'Reimbursed participants', dAcc: 'Income', dSub: 'Sponsors', d: '7300', cAcc: 'Asset', cSub: 'Cash', c: '7300', worth: 22861 },
]

test('Head of Finance records September 2026 in Books; the balance follows', async ({ page }) => {
  await signIn(page, 'headFinance')
  const cell = (label: string, n: number) => page.getByLabel(`${label}, row ${n}`, { exact: true })

  await test.step('Forms → Bookkeeping forms → Monthly Financial Transaction Form', async () => {
    const nav = page.getByRole('navigation', { name: 'Main' })
    await nav.getByRole('link', { name: 'Forms' }).click()
    await expect(nav).toContainText('Bookkeeping forms')
    await expect(nav).toContainText('Pre-acts')
    await expect(nav).toContainText('Post-acts')
    await nav.getByRole('link', { name: 'Monthly Financial Transaction Form' }).click()
    await page.getByRole('button', { name: 'New Monthly Transactions' }).first().click()
    await page.waitForURL(/\/f\/\d+$/)
  })

  await test.step('Month and opening budget', async () => {
    await page.getByLabel(/^Month/).fill('2026-09')
    await page.getByLabel('Organizational funds').fill('8226')
  })

  for (const [i, l] of LEDGER.entries()) {
    const n = i + 1
    await test.step(`Transaction ${n}: ${l.desc}`, async () => {
      await page.getByRole('button', { name: 'Add transaction' }).click()
      await cell('Description', n).fill(l.desc)
      await cell('Debit account', n).selectOption(l.dAcc)
      await cell('Sub-debit account', n).fill(l.dSub)
      await cell('Debit', n).fill(l.d)
      await cell('Credit account', n).selectOption(l.cAcc)
      await cell('Sub-credit account', n).fill(l.cSub)
      await cell('Credit', n).fill(l.c)
      await expect(cell('Net worth', n)).toHaveText(peso(l.worth))
    })
  }

  await test.step('Closing net worth matches the sheet', async () => {
    await expect(totalsLine(page, 'Closing net worth')).toHaveText(peso(22861))
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('September 2026')
    await waitForSave(page)
  })

  await test.step('Summary shows it as the current balance', async () => {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Summary', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Current Balance' })).toBeVisible()
    await expect(page.getByText(peso(22861))).toBeVisible()
  })

  await test.step('Books lists the month on its own, apart from the pre- and post-act forms', async () => {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Books' }).click()
    await expect(page.getByRole('row', { name: /September 2026/ })).toContainText(peso(22861))
  })
})

test('Summary counts forms per member and status, and links to the filtered tracker', async ({ page }) => {
  const data = (name: string) => ({
    fields: { eventName: name, startDate: '2026-11-03' },
    tables: { ledger: [{ _id: 'l1', description: 'Registration fees', debitAccount: 'Asset', debit: '1000', creditAccount: 'Income', credit: '1000' }] },
  })
  await createForm('member2', 'eft', data('FAIDLP day 1'))
  const sent = await createForm('member2', 'eft', data('FAIDLP day 2'))
  await submitAndSign('member2', sent, [])

  await signIn(page, 'headFinance')
  const card = page.locator('section:not([aria-labelledby])', { has: page.getByRole('heading', { name: 'Event Financial Transaction Form' }) })

  await test.step('Tomas Villa has one Ongoing and one For Approval', async () => {
    const row = card.getByRole('row', { name: /Tomas Villa/ })
    await expect(row.getByRole('link', { name: '1 Ongoing for Tomas Villa' })).toBeVisible()
    await expect(row.getByRole('link', { name: '1 For Approval for Tomas Villa' })).toBeVisible()
    await expect(card).toContainText('Total forms: 2')
  })

  await test.step('Clicking a count opens the tracker filtered to that status', async () => {
    await card.getByRole('link', { name: '1 For Approval for Tomas Villa' }).click()
    await expect(page).toHaveURL(/trackers\?type=eft&status=For(%20|\+)Approval/)
    await expect(page.getByRole('row', { name: /FAIDLP day 2/ })).toBeVisible()
    await expect(page.getByRole('row', { name: /FAIDLP day 1/ })).toHaveCount(0)
  })
})

test('Summary links and the org chart', async ({ page }) => {
  await signIn(page, 'member')

  await test.step('Links describe what’s behind them; missing ones say so', async () => {
    await expect(page.getByText('Finance shared drive with all financial records')).toBeVisible()
    await expect(page.getByText('Not added yet').first()).toBeVisible()
    await expect(page.getByRole('link', { name: /Blank templates for every finance form/ }))
      .toHaveAttribute('href', /drive\.google\.com\/drive\/folders\//)
  })

  await test.step('The org chart is built from the accounts', async () => {
    await page.getByRole('button', { name: 'Org chart' }).click()
    const chart = page.getByRole('dialog', { name: 'Organizational Structure' })
    await expect(chart).toContainText('Paolo Reyes')
    await expect(chart.locator('section', { hasText: 'Finance' })).toContainText('Carla Mendoza')
    await expect(chart.locator('section', { hasText: 'Events' })).toContainText('Bea Lim')
    await page.keyboard.press('Escape')
    await expect(chart).toHaveCount(0)
  })
})
