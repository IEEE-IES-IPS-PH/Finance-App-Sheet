// PDF: List of Volunteers (for HR) and Acknowledgement of Allowance ("get LOV and fill the position and name").
import { expect, test } from '@playwright/test'
import { peso, signIn, totalsLine, waitForSave } from './helpers'

test('HR lists volunteers; Finance imports them into the AoA', async ({ page }) => {
  const cell = (label: string, n: number) => page.getByLabel(`${label}, row ${n}`, { exact: true })

  await test.step('HR sees only HR forms and starts a List of Volunteers', async () => {
    await signIn(page, 'hrMember')
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Forms' }).click()
    await expect(page.getByRole('heading', { name: 'HR forms' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Pre-acts' })).toHaveCount(0)
    await page.getByRole('button', { name: 'New' }).click()
    await page.waitForURL(/\/f\/\d+$/)
  })

  await test.step('Two volunteers with their allowances', async () => {
    await page.getByLabel(/^Title of activity/).fill('IEEE Week 2026')
    await page.getByLabel(/^Date/).fill('2026-10-24')
    const people = [['Ana Cruz', 'Usher', '0917 000 1111', '300'], ['Ben Reyes', 'Registration desk', '0917 000 2222', '300']]
    for (const [i, [name, pos, gcash, amount]] of people.entries()) {
      await page.getByRole('button', { name: 'Add volunteer' }).click()
      await cell('Name', i + 1).fill(name)
      await cell('Position', i + 1).fill(pos)
      await cell('GCash number', i + 1).fill(gcash)
      await cell('Allowance', i + 1).fill(amount)
    }
    await expect(totalsLine(page, 'Total allowance')).toHaveText(peso(600))
    await waitForSave(page)
  })

  await test.step('Finance can read the LOV but not change it', async () => {
    await signIn(page, 'member')
    await page.goto('/forms/lov')
    await page.getByRole('link', { name: 'IEEE Week 2026' }).click()
    await expect(page.getByText('View only')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Add volunteer' })).toHaveCount(0)
  })

  await test.step('Finance starts an AoA and imports the names from the LOV', async () => {
    await page.goto('/forms/aoa')
    await page.getByRole('button', { name: 'New AoA' }).first().click()
    await page.waitForURL(/\/f\/\d+$/)
    await page.getByLabel('List of Volunteers (LOV) in this app').selectOption({ label: 'IEEE Week 2026 (Ongoing)' })
    await page.getByRole('button', { name: 'Import names from the LOV' }).click()
    await expect(cell('Name', 1)).toHaveValue('Ana Cruz')
    await expect(cell('Name', 2)).toHaveValue('Ben Reyes')
    await expect(page.getByLabel(/^Title of activity/)).toHaveValue('IEEE Week 2026')
    await expect(totalsLine(page, 'Total allowance')).toHaveText(peso(600))
  })

  await test.step('Importing again doesn’t duplicate anyone', async () => {
    await page.getByRole('button', { name: 'Import names from the LOV' }).click()
    await expect(page.getByText('Everyone on that LOV is already listed')).toBeVisible()
    await expect(cell('Name', 3)).toHaveCount(0)
  })
})
