import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1380, height: 830 } })
  const errors = []
  page.on('pageerror', (e) => {
    console.log(e)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 220))
  })
  page.on('response', (r) => {
    if (r.status() >= 400) console.log(r.url(), r.status())
  })
  const click = (id) => page.locator('#' + id).click({ timeout: 4000 })
  const shot = async (name, delay = 2500) => {
    await page.waitForTimeout(delay)
    await page.screenshot({ path: 'checks/' + name + '.png', timeout: 12000 })
  }
  await page.goto((process.env.RIDE_URL || 'http://127.0.0.1:5181/') + 'replay.html', {
    waitUntil: 'domcontentloaded',
  })
  await shot('overview', 5200)
  assert.equal(await page.locator('#format').textContent(), 'GPX + FIT')
  assert.equal(await page.locator('#length').textContent(), '73.28 km')
  assert.equal(await page.locator('#total').textContent(), '02:33:15')
  await click('play')
  await page.waitForTimeout(1700)
  await click('play')
  await shot('follow')
  await click('highest')
  assert.equal(await page.locator('#alt').textContent(), '334')
  await shot('summit', 4100)
  await click('layers')
  await shot('roads')
  await click('scale')
  assert.equal(await page.locator('#scale').textContent(), '1×')
  await click('terrain')
  await click('skip')
  assert.equal(await page.locator('#total').textContent(), '03:15:16')
  await click('restart')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('replay-mobile')
  await page.setViewportSize({ width: 1280, height: 740 })
  await page.goto((process.env.RIDE_URL || 'http://127.0.0.1:5181/') + 'replay.html#peak', {
    waitUntil: 'domcontentloaded',
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await shot('peak-link', 6200)
  assert.equal(await page.locator('#alt').textContent(), '334')
  await page.locator('#seek').evaluate((e) => {
    e.value = e.max
    e.dispatchEvent(new Event('input'))
  })
  assert.equal(await page.locator('#distance').textContent(), '73.28')
  await click('play')
  await page.waitForTimeout(400)
  await click('play')
  assert.ok(Number(await page.locator('#distance').textContent()) < 5)
  for (const ext of ['fit', 'gpx']) {
    await page
      .locator('#files')
      .setInputFiles(process.env.USERPROFILE + '/Downloads/2026_06_27Ride.' + ext)
    await page.waitForFunction(
      (ext) => document.getElementById('format').textContent === ext.toUpperCase(),
      ext,
      { timeout: 8000 },
    )
  }
  assert.deepEqual(errors, [])
  console.log('Replay checks passed')
} finally {
  await browser.close()
}
