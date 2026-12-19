// Screenshot the engine bench in headless Chrome on the Mac's GPU (ANGLE Metal).
//   node scripts/shot.mjs "<query string>" out.png [--wait ms] [--port 5199] [--trace trace.json]
// Start the bench server first: node scripts/serve.mjs 5199
import puppeteer from 'puppeteer-core'
import { writeFileSync } from 'node:fs'

const args = process.argv.slice(2)
const query = args[0] || 'mode=still'
const out = args[1] || '/tmp/bench.png'
const opt = (k, d) => {
  const i = args.indexOf(`--${k}`)
  return i >= 0 ? args[i + 1] : d
}
const port = opt('port', '5199')
const wait = Number(opt('wait', '400'))
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/beer-bench-pptr',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--no-first-run'],
})
try {
  const page = await browser.newPage()
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
  await page.setViewport({ width: Number(opt('w', '1400')), height: Number(opt('h', '900')), deviceScaleFactor: 1 })
  await page.goto(`http://localhost:${port}/scripts/bench.html?${query}`, { waitUntil: 'load' })
  await page.waitForFunction('window.__ready === true', { timeout: Number(opt('timeout', '120000')) })
  await new Promise((r) => setTimeout(r, wait))
  const info = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2')
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info')
    return { renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '?', errors: window.__errors || [] }
  })
  const traceOut = opt('trace', null)
  if (traceOut) writeFileSync(traceOut, JSON.stringify(await page.evaluate(() => window.__trace || []), null, 0))
  const el = (await page.$('#sheet canvas')) ? await page.$('#sheet') : await page.$('#c')
  await el.screenshot({ path: out, captureBeyondViewport: true })
  console.log(JSON.stringify({ out, renderer: info.renderer, errors: info.errors, logs: logs.filter((l) => /error|warn|pageerror/i.test(l)).slice(0, 20) }, null, 1))
} finally {
  await browser.close()
}
