// Render an iteration's sheet.html to a PNG next to it.
//   node iterations/render-sheet.mjs iterations/<folder>
import puppeteer from 'puppeteer-core'
import { resolve } from 'node:path'
const dir = resolve(process.argv[2])
const browser = await puppeteer.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', userDataDir: '/tmp/forme-pptr-profile', args: ['--allow-file-access-from-files', '--no-first-run'] })
const page = await browser.newPage()
await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 })
await page.goto('file://' + dir + '/sheet.html', { waitUntil: 'load' })
await page.screenshot({ path: dir + '/sheet.png', fullPage: true })
await browser.close()
console.log('wrote ' + dir + '/sheet.png')
