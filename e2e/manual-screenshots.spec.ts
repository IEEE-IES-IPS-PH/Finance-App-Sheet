// Captures the pictures used in the README user manual (docs/manual/*.png).
// Run with: npm run docs:screenshots
import { expect, test, type Locator, type Page } from '@playwright/test'
import { apiAs, createForm, eventId, signIn, submitAndSign } from './helpers'
import { signaturePng } from './signature-png'

const DIR = 'docs/manual'
test.use({ viewport: { width: 1280, height: 800 } })

const shot = (target: Page | Locator, name: string) =>
  'goto' in target ? target.screenshot({ path: `${DIR}/${name}.png` }) : target.screenshot({ path: `${DIR}/${name}.png` })

const items = [
  { _id: 'a', particulars: 'Venue rental', expenseType: 'Venue/Facilities', establishment: 'DLSU', qty: '1', unitPrice: '5000' },
  { _id: 'b', particulars: 'Snacks', expenseType: 'External Catering', establishment: 'Kitchen City', qty: '40', unitPrice: '85.50' },
  { _id: 'c', particulars: 'Tarpaulin 3x6 ft', expenseType: 'Participant materials', establishment: 'PrintHub', qty: '2', unitPrice: '750' },
]

test('capture manual screenshots', async ({ page }) => {
  test.setTimeout(240_000)
  const week = await eventId('week')
  const cohort = await eventId('cohort')

  // --- Data -------------------------------------------------------------------
  const co = await apiAs('cohead')
  await co.put('/me/signature', { signature: signaturePng(2) })
  await co.dispose()
  await createForm('headFinance', 'mft', {
    fields: { month: '2026-09', orgFunds: '8226' },
    tables: { ledger: [
      { _id: '1', description: 'Registration (TinyTapeOut Cohort 3)', debitAccount: 'Asset', debitSub: 'Cash', debit: '48750', creditAccount: 'Income', creditSub: 'Registration', credit: '48750' },
      { _id: '2', description: 'Expenses (TinyTapeOut Cohort 3)', debitAccount: 'Expense', debitSub: 'Event expense', debit: '35923', creditAccount: 'Asset', creditSub: 'Cash', credit: '35923' },
      { _id: '3', description: 'Donation (Women In Tech)', debitAccount: 'Asset', debitSub: 'Cash', debit: '9108', creditAccount: 'Income', creditSub: 'Donations', credit: '9108' },
      { _id: '4', description: 'Reimbursed participants', debitAccount: 'Income', debitSub: 'Sponsors', debit: '7300', creditAccount: 'Asset', creditSub: 'Cash', credit: '7300' },
    ] },
  })
  const draft = await createForm('member', 'love', { fields: { activityTitle: 'IEEE Week 2026', activityDate: '2026-10-24', currency: 'PHP' }, tables: { items } }, { event_id: week })
  const waiting = await createForm('member', 'love', { fields: { activityTitle: 'TinyTapeout Cohort 4', activityDate: '2027-01-10', currency: 'PHP' }, tables: { items: items.slice(0, 2) } }, { event_id: cohort })
  await submitAndSign('member', waiting, [])
  const done = await createForm('member2', 'love', { fields: { activityTitle: 'FAIDLP', activityDate: '2026-11-03', currency: 'PHP' }, tables: { items: items.slice(1) } })
  await submitAndSign('member2', done, ['cohead', 'headFinance', 'president'])
  const m2 = await apiAs('member2')
  const rec = await m2.get<{ version: number }>(`/forms/${done}`)
  await m2.put(`/forms/${done}`, { version: rec.version, drive_url: 'https://drive.google.com/drive/folders/example' })
  await m2.dispose()
  const ev = await apiAs('headEvents')
  await ev.post('/submissions', { kind: 'events-quotations', title: 'IEEE Week quotations', event_id: week, data: { items: [
    { particulars: 'Tarpaulin 3x6 ft', establishment: 'PrintHub', qty: '2', unitPrice: '750' },
    { particulars: 'Speaker token', establishment: 'Gift shop', qty: '2', unitPrice: '1500' },
  ] } })
  await ev.dispose()

  // --- Pictures ---------------------------------------------------------------
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  await shot(page, '01-sign-in')

  await signIn(page, 'member')
  await expect(page.getByText('Current Balance')).toBeVisible()
  await shot(page, '02-summary')

  await page.goto('/profile')
  await page.getByLabel('Upload signature (SVG or PNG)').setInputFiles('e2e/fixtures/signature.svg')
  await expect(page.getByAltText('Preview of the uploaded signature')).toBeVisible()
  await shot(page.locator('section', { has: page.getByRole('heading', { name: 'Signature', exact: true }) }), '12-signature')

  await page.goto(`/f/${draft}`)
  await expect(page.getByRole('heading', { name: 'Form details' })).toBeVisible()
  await shot(page, '03-form-top')

  const entries = page.locator('section', { has: page.getByRole('heading', { name: 'Summary of expenses', exact: true }) })
  await entries.scrollIntoViewIfNeeded()
  await shot(entries, '04-entries')

  await page.getByRole('button', { name: 'Submit for co-head check' }).click()
  await shot(page.getByRole('dialog'), '05-submit')
  await page.keyboard.press('Escape')

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Trackers' }).click()
  await page.getByRole('tab', { name: 'LoVE' }).click()
  await expect(page.getByRole('row', { name: /FAIDLP/ })).toBeVisible()
  await shot(page, '07-tracker')

  await page.goto(`/f/${done}`)
  const approval = page.locator('section', { has: page.getByRole('heading', { name: 'Approval', exact: true }) })
  await expect(approval.getByRole('button', { name: 'Generate PDF' })).toBeVisible()
  await shot(approval, '08-approved')

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: /^Committee inputs/ }).click()
  await page.getByRole('button', { name: /IEEE Week quotations/ }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await shot(page, '09-inputs')

  await signIn(page, 'cohead')
  await page.goto(`/f/${waiting}`)
  const approvalCo = page.locator('section', { has: page.getByRole('heading', { name: 'Approval', exact: true }) })
  await expect(approvalCo.getByRole('button', { name: 'Sign off as Finance Co-Head' })).toBeVisible()
  await shot(approvalCo, '06-sign-off')

  await signIn(page, 'headFinance')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Accounts' }).click()
  await page.getByRole('button', { name: 'Add person' }).click()
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Rina Cruz')
  await page.getByRole('dialog').getByLabel('Email', { exact: true }).fill('rina@example.com')
  await page.getByRole('dialog').getByLabel('Position (printed under signatures)').fill('Finance Member')
  await shot(page, '10-accounts')
  await page.keyboard.press('Escape')

  await page.goto(`/f/${waiting}`)
  await page.getByRole('button', { name: 'Set status by hand' }).click()
  await page.getByRole('dialog').getByLabel('Status').selectOption('Approved')
  await page.getByRole('dialog').getByLabel('Reason').fill('Signed by the President over email on Dec 3')
  await shot(page.getByRole('dialog'), '11-status-by-hand')
})
