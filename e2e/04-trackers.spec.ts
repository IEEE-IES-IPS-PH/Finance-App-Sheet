// PDF, Feature 2: each form has a tracker; top portion shows the form and who is in charge of approving;
// tracker shows submission and approval dates, status and the Drive link to the PDF and supporting documents.
import { expect, test } from '@playwright/test'
import { createForm, signIn, submitAndSign, waitForSave } from './helpers'

const APPROVED = 'Equipment procurement, Dec 1, 2026'
const ONGOING = 'Equipment procurement, Dec 5, 2026'

test('Equipment Procurement tracker: who signs, status filters, dates and the Drive folder', async ({ page }) => {
  const items = [{ _id: 'c', particulars: 'Extension cord 5m', establishment: 'Ace Hardware', qty: '3', unitPrice: '450' }]
  const approvedId = await createForm('member', 'epf', { fields: { creationDate: '2026-12-01', justification: 'Workshop power' }, tables: { items } })
  await submitAndSign('member', approvedId, ['cohead', 'headFinance', 'president'])
  await createForm('member', 'epf', { fields: { creationDate: '2026-12-05', justification: 'Spare cables' }, tables: { items } })

  await signIn(page, 'member')

  await test.step('Open the Equipment Procurement tracker', async () => {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Trackers' }).click()
    await page.getByRole('tab', { name: 'Equipment Procurement' }).click()
    await expect(page.getByRole('heading', { name: 'Equipment Procurement Form' })).toBeVisible()
  })

  await test.step('The top shows who is in charge of each approval step', async () => {
    const steps = page.locator('dl').first()
    await expect(steps).toContainText('1. Co-Head check')
    await expect(steps).toContainText('Marco Santos')
    await expect(steps).toContainText('Carla Mendoza')
    await expect(steps).toContainText('Paolo Reyes')
  })

  await test.step('Filter by status: Approved', async () => {
    await page.getByRole('button', { name: /^Approved \d/ }).click()
    const row = page.getByRole('row', { name: new RegExp(APPROVED) })
    await expect(row).toBeVisible()
    await expect(page.getByRole('row', { name: new RegExp(ONGOING) })).toHaveCount(0)
    await expect(row.getByRole('cell').nth(5)).not.toHaveText('—') // submitted date
    await expect(row.getByRole('cell').nth(6)).not.toHaveText('—') // approved date
    await expect(row).toContainText('Not added') // no Drive folder yet
  })

  await test.step('After approval, add the Drive folder with the PDF and supporting documents', async () => {
    await page.getByRole('link', { name: APPROVED }).click()
    await page.getByLabel('Drive folder (PDF + supporting documents)').fill('https://drive.google.com/drive/folders/e2e-epf-folder')
    await waitForSave(page)
  })

  await test.step('The tracker now links to the folder', async () => {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Trackers' }).click()
    await page.getByRole('tab', { name: 'Equipment Procurement' }).click()
    const row = page.getByRole('row', { name: new RegExp(APPROVED) })
    await expect(row.getByRole('link', { name: /Folder/ })).toHaveAttribute('href', 'https://drive.google.com/drive/folders/e2e-epf-folder')
  })

  await test.step('Search narrows the list', async () => {
    await page.getByLabel('Search this tracker').fill('Dec 5')
    await expect(page.getByRole('row', { name: new RegExp(ONGOING) })).toBeVisible()
    await expect(page.getByRole('row', { name: new RegExp(APPROVED) })).toHaveCount(0)
  })
})
