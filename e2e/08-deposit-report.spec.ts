// PDF, Deposit Report Form: event details, contacts, rate entries with totals; signed by the Head of Events.
import { expect, test, type Page } from '@playwright/test'
import { peso, signIn, totalsLine, waitForSave } from './helpers'
import { EVENTS, type Who } from './people'

async function signAs(page: Page, who: Who, url: string, label: string) {
  await signIn(page, who)
  await page.goto(url)
  await page.getByRole('button', { name: `Sign off as ${label}` }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Sign off' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

test('Deposit Report: rates and totals, then the Head of Events signs', async ({ page }) => {
  const cell = (label: string, n: number) => page.getByLabel(`${label}, row ${n}`, { exact: true })
  await signIn(page, 'member')

  await test.step('Start a Deposit Report for IEEE Week', async () => {
    await page.goto('/forms/drf')
    await page.getByRole('button', { name: 'New Deposit Report' }).first().click()
    await page.waitForURL(/\/f\/\d+$/)
    await page.getByLabel('Event', { exact: true }).selectOption({ label: EVENTS.week.name })
  })

  await test.step('Event details and contacts', async () => {
    await page.getByLabel(/^Title of activity/).fill('IEEE Week 2026')
    await page.getByLabel(/^Date/).first().fill('2026-10-24')
    await page.getByLabel('Time').fill('9:00 AM – 5:00 PM')
    await page.getByLabel('Venue').fill('DLSU Manila')
    await page.getByLabel('Payment scheme').fill('GCash')
    await page.getByLabel('Contact number(s) 1', { exact: true }).fill('0917 123 4567')
    await page.getByRole('button', { name: 'Add another' }).first().click()
    await page.getByLabel('Contact number(s) 2', { exact: true }).fill('0918 765 4321')
  })

  await test.step('Rate entries: fee received and totals are computed', async () => {
    const rates = [['Member rate', '350', '24'], ['Non-member rate', '500', '8'], ['Student rate', '250', '12']]
    for (const [i, [type, fee, count]] of rates.entries()) {
      await page.getByRole('button', { name: 'Add rate' }).click()
      await cell('Type of rate', i + 1).fill(type)
      await cell('Fee per participant', i + 1).fill(fee)
      await cell('Number of participants', i + 1).fill(count)
    }
    await expect(cell('Fee received', 1)).toHaveText(peso(8400))
    await expect(totalsLine(page, 'Total number of participants')).toHaveText('44')
    await expect(totalsLine(page, 'Total fee received')).toHaveText(peso(15400))
    await waitForSave(page)
  })

  const url = page.url()
  await test.step('Submit; the track shows Head of Events, not Head of Finance', async () => {
    await page.getByRole('button', { name: 'Submit for co-head check' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Submit' }).click()
    await expect(page.getByRole('list', { name: 'Approval progress' })).toContainText('Head of Events')
    await expect(page.getByRole('list', { name: 'Approval progress' })).not.toContainText('Head of Finance')
  })

  await test.step('Co-Head checks it', () => signAs(page, 'cohead', url, 'Finance Co-Head'))

  await test.step('Head of Events finds it in their queue and signs', async () => {
    await signIn(page, 'headEvents')
    await page.getByRole('link', { name: /IEEE Week 2026/ }).first().click()
    await page.getByRole('button', { name: 'Sign off as Head of Events' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Sign off' }).click()
    await expect(page.getByText('Waiting on: President')).toBeVisible()
  })

  await test.step('President signs; approved', async () => {
    await signAs(page, 'president', url, 'President')
    await expect(page.getByText('Approved', { exact: true }).first()).toBeVisible()
    await expect(page.getByRole('list', { name: 'Approval progress' })).toContainText('Bea Lim')
  })
})
