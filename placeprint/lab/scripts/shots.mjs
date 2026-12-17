// Screenshots of prints, headless on the Mac's GPU (so the pixels match his browser). Starts its own
// dev server and closes it (nothing is left running).
//
//   node scripts/shots.mjs [--out /tmp/pp-shots] "name:kind=strands&lat=..&lon=..&w=1400" ...
//   node scripts/shots.mjs --set places            every treatment on the test places
//
// Each shot opens preview.html?<query> and waits for window.__done. Prints facts per shot.
import puppeteer from 'puppeteer-core'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
let out = '/tmp/pp-shots'
const shots = []
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out') out = args[++i]
  else if (args[i] === '--set') shots.push(...SETS(args[++i]))
  else {
    const k = args[i].indexOf(':')
    shots.push({ name: args[i].slice(0, k), query: args[i].slice(k + 1) })
  }
}
mkdirSync(out, { recursive: true })

function SETS(name) {
  const places = {
    vancouver: 'lat=49.2827&lon=-123.1207&name=Vancouver',
    ushuaia: 'lat=-54.8019&lon=-68.303&name=Ushuaia',
    everest: 'lat=27.9881&lon=86.925&name=Everest',
    toronto: 'lat=43.6532&lon=-79.3832&name=Toronto',
    merzouga: 'lat=31.0802&lon=-4.0134&name=Merzouga',
    azores: 'lat=37.7412&lon=-25.6756&name=Ponta Delgada',
    tromso: 'lat=69.6492&lon=18.9553&name=Tromso',
    suva: 'lat=-18.1416&lon=178.4419&name=Suva',
  }
  const kinds = ['strands']
  if (name === 'places') return Object.entries(places).flatMap(([p, q]) => kinds.map((k) => ({ name: `${k}-${p}`, query: `kind=${k}&${q}&w=1000` })))
  return []
}

const server = await createServer({ root, configFile: join(root, 'vite.config.js'), logLevel: 'error', server: { port: 5600 + Math.floor(Math.random() * 300), strictPort: false, open: false } })
await server.listen()
const base = server.resolvedUrls.local[0]
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/pp-shots-profile',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1400,1400'],
})
let fails = 0
try {
  for (const s of shots) {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    const q = new URLSearchParams(s.query)
    const w = Number(q.get('w') || 1200)
    const dpr = Number(q.get('dpr') || 2)
    const h = Math.round(w * 1.5)
    await page.setViewport({ width: Math.ceil(w / dpr), height: Math.ceil(h / dpr), deviceScaleFactor: dpr })
    await page.goto(`${base}preview.html?${s.query}`, { waitUntil: 'load' })
    const ok = await page.waitForFunction(() => window.__done || window.__error, { timeout: 90000 }).then(() => true).catch(() => false)
    const result = await page.evaluate(() => ({ error: window.__error, facts: window.__facts }))
    if (!ok || result.error || errors.length) {
      fails++
      console.log(`FAIL ${s.name}: ${result.error || errors.join(' | ') || 'timed out'}`)
    } else {
      const file = join(out, `${s.name}.png`)
      await page.screenshot({ path: file })
      const f = result.facts || {}
      console.log(`ok   ${s.name}  ${f.ms}ms (draw ${f.drawMs}ms)  ${f.interval ? `every ${f.interval} m` : ''}${f.cuts ? ` cuts ${f.cuts.join(',')}` : ''}${f.tStep ? ` temp every ${f.tStep}°` : ''} ground ${Math.round(f.terrain.min)}..${Math.round(f.terrain.max)} m z${f.terrain.z} sea ${(f.terrain.sea * 100).toFixed(0)}%  light ${f.light.from} ${Math.round(f.light.az)}° ${Math.round(f.light.alt)}°${f.adv ? `  air ±${f.adv.scale.toFixed(2)} (max ${f.adv.max.toFixed(2)}) °C/h` : ''}${f.frostLine != null ? `  frost ${Math.round(f.frostLine)} m` : ''}`)
    }
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}
writeFileSync(join(out, 'index.txt'), shots.map((s) => s.name).join('\n'))
console.log(`\n${fails ? `${fails} failed` : 'all drawn'} · ${out}`)
process.exit(fails ? 1 : 0)
