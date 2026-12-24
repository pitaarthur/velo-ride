import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('pageerror', console.error)
page.on('console', (msg) => console.log(msg.text()))
await page.goto('http://127.0.0.1:5181')
await page.waitForTimeout(1200)
for (const [name, width, height] of [
  ['main', 1440, 900],
  ['mobile', 390, 844],
  ['laptop', 1280, 720],
]) {
  await page.setViewportSize({ width, height })
  await page.waitForTimeout(450)
  await page.screenshot({ path: 'checks/' + name + '.png' })
}
await browser.close()
