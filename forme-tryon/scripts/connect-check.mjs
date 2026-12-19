// Load the page with the REAL engine and confirm the Gradio client bundles and
// connects to the free Space (reads its config only: no try-on, no upload).
import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', userDataDir: '/tmp/forme-tryon-pptr', args: ['--no-first-run'] })
const page = await browser.newPage()
const log = []
page.on('console', (m) => log.push(`[${m.type()}] ${m.text()}`))
page.on('pageerror', (e) => log.push('[pageerror] ' + e.message))
page.on('requestfailed', (r) => log.push('[requestfailed] ' + r.url().slice(0, 90) + ' ' + r.failure()?.errorText))
const hf = []
page.on('response', (r) => { if (/hf\.space|huggingface\.co/.test(r.url())) hf.push(`${r.status()} ${r.request().method()} ${r.url().slice(0, 100)}`) })
await page.goto('http://localhost:5190/', { waitUntil: 'load' })
await page.waitForFunction('window.__ready === true', { timeout: 60000 })
await new Promise((r) => setTimeout(r, 6000))
console.log('Space requests:\n  ' + (hf.join('\n  ') || '(none)'))
console.log(log.filter((l) => !/vite/.test(l)).join('\n') || 'no console errors')
await browser.close()
