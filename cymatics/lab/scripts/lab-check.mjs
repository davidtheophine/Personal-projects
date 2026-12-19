// A lab, driven headless on scratch files and checked. It starts its own dev server and closes it
// when it's done (nothing is left running), and it never touches David's files: his saved and state
// files are fingerprinted before and after. It knows nothing about the asset: what it needs (the
// aspects, the views) it reads from the lab itself (window.__lab.adapter).
//
//   npm run check                       every lab in the app
//   node scripts/lab-check.mjs --lab patterns [--out /tmp/lab-check]
//   CHROME=/path/to/chrome npm run check
//
// It checks the layout (templates and saved, the asset, suggestions, a section per aspect), picking
// a template and a suggestion, More (V), locks, Save (S) and unsave, undo, rename, From…, that keys
// don't fire while typing, that a batch in the inbox arrives as the suggestions "from Claude", that
// every view draws (not blank) with no orange in it, that no text is cut off, and that nothing on
// the page throws. A lab whose adapter turns its suggestions off (suggestions: false) is checked for
// no row and a V that does nothing, its locks through a template switch, and Claude's batch
// arriving (and going when it's hidden).
import puppeteer from 'puppeteer-core'
import { createServer } from 'vite'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 ? process.argv[i + 1] : def
}
// the app's labs: page, and the folder name its files live under (vite.config.js labFiles({ labs }))
const LABS = {
  patterns: { page: 'rig.html', dir: 'patterns' },
  looks: { page: 'index.html', dir: 'looks' },
}
const only = arg('lab', '')
const outRoot = arg('out', '/tmp/lab-check')

let fails = 0
const check = (ok, what) => {
  if (!ok) fails++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`)
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const server = await createServer({ root, configFile: join(root, 'vite.config.js'), logLevel: 'error', server: { port: 5300 + Math.floor(Math.random() * 600), strictPort: false, open: false } })
await server.listen()
const base = server.resolvedUrls.local[0]
// a fresh profile every run: the lab keeps its panels' layout in localStorage
rmSync('/tmp/lab-check-profile', { recursive: true, force: true })
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/lab-check-profile',
  args: ['--window-size=1440,900', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 2 },
})
try {
  for (const [name, cfg] of Object.entries(LABS)) {
    if (only && only !== name) continue
    if (cfg.pending && !only) {
      console.log(`\n— ${name}: not built yet, skipped`)
      continue
    }
    console.log(`\n— ${name} (${cfg.page})`)
    await checkLab(name, cfg)
  }
} finally {
  await browser.close()
  await server.close()
}
console.log(`\n${fails ? `${fails} failed` : 'all passed'} · screenshots in ${outRoot}`)
process.exit(fails ? 1 : 0)

async function checkLab(name, cfg) {
  const out = join(outRoot, name)
  mkdirSync(out, { recursive: true })
  const HIS = ['saved.json', 'state.json'].map((f) => join(root, 'data', cfg.dir, f))
  const print = (f) => (existsSync(f) ? createHash('sha1').update(readFileSync(f)).digest('hex') : 'none')
  const before = HIS.map(print)
  const scratchDir = join(root, '.lab', cfg.dir, 'scratch')
  rmSync(scratchDir, { recursive: true, force: true })
  const scratch = (f) => {
    try {
      return JSON.parse(readFileSync(join(scratchDir, f), 'utf8'))
    } catch {
      return {}
    }
  }

  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${new URL(r.url()).pathname}`))
  await page.goto(`${base}${cfg.page}?scratch`, { waitUntil: 'load' })
  await page.waitForSelector('.x-shell', { timeout: 60000 })
  await page.waitForFunction(() => window.__lab && window.__lab.adapter, { timeout: 30000 })
  await wait(1500)
  const A = await page.evaluate(() => window.__lab.adapter)
  const lab = () => page.evaluate(() => ({ doc: window.__lab.doc(), locks: window.__lab.locks(), tab: window.__lab.tab(), view: window.__lab.view() }))
  const press = async (key) => {
    await page.keyboard.press(key)
    await wait(250)
  }
  const section = (title, sel) =>
    page.evaluate(
      (t, s) => {
        const sec = [...document.querySelectorAll('.x-section')].find((x) => x.querySelector('h3')?.textContent.replace(' · locked', '').trim() === t)
        const el = sec && sec.querySelector(s)
        if (el) el.click()
        return !!el
      },
      title,
      sel,
    )
  const pick = (design, fields) => JSON.stringify(fields.map((f) => design[f]))
  const auto = A.suggestions !== false // the lab makes its own suggestions
  // click a choice that isn't on, in an aspect's section (true if there was one)
  const otherChoice = (label) =>
    page.evaluate((t) => {
      const sec = [...document.querySelectorAll('.x-section')].find((x) => x.querySelector('h3')?.textContent.replace(' · locked', '').trim() === t)
      const other = sec && [...sec.querySelectorAll('.dk-seg button')].find((b) => !b.classList.contains('on') && !b.disabled && b.getAttribute('aria-pressed') !== 'true')
      if (other) other.click()
      return !!other
    }, label)

  // the layout
  const shape = await page.evaluate(() => ({
    tabs: [...document.querySelectorAll('.x-side-tabs button')].map((b) => b.textContent.trim()),
    templates: document.querySelectorAll('.x-side .x-item').length,
    stage: !!document.querySelector('.x-stage svg, .x-stage canvas'),
    suggestions: document.querySelectorAll('.x-suggest-row button').length,
    sections: [...document.querySelectorAll('.x-section h3')].map((h) => h.textContent.trim()),
    save: document.querySelector('.x-save')?.textContent.trim(),
  }))
  check(shape.tabs[0] === 'Templates' && /^Saved/.test(shape.tabs[1] || ''), `the sidebar has Templates and Saved (${shape.tabs.join(', ')})`)
  check(shape.templates >= 2, `the Templates tab lists the templates (${shape.templates})`)
  check(shape.stage, 'the asset is drawn in the middle')
  check(auto ? shape.suggestions >= 4 : shape.suggestions === 0, auto ? `a row of suggestions (${shape.suggestions})` : `no row of suggestions: they're off in this lab (${shape.suggestions})`)
  check(A.aspects.every((a) => shape.sections.includes(a.label)), `a section per aspect (${shape.sections.join(', ')})`)
  check(shape.save === 'Save', 'Save under the asset')
  await page.screenshot({ path: join(out, 'lab.png') })

  // a template, then a suggestion (the row stays)
  const kind0 = (await lab()).doc.current.kind
  await page.evaluate(() => [...document.querySelectorAll('.x-side .x-item')][1].click())
  await wait(400)
  let s = await lab()
  check(s.doc.current.kind !== kind0, `picking a template puts it in the middle (${kind0} → ${s.doc.current.kind})`)
  if (auto) {
    const rowIds = s.doc.suggestions.map((g) => g.id).join()
    await page.evaluate(() => document.querySelectorAll('.x-suggest-row button')[2].click())
    await wait(300)
    s = await lab()
    check(JSON.stringify(s.doc.current) === JSON.stringify(s.doc.suggestions[2].design), 'clicking a suggestion tries it')
    check(s.doc.suggestions.map((g) => g.id).join() === rowIds, 'and the row stays')
    check(s.doc.suggestions.every((g) => g.design.kind === s.doc.current.kind), 'suggestions keep the template (its kind)')

    // More (V); then lock an aspect and More again: every suggestion keeps it
    await press('KeyV')
    s = await lab()
    check(s.doc.suggestions.map((g) => g.id).join() !== rowIds, 'V makes a fresh row')
    const lockable = A.aspects.filter((a) => a.lock && a.vary)
    const counts = lockable.map((a) => new Set(s.doc.suggestions.map((g) => pick(g.design, a.fields))).size)
    const target = lockable[counts.indexOf(Math.max(...counts))] // the aspect the suggestions vary most
    await section(target.label, '.x-lock')
    await wait(200)
    await press('KeyV')
    s = await lab()
    const kept = pick(s.doc.current, target.fields)
    check(s.locks[target.key] && s.doc.suggestions.length > 0 && s.doc.suggestions.every((g) => pick(g.design, target.fields) === kept), `a locked aspect (${target.label}) stays the same in every suggestion`)
    check(s.doc.suggestions.every((g) => !JSON.stringify(g.design).match(/#[0-9a-f]{6}/gi)?.some(isOrange)), 'no suggestion uses an orange colour')
    await section(target.label, '.x-lock')
  } else {
    // V makes nothing; a locked aspect comes along to another template
    await press('KeyV')
    s = await lab()
    check(s.doc.suggestions.length === 0 && !(await page.$('.x-suggest')), 'V makes no row (the suggestions are off)')
    let locked = null
    let keptVal = null
    for (const a of A.aspects.filter((x) => x.lock)) {
      const before = pick((await lab()).doc.current, a.fields)
      if (!(await otherChoice(a.label))) continue
      await wait(300)
      s = await lab()
      if (pick(s.doc.current, a.fields) === before) continue
      locked = a
      keptVal = pick(s.doc.current, a.fields)
      break
    }
    if (locked) {
      await section(locked.label, '.x-lock')
      await wait(200)
      await page.evaluate(() => [...document.querySelectorAll('.x-side .x-item')][2].click())
      await wait(400)
      s = await lab()
      check(s.locks[locked.key] && pick(s.doc.current, locked.fields) === keptVal, `a locked aspect (${locked.label}) comes along to another template`)
      await section(locked.label, '.x-lock')
    } else check(false, 'locks: found no aspect to change')
  }

  // Save (S), the file, Saved; S again unsaves; ⌘Z brings it back
  await press('KeyS')
  await wait(500)
  s = await lab()
  check(s.doc.saved.length === 1, 'S saves the one in the middle')
  check((scratch('saved.json').items || []).length === 1, 'and it’s in the saved file (scratch)')
  check((await page.$eval('.x-save', (b) => b.textContent.trim())) === 'Saved', 'the button says Saved')
  await press('KeyS')
  s = await lab()
  check(s.doc.saved.length === 0, 'S again unsaves it')
  await page.keyboard.down('Meta')
  await page.keyboard.press('KeyZ')
  await page.keyboard.up('Meta')
  await wait(300)
  s = await lab()
  check(s.doc.saved.length === 1, '⌘Z brings it back')

  // rename (double-click) in the Saved tab; S and V type there instead of firing
  await page.evaluate(() => [...document.querySelectorAll('.x-side-tabs button')][1].click())
  await wait(200)
  await page.evaluate(() => document.querySelector('.x-side .x-item .x-item-name').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })))
  await page.waitForSelector('.x-item-rename', { timeout: 3000 })
  await page.evaluate(() => document.querySelector('.x-item-rename').select())
  await page.keyboard.type('Night show s v')
  await wait(200)
  s = await lab()
  check(s.doc.saved.length === 1, 'S and V don’t fire while typing (they type)')
  await page.keyboard.press('Enter')
  await wait(500)
  s = await lab()
  const named = (scratch('saved.json').items || [])[0] || {}
  check(s.doc.saved[0].name === 'Night show s v' && named.name === 'Night show s v' && named.named === true, 'double-click renames a saved one (and marks it named)')

  // From…: change an aspect with a choice control, then take it back from the saved one
  const savedDesign = s.doc.saved[0].design
  let changedAspect = null
  for (const a of A.aspects) {
    const clicked = await page.evaluate((t) => {
      const sec = [...document.querySelectorAll('.x-section')].find((x) => x.querySelector('h3')?.textContent.replace(' · locked', '').trim() === t)
      const other = sec && [...sec.querySelectorAll('.dk-seg button')].find((b) => !b.classList.contains('on') && !b.disabled && b.getAttribute('aria-pressed') !== 'true')
      if (other) other.click()
      return !!other
    }, a.label)
    if (!clicked) continue
    await wait(300)
    s = await lab()
    if (pick(s.doc.current, a.fields) !== pick(savedDesign, a.fields)) {
      changedAspect = a
      break
    }
  }
  if (changedAspect) {
    await section(changedAspect.label, '.x-from-button')
    await wait(200)
    await page.evaluate(() => document.querySelector('.x-from-menu button')?.click())
    await wait(300)
    s = await lab()
    check(pick(s.doc.current, changedAspect.fields) === pick(savedDesign, changedAspect.fields), `From… takes an aspect (${changedAspect.label}) from a saved one`)
  } else check(false, 'From…: found no aspect to change')

  // the inbox: a batch Claude writes arrives as the suggestions, "from Claude"
  const designs = auto ? s.doc.suggestions.slice(0, 3).map((g) => g.design) : [s.doc.current, s.doc.current, s.doc.current]
  writeFileSync(join(scratchDir, 'inbox.json'), JSON.stringify({ batches: [{ id: `b${Date.now()}`, title: 'three for the check', by: 'claude', at: new Date().toISOString(), designs }] }))
  await page.waitForFunction(() => /from Claude/.test(document.querySelector('.x-suggest')?.textContent || ''), { timeout: 9000 }).catch(() => {})
  s = await lab()
  check(s.doc.suggestions.length === 3 && /from Claude — three for the check/.test(s.doc.note), 'a batch in the inbox becomes the suggestions, “from Claude”')
  if (!auto) {
    await page.evaluate(() => document.querySelector('.x-suggest-title .x-icon')?.click())
    await wait(300)
    s = await lab()
    check(s.doc.suggestions.length === 0 && !(await page.$('.x-suggest')), 'hiding Claude’s batch takes the row away')
  }

  // unsave from the sidebar (its one control)
  const n0 = s.doc.saved.length
  await page.evaluate(() => document.querySelector('.x-side .x-item .x-tool')?.click())
  await wait(500)
  s = await lab()
  check(s.doc.saved.length === n0 - 1 && (scratch('saved.json').items || []).length === n0 - 1, 'Unsave in the sidebar takes it out')

  // each view draws: not blank, and no orange anywhere in it
  for (const [v, label] of A.views) {
    await page.evaluate((l) => [...document.querySelectorAll('.x-viewbar button')].find((b) => b.textContent.trim() === l)?.click(), label)
    await wait(900)
    const box = await page.evaluate(() => {
      const r = document.querySelector('.x-stage').getBoundingClientRect()
      return { x: r.left, y: r.top, width: r.width, height: r.height }
    })
    const png = await page.screenshot({ clip: box, encoding: 'base64' })
    await page.screenshot({ path: join(out, `view-${v}.png`) })
    const px = await page.evaluate(async (b64) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const x = c.getContext('2d')
      x.drawImage(img, 0, 0)
      const d = x.getImageData(0, 0, c.width, c.height).data
      let n = 0
      let sum = 0
      let sq = 0
      let orange = 0
      for (let i = 0; i < d.length; i += 4 * 7) {
        const [r, g, b] = [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]
        const l = 0.2126 * r + 0.7152 * g + 0.0722 * b
        sum += l
        sq += l * l
        n++
        const max = Math.max(r, g, b)
        const min = Math.min(r, g, b)
        const L = (max + min) / 2
        if (max - min < 1e-6) continue
        const dd = max - min
        const S = L > 0.5 ? dd / (2 - max - min) : dd / (max + min)
        const H = max === r ? ((g - b) / dd + (g < b ? 6 : 0)) * 60 : max === g ? ((b - r) / dd + 2) * 60 : ((r - g) / dd + 4) * 60
        if (H >= 15 && H <= 45 && S > 0.45 && L > 0.25 && L < 0.85) orange++
      }
      const mean = sum / n
      return { std: Math.sqrt(Math.max(0, sq / n - mean * mean)), orange: orange / n }
    }, png)
    check(px.std > 0.02, `the ${label} view draws (contrast ${px.std.toFixed(3)})`)
    check(px.orange < 0.001, `no orange in the ${label} view (${(px.orange * 100).toFixed(2)}% of pixels)`)
  }

  // no words cut off: no text in the shell or the stage is clipped or ellipsised
  const cut = await page.evaluate(() => {
    const bad = []
    for (const el of document.querySelectorAll('.x-shell *')) {
      if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
      const cs = getComputedStyle(el)
      if (cs.display === 'none' || cs.visibility === 'hidden') continue
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height) continue
      if ((cs.overflow === 'hidden' || cs.overflowX === 'hidden' || cs.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1) bad.push(el.textContent.trim().slice(0, 40))
    }
    return bad
  })
  check(cut.length === 0, `no text is cut off${cut.length ? `: ${cut.slice(0, 6).map((t) => `“${t}”`).join(', ')}` : ''}`)
  check(!errors.length, `no errors on the page${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`)
  await page.close()
  // leave no scratch behind (its test batch would greet the next ?scratch session)
  rmSync(scratchDir, { recursive: true, force: true })
  const after = HIS.map(print)
  check(before.join() === after.join(), `David’s files (data/${cfg.dir}/saved.json, state.json) are untouched`)
}

function isOrange(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return false
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60
  return h >= 15 && h <= 45 && s > 0.45 && l > 0.25 && l < 0.85
}
