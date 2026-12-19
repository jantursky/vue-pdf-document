import { readFile } from 'node:fs/promises'

import { expect, test } from '@playwright/test'

import { frameSrc, readPdf, waitForDownload, watchErrors } from './helpers'

let errors: string[] = []

test.beforeEach(async ({ page }) => {
  errors = watchErrors(page)
  await page.goto('/')
})

test.afterEach(() => {
  expect(errors).toEqual([])
})

test('renders every example to a PDF', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('PDF files from Vue components')
  for (const id of [
    '#example-minimal',
    '#example-invoice',
    '#example-report',
    '#example-tables',
    '#example-navigation',
    '#example-watermark',
    '#example-facturx',
  ]) {
    const pdf = await readPdf(page, await frameSrc(page.locator(id)))
    expect(pdf.header).toBe('%PDF-')
    expect(pdf.pages).toBeGreaterThan(0)
  }
})

test('renders again when the data changes', async ({ page }) => {
  const example = page.locator('#example-minimal')
  const before = await frameSrc(example)
  await example.getByLabel('Name').fill('Grace')
  await expect(example.locator('[data-pdf-viewer-frame]')).not.toHaveAttribute('src', before)
  expect((await readPdf(page, await frameSrc(example))).header).toBe('%PDF-')
})

test('downloads the invoice under its number', async ({ page }) => {
  const example = page.locator('#example-invoice')
  await example.getByLabel('Number').fill('2026-099')
  await example.getByLabel('New item').fill('Hosting')
  await example.getByRole('button', { name: 'Add' }).click()
  await expect(example.locator('.items li')).toHaveCount(3)

  const link = example.locator('[data-pdf-download-link]')
  await expect(link).toHaveAttribute('download', 'invoice-2026-099.pdf')
  await expect(link).toHaveAttribute('href', /^blob:/)
  await expect(link).toHaveText(/Download PDF/)

  const [download] = await Promise.all([waitForDownload(page, 'invoice-2026-099.pdf'), link.click()])
  const bytes = await readFile(await download.path())
  expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-')
})

test('paginates the report as sections are added', async ({ page }) => {
  const example = page.locator('#example-report')
  const before = await frameSrc(example)
  const { pages: few } = await readPdf(page, before)

  await example.getByRole('slider').fill('60')
  await expect(example.locator('[data-pdf-viewer-frame]')).not.toHaveAttribute('src', before)
  const { pages: many } = await readPdf(page, await frameSrc(example))
  expect(many).toBeGreaterThan(few)
})

test('renders the report in a worker', async ({ page }) => {
  const example = page.locator('#example-report')
  const frame = example.locator('[data-pdf-viewer-frame]')
  const before = await frameSrc(example)
  await example.getByLabel('Render in a worker').check()
  await expect(frame).not.toHaveAttribute('src', before)
  const { pages: few } = await readPdf(page, await frameSrc(example))

  const workerFrame = await frameSrc(example)
  await example.getByRole('slider').fill('60')
  await expect(frame).not.toHaveAttribute('src', workerFrame, { timeout: 30_000 })
  const { header, pages: many } = await readPdf(page, await frameSrc(example))
  expect(header).toBe('%PDF-')
  expect(many).toBeGreaterThan(few)
  await expect(example.locator('[data-page-count]')).toHaveText(`${many} pages`)
})

test('shows the source of an example', async ({ page }) => {
  const example = page.locator('#example-invoice')
  await example.getByRole('button', { name: 'View source' }).click()
  await expect(example.getByRole('tab', { name: 'InvoiceDocument.vue' })).toHaveAttribute('aria-selected', 'true')
  await expect(example.getByRole('tabpanel')).toContainText('<Document')
})

test('headless demo exposes the composable state', async ({ page }) => {
  const demo = page.locator('#demo-headless')
  await expect(demo.locator('[data-state="loading"]')).toHaveText('false')
  await expect(demo.locator('[data-state="size"]')).toHaveText(/kB$/)
  await expect(demo.locator('object')).toHaveAttribute('data', /^blob:/)
})

test('renders on demand and downloads the file', async ({ page }) => {
  const demo = page.locator('#demo-on-demand')
  const [download] = await Promise.all([
    waitForDownload(page, 'report.pdf'),
    demo.getByRole('button', { name: 'Download a 20-section report' }).click(),
  ])
  const bytes = await readFile(await download.path())
  expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-')
  await expect(demo.locator('[data-result]')).toHaveText(/^report\.pdf, .* kB in \d+ ms$/)
})

test('shows the page count of the report', async ({ page }) => {
  const example = page.locator('#example-report')
  await expect(example.locator('[data-page-count]')).toHaveText(/^\d+ pages$/)
  const few = Number((await example.locator('[data-page-count]').textContent())?.split(' ')[0])
  await example.getByRole('slider').fill('60')
  await expect
    .poll(async () => Number((await example.locator('[data-page-count]').textContent())?.split(' ')[0]))
    .toBeGreaterThan(few)
})

test('lazy link renders only when touched and holds an early click', async ({ page }) => {
  const demo = page.locator('#demo-on-demand')
  const link = demo.locator('[data-lazy-link]')
  await expect(link).not.toHaveAttribute('aria-disabled', /.*/)
  await page.waitForTimeout(500)
  await expect(link).not.toHaveAttribute('href', /.+/)
  await expect(demo.locator('[data-lazy-result]')).toHaveText('Nothing rendered yet.')

  // The click arrives before the file exists; the download starts once it does.
  const [download] = await Promise.all([waitForDownload(page, 'short-report.pdf'), link.click()])
  const bytes = await readFile(await download.path())
  expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-')
  await expect(demo.locator('[data-lazy-result]')).toHaveText(/^Rendered \d+ pages on first touch\.$/)
  await expect(link).toHaveAttribute('href', /^blob:/)
  await expect(link).not.toHaveAttribute('aria-busy', 'true')
})

test('drops the total row of the table when it is unticked', async ({ page }) => {
  const example = page.locator('#example-tables')
  const before = await frameSrc(example)
  await example.locator('[data-total]').uncheck()
  await expect(example.locator('[data-pdf-viewer-frame]')).not.toHaveAttribute('src', before)
  expect((await readPdf(page, await frameSrc(example))).header).toBe('%PDF-')
})

test('adds the appendix to the navigation document when it is ticked', async ({ page }) => {
  const example = page.locator('#example-navigation')
  const before = await frameSrc(example)
  await example.locator('[data-appendix]').check()
  await expect(example.locator('[data-pdf-viewer-frame]')).not.toHaveAttribute('src', before)
  expect((await readPdf(page, await frameSrc(example))).header).toBe('%PDF-')
})

test('removes the watermark when unticked and re-encodes the QR code on a new value', async ({ page }) => {
  const example = page.locator('#example-watermark')
  const before = await frameSrc(example)
  await example.locator('[data-draft]').uncheck()
  await expect(example.locator('[data-pdf-viewer-frame]')).not.toHaveAttribute('src', before)
  const withoutWatermark = await frameSrc(example)
  await example.locator('[data-qr-value]').fill('https://example.com/invoice/2026-002')
  await expect(example.locator('[data-pdf-viewer-frame]')).not.toHaveAttribute('src', withoutWatermark)
  expect((await readPdf(page, await frameSrc(example))).header).toBe('%PDF-')
})

test('downloads the Factur-X invoice with the XML attached as PDF/A-3', async ({ page }) => {
  const example = page.locator('#example-facturx')
  await example.getByLabel('Number').fill('FX-2026-042')
  const link = example.locator('[data-pdf-download-link]')
  await expect(link).toHaveAttribute('download', 'FX-2026-042.pdf')
  await expect(link).toHaveAttribute('href', /^blob:/)

  const [download] = await Promise.all([waitForDownload(page, 'FX-2026-042.pdf'), link.click()])
  const text = (await readFile(await download.path())).toString('latin1')
  expect(text.slice(0, 5)).toBe('%PDF-')
  expect(text).toContain('/AFRelationship /Data')
  expect(text).toContain('factur-x.xml')
})
