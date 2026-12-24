import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 820 } })
  const errors = []
  page.on('pageerror', (e) => {
    console.log(e)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 200))
  })
  const click = (id) => page.locator('#' + id).click({ timeout: 6000 })
  const shot = async (name, delay = 1900) => {
    await page.waitForTimeout(delay)
    await page.screenshot({ path: 'checks/' + name + '.png', timeout: 10000 })
  }
  const base = process.env.RIDE_URL || 'http://127.0.0.1:5181/'
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await click('routes')
  await page.locator('.gpsChoice').click()
  await page.waitForURL(base + 'replay.html#ride', { waitUntil: 'domcontentloaded' })
  await page.locator('#street').waitFor()
  await shot('gps', 4500)
  const read = (id) => page.locator('#' + id).textContent()
  assert.equal(await read('format'), 'GPX + FIT')
  assert.equal(await read('length'), '73.28 km')
  await click('more')
  assert.equal(await read('watts'), '180 W')
  await page.keyboard.press('ArrowDown')
  assert.equal(await read('watts'), '160 W')
  assert.equal(await page.locator('#speed').textContent(), '0.0')
  await click('play')
  await page.waitForTimeout(2000)
  await shot('gps-motion', 500)
  assert.ok(Number(await read('speed')) > 0)
  await page.keyboard.down('b')
  await page.waitForFunction(() => document.querySelector('#speed').textContent === '0.0')
  await page.keyboard.up('b')
  await click('play')
  await click('highest')
  await shot('gps-peak', 4200)
  assert.equal(await read('distance'), '32.89')
  assert.equal(await read('alt'), '334')
  await click('camera')
  await click('camera')
  await shot('gps-high')
  await click('camera')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('gps-mobile')
  await click('replayMode')
  await shot('gps-switch')
  assert.equal(await read('distance'), '32.89')
  assert.equal(await read('alt'), '334')
  await click('rideMode')
  assert.equal(await read('distance'), '32.89')
  await page.locator('#seek').evaluate((e) => {
    e.value = Number(e.max) - 2
    e.dispatchEvent(new Event('input'))
  })
  await click('play')
  await page.waitForFunction(() => document.querySelector('#gap').textContent === 'ถึงเส้นชัยแล้ว')
  assert.equal(await read('distance'), '73.28')
  await click('play')
  await page.waitForFunction(() => parseFloat(document.querySelector('#speed').textContent) > 0)
  await click('play')
  assert.ok(Number(await read('distance')) < 1)
  for (const ext of ['fit', 'gpx']) {
    await page
      .locator('#files')
      .setInputFiles(process.env.USERPROFILE + '/Downloads/2026_06_27Ride.' + ext)
    await page.waitForFunction(
      (ext) =>
        document.querySelector('#format').textContent === ext.toUpperCase() &&
        document.body.classList.contains('cycling'),
      ext,
    )
    assert.equal(await read('speed'), '0.0')
    assert.ok(Number.parseFloat(await read('length')) > 73)
  }
  assert.deepEqual(errors, [])
  console.log('GPS cycling checks passed')
} finally {
  await browser.close()
}
