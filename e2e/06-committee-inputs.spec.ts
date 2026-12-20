// PDF, "Other committee involvements": Events (participant lists, quotations), Logistics (equipment,
// travel receipts), HR (volunteers, GCash), Partnership (LoVE inputs) hand data to Finance.
import { expect, test, type Page } from '@playwright/test'
import { peso, signIn, totalsLine } from './helpers'
import { EVENTS } from './people'

const nav = (page: Page) => page.getByRole('navigation', { name: 'Main' })

async function sendToFinance(page: Page, card: string, fill: (dialog: ReturnType<Page['getByRole']>) => Promise<void>) {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Send to Finance' }).click()
  await page.locator('section', { has: page.getByRole('heading', { name: card }) }).getByRole('button', { name: 'Send' }).click()
  const dialog = page.getByRole('dialog')
  await fill(dialog)
  await dialog.getByRole('button', { name: 'Send to Finance' }).click()
  await expect(dialog).toHaveCount(0)
}

test('Events and Logistics send inputs; Finance turns them into forms', async ({ page }) => {
  await test.step('Head of Events sends quotations for the IEEE Week LoVE', async () => {
    await signIn(page, 'headEvents')
    await sendToFinance(page, 'Quotations for the LoVE', async (d) => {
      await d.getByLabel('Title', { exact: true }).fill('IEEE Week quotations')
      await d.getByLabel('Event', { exact: true }).selectOption({ label: EVENTS.week.name })
      await d.getByLabel('Particulars, row 1').fill('Tarpaulin 3x6 ft')
      await d.getByLabel('Establishment, row 1').fill('PrintHub')
      await d.getByLabel('Quantity, row 1').fill('2')
      await d.getByLabel('Unit price, row 1').fill('750')
      await d.getByRole('button', { name: 'Add item' }).click()
      await d.getByLabel('Particulars, row 2').fill('Speaker token')
      await d.getByLabel('Quantity, row 2').fill('1')
      await d.getByLabel('Unit price, row 2').fill('1500')
      await expect(d).toContainText(`Total: ${peso(3000)}`)
    })
    await expect(page.getByRole('button', { name: /IEEE Week quotations/ })).toContainText('Submitted')
  })

  await test.step('Logistics sends an equipment procurement request', async () => {
    await signIn(page, 'logistics')
    await sendToFinance(page, 'Equipment procurement request', async (d) => {
      await d.getByLabel('Title', { exact: true }).fill('Workshop toolkit')
      await d.getByLabel('Justification').fill('Our soldering irons broke during the Arduino workshop.')
      await d.getByLabel('Particulars, row 1').fill('Soldering iron')
      await d.getByLabel('Establishment, row 1').fill('Deeco')
      await d.getByLabel('Quantity, row 1').fill('4')
      await d.getByLabel('Unit price, row 1').fill('650')
    })
  })

  await test.step('Finance sees both waiting in Committee inputs', async () => {
    await signIn(page, 'member')
    await nav(page).getByRole('link', { name: /^Committee inputs/ }).click()
    await expect(page.getByRole('button', { name: /IEEE Week quotations/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /Workshop toolkit/ })).toBeVisible()
  })

  await test.step('Finance starts a LoVE from the Events quotations', async () => {
    await page.getByRole('button', { name: /IEEE Week quotations/ }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Start LoVE from these items' }).click()
    await page.waitForURL(/\/f\/\d+$/)
    await expect(page.getByLabel('Particulars, row 1', { exact: true })).toHaveValue('Tarpaulin 3x6 ft')
    await expect(page.getByLabel('Particulars, row 2', { exact: true })).toHaveValue('Speaker token')
    await expect(totalsLine(page, 'Total viable expenses')).toHaveText(peso(3000))
    await page.getByLabel('Expense type, row 1', { exact: true }).selectOption('Participant materials')
    await page.getByLabel('Expense type, row 2', { exact: true }).selectOption('Honorarium/Token')
  })

  await test.step('Finance marks the Logistics request received, then starts an Equipment Procurement Form', async () => {
    await nav(page).getByRole('link', { name: /^Committee inputs/ }).click()
    await page.getByRole('button', { name: /Workshop toolkit/ }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Remarks for the committee').fill('Received, thanks. Preparing the EPF.')
    await dialog.getByRole('button', { name: 'Mark received' }).click()
    await expect(dialog).toContainText('Received')
    await dialog.getByRole('button', { name: 'Start Equipment Procurement from these items' }).click()
    await page.waitForURL(/\/f\/\d+$/)
    await expect(page.getByLabel('Particulars (equipment name), row 1', { exact: true })).toHaveValue('Soldering iron')
    await expect(page.getByLabel(/^Justification/)).toHaveValue('Our soldering irons broke during the Arduino workshop.')
    await expect(totalsLine(page, 'Total expense')).toHaveText(peso(2600))
  })

  await test.step('Events sees that Finance used their quotations', async () => {
    await signIn(page, 'headEvents')
    await nav(page).getByRole('link', { name: 'Send to Finance' }).click()
    await page.getByRole('button', { name: 'All', exact: false }).first().click()
    await expect(page.getByRole('button', { name: /IEEE Week quotations/ })).toContainText('Used')
  })
})
