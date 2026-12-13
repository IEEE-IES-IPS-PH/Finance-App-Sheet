// PDF, General: "Only allow specific committees to interact with their tracker
// (e.g. financial committee only allowed to interact with financial related tracker)."
import { expect, test } from '@playwright/test'
import { createForm, signIn } from './helpers'

test.describe('Sign-in and committee access', () => {
  test('Head of Finance adds a person, who then chooses their own password', async ({ page }) => {
    await signIn(page, 'headFinance')

    await test.step('Open Accounts and start adding a person', async () => {
      await page.getByRole('link', { name: 'Accounts' }).click()
      await page.getByRole('button', { name: 'Add person' }).click()
    })
    const dialog = page.getByRole('dialog')

    await test.step('Committees offer Member, Co-Head and Head; only Executive offers President', async () => {
      await dialog.getByLabel('Committee').selectOption('Finance')
      await expect(dialog.getByLabel('Role').locator('option')).toHaveText(['Member', 'Co-Head', 'Head'])
      await dialog.getByLabel('Committee').selectOption('Executive')
      await expect(dialog.getByLabel('Role').locator('option')).toHaveText(['President', 'Member'])
    })

    let temp = ''
    await test.step('Add a Partnership member and note the temporary password', async () => {
      await dialog.getByLabel('Name', { exact: true }).fill('Gio Bautista')
      await dialog.getByLabel('Email', { exact: true }).fill('gio@partnership.test')
      await dialog.getByLabel('Committee').selectOption('Partnership')
      await dialog.getByLabel('Position (printed under signatures)').fill('Partnership Member')
      await dialog.getByRole('button', { name: 'Add and get temporary password' }).click()
      const shown = page.getByRole('dialog', { name: 'Temporary password' })
      temp = (await shown.locator('p.num').innerText()).trim()
      expect(temp).toMatch(/^[a-z]+-[a-z]+-\d{4}$/)
      await shown.getByRole('button', { name: 'Done' }).click()
      await expect(page.getByRole('cell', { name: /Gio Bautista/ })).toBeVisible()
    })

    await test.step('The new person signs in and must replace the temporary password', async () => {
      await page.getByRole('button', { name: 'Logout' }).click()
      await page.getByLabel('Email').fill('gio@partnership.test')
      await page.getByLabel('Password', { exact: true }).fill(temp)
      await page.getByRole('button', { name: 'Sign in' }).click()
      await expect(page.getByRole('heading', { name: 'Choose your own password' })).toBeVisible()
      await page.getByLabel('Temporary password', { exact: true }).fill(temp)
      await page.getByLabel('New password', { exact: true }).fill('partnership-pass-1')
      await page.getByLabel('Type it again', { exact: true }).fill('partnership-pass-1')
      await page.getByRole('button', { name: 'Save password' }).click()
    })

    await test.step('They land on the app, with "Send to Finance" instead of Finance tools', async () => {
      const nav = page.getByRole('navigation', { name: 'Main' })
      await expect(nav.getByRole('link', { name: 'Send to Finance' })).toBeVisible()
      await expect(nav.getByRole('link', { name: 'Books' })).toHaveCount(0)
    })
  })

  test('HR only works with its own tracker and cannot open Finance forms', async ({ page }) => {
    const loveId = await createForm('member', 'love', { fields: { activityTitle: 'Finance-only LoVE' }, tables: {} })
    await signIn(page, 'hrMember')

    await test.step('No Books section for HR', async () => {
      await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Books' })).toHaveCount(0)
    })
    await test.step('Trackers show only the List of Volunteers', async () => {
      await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Trackers' }).click()
      await expect(page.getByRole('tab')).toHaveText(['LOV'])
    })
    await test.step('Opening a Finance form by its link is refused', async () => {
      await page.goto(`/f/${loveId}`)
      await expect(page.getByText('This form couldn’t be opened')).toBeVisible()
      await expect(page.getByText('Your committee can’t open this form.')).toBeVisible()
    })
  })

  test('Head of Events sees the Deposit Report tracker, which they sign', async ({ page }) => {
    await signIn(page, 'headEvents')
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Trackers' }).click()
    await expect(page.getByRole('tab')).toHaveText(['Deposit Report'])
  })

  test('Finance sees a tracker for every form, including HR’s LOV', async ({ page }) => {
    await signIn(page, 'member')
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Trackers' }).click()
    await expect(page.getByRole('tab')).toHaveText([
      'Monthly Transactions', 'Event Transactions', 'Fund Raising', 'Equipment Procurement', 'Bank Transfer',
      'LoVE', 'LOE', 'Deposit Report', 'Reimbursement', 'AoA', 'LOV',
    ])
  })
})
