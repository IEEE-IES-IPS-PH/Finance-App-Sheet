// PDF, Overall function: signatures. PDF, LoVE steps: submit to the assigned co-head for checking,
// then the Head of Finance signs, then the President.
import { expect, test, type Page } from '@playwright/test'
import { createForm, eventId, signIn, submitAndSign, waitForSave } from './helpers'
import type { Who } from './people'
import { signaturePng } from './signature-png'

const TITLE = 'IEEE Week 2026 speakers'

async function openFromQueue(page: Page, who: Who, title: string) {
  await signIn(page, who)
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Summary', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Waiting on your sign-off' })).toBeVisible()
  await page.getByRole('link', { name: new RegExp(title) }).click()
}

async function signOff(page: Page, as: string, comment = '') {
  await page.getByRole('button', { name: `Sign off as ${as}` }).click()
  const dialog = page.getByRole('dialog', { name: `Sign off as ${as}` })
  if (comment) await dialog.getByLabel('Comment (optional)').fill(comment)
  await dialog.getByRole('button', { name: 'Sign off' }).click()
  await expect(dialog).toHaveCount(0)
}

test.describe.serial('Approvals and signatures', () => {
  test('Co-Head draws their signature in Profile', async ({ page }) => {
    await signIn(page, 'cohead')
    await page.getByRole('link', { name: /Marco Santos/ }).click()
    await page.getByRole('tab', { name: 'Draw it' }).click()
    const pad = page.getByLabel('Signature drawing area')
    const box = (await pad.boundingBox())!
    await page.mouse.move(box.x + 40, box.y + 110)
    await page.mouse.down()
    for (let i = 0; i <= 40; i++) await page.mouse.move(box.x + 40 + i * 9, box.y + 110 - 35 * Math.sin(i / 4))
    await page.mouse.up()
    await page.getByRole('button', { name: 'Save signature' }).click()
    await expect(page.getByAltText('Your saved signature')).toBeVisible()
  })

  test('Head of Events uploads an SVG signature; the white background is removed', async ({ page }) => {
    await signIn(page, 'headEvents')
    await page.getByRole('link', { name: /Bea Lim/ }).click()

    await test.step('A file that isn’t SVG or PNG is refused', async () => {
      await page.getByLabel('Upload signature (SVG or PNG)').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') })
      await expect(page.getByRole('alert')).toContainText('Choose an SVG or PNG file.')
    })

    await test.step('Upload the SVG and check the preview', async () => {
      await page.getByLabel('Upload signature (SVG or PNG)').setInputFiles('e2e/fixtures/signature.svg')
      const preview = page.getByAltText('Preview of the uploaded signature')
      await expect(preview).toBeVisible()
      // The corner pixel was white in the file; it should now be transparent.
      const cornerAlpha = await preview.evaluate(async (img: HTMLImageElement) => {
        await img.decode()
        const c = document.createElement('canvas')
        c.width = img.naturalWidth; c.height = img.naturalHeight
        const ctx = c.getContext('2d')!
        ctx.drawImage(img, 0, 0)
        return ctx.getImageData(0, 0, 1, 1).data[3]
      })
      expect(cornerAlpha).toBe(0)
      expect(await preview.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(400)
    })

    await test.step('Save it', async () => {
      await page.getByRole('button', { name: 'Save signature' }).click()
      await expect(page.getByAltText('Your saved signature')).toBeVisible()
    })
  })

  test('A PNG signature can be uploaded too', async ({ page }) => {
    await signIn(page, 'member2')
    await page.getByRole('link', { name: /Tomas Villa/ }).click()
    await page.getByLabel('Upload signature (SVG or PNG)').setInputFiles({
      name: 'signature.png', mimeType: 'image/png', buffer: Buffer.from(signaturePng(4).split(',')[1], 'base64'),
    })
    await page.getByRole('button', { name: 'Save signature' }).click()
    await expect(page.getByAltText('Your saved signature')).toBeVisible()
  })

  test('A LoVE goes from preparer to Co-Head, Head of Finance and President, with one send-back', async ({ page }) => {
    const id = await createForm('member', 'love', {
      fields: { activityTitle: TITLE, activityDate: '2026-10-24', currency: 'PHP' },
      tables: { items: [
        { _id: 'a', particulars: 'Speaker token', expenseType: 'Honorarium/Token', establishment: 'Gift shop', qty: '2', unitPrice: '1500' },
        { _id: 'b', particulars: 'Lunch for speakers', expenseType: 'External Catering', establishment: 'Kitchen City', qty: '2', unitPrice: '350' },
      ] },
    }, { event_id: await eventId('week') })

    await test.step('Preparer submits it for the Co-Head check', async () => {
      await signIn(page, 'member')
      await page.goto(`/f/${id}`)
      await page.getByRole('button', { name: 'Submit for co-head check' }).click()
      const dialog = page.getByRole('dialog')
      await expect(dialog).toContainText('It needs a Co-Head check, then the Head of Finance, then the President.')
      await dialog.getByRole('button', { name: 'Submit' }).click()
      await expect(page.getByText('Waiting on: Co-Head check')).toBeVisible()
    })

    await test.step('The form locks while it’s being signed', async () => {
      await expect(page.getByLabel('Particulars, row 1', { exact: true })).toHaveCount(0)
      await expect(page.getByText('Locked while it’s being signed off')).toBeVisible()
    })

    await test.step('Co-Head finds it in their queue and signs', async () => {
      await openFromQueue(page, 'cohead', TITLE)
      await signOff(page, 'Finance Co-Head', 'Amounts match the quotations.')
      await expect(page.getByText('Waiting on: Head of Finance')).toBeVisible()
    })

    await test.step('Head of Finance signs', async () => {
      await openFromQueue(page, 'headFinance', TITLE)
      await signOff(page, 'Head of Finance')
      await expect(page.getByText('Waiting on: President')).toBeVisible()
    })

    await test.step('President sends it back with a comment', async () => {
      await openFromQueue(page, 'president', TITLE)
      await page.getByRole('button', { name: 'Send back for revision' }).click()
      const dialog = page.getByRole('dialog', { name: 'Send back for revision' })
      await dialog.getByLabel('What needs to change?').fill('Attach the speaker quotation, please.')
      await dialog.getByRole('button', { name: 'Send back' }).click()
      await expect(page.getByText('Sent back for revision').first()).toBeVisible()
    })

    await test.step('Preparer sees the note, fixes the form and resubmits', async () => {
      await signIn(page, 'member')
      await page.goto(`/f/${id}`)
      await expect(page.getByRole('note')).toContainText('Attach the speaker quotation, please.')
      await page.getByLabel('Establishment, row 1', { exact: true }).fill('Gift shop (quotation attached)')
      await waitForSave(page)
      await page.getByRole('button', { name: 'Resubmit for co-head check' }).click()
      await page.getByRole('dialog').getByRole('button', { name: 'Submit' }).click()
      await expect(page.getByText('Waiting on: Co-Head check')).toBeVisible()
    })

    await test.step('All three sign again; the form is approved', async () => {
      await openFromQueue(page, 'cohead', TITLE)
      await signOff(page, 'Finance Co-Head')
      await openFromQueue(page, 'headFinance', TITLE)
      await signOff(page, 'Head of Finance')
      await openFromQueue(page, 'president', TITLE)
      await signOff(page, 'President')
      await expect(page.getByText('Approved', { exact: true }).first()).toBeVisible()
    })

    await test.step('Each signature shows on the approval track', async () => {
      await expect(page.getByAltText('Signature of Lia Navarro')).toHaveCount(0) // Lia never drew one
      await expect(page.getByAltText('Signature of Marco Santos')).toBeVisible()
      await expect(page.getByAltText('Signature of Carla Mendoza')).toBeVisible()
      await expect(page.getByAltText('Signature of Paolo Reyes')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Generate PDF' })).toBeVisible()
    })
  })

  test('Nobody can do the Co-Head check on a form they submitted themselves', async ({ page }) => {
    const id = await createForm('headFinance', 'epf', {
      fields: { creationDate: '2026-12-03', justification: 'Projector for workshops' },
      tables: { items: [{ _id: 'p', particulars: 'Projector', establishment: 'Octagon', qty: '1', unitPrice: '18000' }] },
    })
    await submitAndSign('headFinance', id, [])

    await test.step('Head of Finance submitted it, so no sign-off button for them at the Co-Head step', async () => {
      await signIn(page, 'headFinance')
      await page.goto(`/f/${id}`)
      await expect(page.getByText('Waiting on: Co-Head check')).toBeVisible()
      await expect(page.getByRole('button', { name: /^Sign off/ })).toHaveCount(0)
    })
    await test.step('The Co-Head can sign it', async () => {
      await signIn(page, 'cohead')
      await page.goto(`/f/${id}`)
      await expect(page.getByRole('button', { name: 'Sign off as Finance Co-Head' })).toBeVisible()
    })
  })
})
