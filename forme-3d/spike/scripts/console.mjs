// Print the spike's console output (info and up) for a URL.
import puppeteer from 'puppeteer-core'
const url = process.argv[2]
const browser = await puppeteer.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', userDataDir: '/tmp/forme-pptr-profile',
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--disable-gpu', '--no-first-run'] })
const page = await browser.newPage()
page.on('console', (m) => console.log(`[${m.type()}] ${m.text()}`))
page.on('pageerror', (e) => console.log('[pageerror] ' + e.message))
await page.goto(url, { waitUntil: 'load' })
await page.waitForFunction('window.__ready === true', { timeout: 120000 }).catch(() => console.log('not ready'))
await browser.close()
