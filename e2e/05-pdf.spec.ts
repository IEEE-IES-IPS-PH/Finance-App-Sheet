// PDF, Feature 3: "Generate a PDF version from templates after details have been approved",
// for multi-entry forms and single-entry forms.
import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { createForm, signIn, submitAndSign } from './helpers'

async function downloadPdf(page: Page, button: string) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: button }).click()])
  const file = await download.path()
  return { name: download.suggestedFilename(), text: (await readFile(file!)).toString('latin1') }
}

test('Approved multi-entry form: PDF with items, total and signatures', async ({ page }) => {
  const id = await createForm('member', 'epf', {
    fields: { creationDate: '2026-12-08', justification: 'Replacement cords and a projector adapter for workshops.' },
    tables: { items: [
      { _id: 'x', particulars: 'Extension cord 5m', establishment: 'Ace Hardware', qty: '3', unitPrice: '450' },
      { _id: 'y', particulars: 'HDMI to USB-C adapter', establishment: 'Octagon', qty: '2', unitPrice: '899.75' },
    ] },
  })
  await submitAndSign('member', id, ['cohead', 'headFinance', 'president'])

  await signIn(page, 'member')
  await page.goto(`/f/${id}`)
  const pdf = await test.step('Click "Generate PDF"', () => downloadPdf(page, 'Generate PDF'))

  await test.step('The PDF follows the template and carries the signers', async () => {
    expect(pdf.name).toMatch(/^Equipment Procurement .*\.pdf$/)
    expect(pdf.text).toContain('IEEE IES-IPS EQUIPMENT PROCUREMENT FORM')
    expect(pdf.text).toContain('Extension cord 5m')
    expect(pdf.text).toContain('PHP 3,149.50')
    expect(pdf.text).toContain('Carla Mendoza')
    expect(pdf.text).toContain('Paolo Reyes')
    expect(pdf.text).not.toContain('DRAFT')
  })
})

test('Single-entry Bank Transfer, approved by hand, then printed', async ({ page }) => {
  await signIn(page, 'member')

  await test.step('Start a Bank Transfer: one entry, no rows to add', async () => {
    await page.goto('/forms/bt')
    await page.getByRole('button', { name: 'New Bank Transfer' }).first().click()
    await page.waitForURL(/\/f\/\d+$/)
    await expect(page.getByRole('button', { name: /^Add / })).toHaveCount(0)
  })

  await test.step('Fill the transfer', async () => {
    await page.getByLabel(/^Date/).fill('2026-12-10')
    await page.getByLabel(/^Amount/).fill('2500')
    const payor = page.getByRole('heading', { name: 'Payor' }).locator('..')
    const payee = page.getByRole('heading', { name: 'Payee' }).locator('..')
    await payor.getByLabel(/^Account name/).fill('IEEE IES-IPS PH')
    await payor.getByLabel(/^Account number/).fill('001234567890')
    await payee.getByLabel(/^Account name/).fill('Kitchen City Catering')
    await payee.getByLabel(/^Account number/).fill('987654321')
    await page.getByRole('button', { name: 'Submit for co-head check' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Submit' }).click()
    await expect(page.getByText('Waiting on: Co-Head check')).toBeVisible()
  })

  const url = page.url()
  await test.step('Head of Finance records an approval done over email', async () => {
    await signIn(page, 'headFinance')
    await page.goto(url)
    await page.getByRole('button', { name: 'Set status by hand' }).click()
    const dialog = page.getByRole('dialog', { name: 'Set status by hand' })
    await dialog.getByLabel('Status').selectOption('Approved')
    await dialog.getByLabel('Reason').fill('Signed by the President over email on Dec 10')
    await dialog.getByRole('button', { name: 'Set status' }).click()
    await expect(page.getByText('Approved', { exact: true }).first()).toBeVisible()
  })

  const pdf = await test.step('Generate the PDF', () => downloadPdf(page, 'Generate PDF'))
  await test.step('The PDF has the transfer details', async () => {
    expect(pdf.text).toContain('BANK TRANSFER')
    expect(pdf.text).toContain('Kitchen City Catering')
    expect(pdf.text).toContain('PHP 2,500.00')
  })
})

test('Before approval, the PDF is a watermarked draft', async ({ page }) => {
  const id = await createForm('member', 'love', {
    fields: { activityTitle: 'Draft LoVE', activityDate: '2027-01-10', currency: 'PHP' },
    tables: { items: [{ _id: 'd', particulars: 'Venue', expenseType: 'Venue/Facilities', qty: '1', unitPrice: '4000' }] },
  })
  await signIn(page, 'member')
  await page.goto(`/f/${id}`)
  const pdf = await downloadPdf(page, 'Preview draft PDF')
  expect(pdf.name).toContain('DRAFT')
  expect(pdf.text).toContain('DRAFT')
  expect(pdf.text).toContain('IEEE IES-IPS LIST OF VIABLE EXPENSES')
})
