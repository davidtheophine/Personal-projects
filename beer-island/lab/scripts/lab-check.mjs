// The Bottle Lab, driven headless on scratch files and checked. It starts its own dev server and
// closes it when it's done (nothing is left running), and it never touches David's files:
// data/saved.json and data/state.json are fingerprinted before and after.
//
//   npm run check              (or: node scripts/lab-check.mjs [outDir])
//   CHROME=/path/to/chrome npm run check
//
// Chrome runs on the Mac's real GPU (ANGLE Metal): the bottle's shader is far too heavy for
// SwiftShader. It checks the shell (templates and saved, suggestions, a section per aspect, More,
// locks, Save and unsave, undo, rename, From…, keys while typing, the inbox) and the bottle: the
// live stage draws, the thumbnails draw, all four views render (the island on his home screen, the
// sixteen states, every bottle), every template's bar name fits its island, the Motion buttons
// and the drag work, no word is cut off anywhere, no orange in the lab's own colours, and nothing
// on the page throws or logs an error.
import puppeteer from 'puppeteer-core'
import { createServer } from 'vite'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = process.argv[2] || '/tmp/lab-check'
mkdirSync(out, { recursive: true })
const HIS = ['data/saved.json', 'data/state.json'].map((f) => join(root, f))
const print = (f) => (existsSync(f) ? createHash('sha1').update(readFileSync(f)).digest('hex') : 'none')
const before = HIS.map(print)
const scratchDir = join(root, '.lab/scratch')
rmSync(scratchDir, { recursive: true, force: true })
const scratch = (f) => {
  try {
    return JSON.parse(readFileSync(join(scratchDir, f), 'utf8'))
  } catch {
    return {}
  }
}

let fails = 0
const check = (ok, what) => {
  if (!ok) fails++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`)
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const isOrange = ([r, g, b]) => {
  ;[r, g, b] = [r / 255, g / 255, b / 255]
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return false
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60
  return h >= 15 && h <= 45 && s > 0.45 && l > 0.25 && l < 0.85
}

const server = await createServer({ root, configFile: join(root, 'vite.config.js'), logLevel: 'error', server: { port: 5300 + Math.floor(Math.random() * 600), strictPort: false, open: false } })
await server.listen()
const base = server.resolvedUrls.local[0]
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/beer-lab-check-profile',
  // the Mac's GPU, through ANGLE's Metal backend
  args: ['--window-size=1440,900', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--no-first-run'],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 2 },
})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`))
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${new URL(r.url()).pathname}`))
  await page.goto(`${base}?scratch`, { waitUntil: 'load' })
  await page.waitForSelector('.x-top', { timeout: 90000 })
  const lab = () => page.evaluate(() => ({ doc: window.__lab.doc(), locks: window.__lab.locks(), tab: window.__lab.tab() }))
  const stats = () => page.evaluate(() => window.__bottle.stats())
  const press = async (key) => {
    await page.keyboard.press(key)
    await wait(250)
  }
  const until = (fn, arg, timeout = 30000) =>
    page
      .waitForFunction(fn, { timeout, polling: 100 }, arg)
      .then(() => true)
      .catch(() => false)
  const sectionTool = (title, sel) =>
    page.evaluate(
      (t, s) => {
        const sec = [...document.querySelectorAll('.x-section')].find((x) => x.querySelector('h3')?.textContent.trim() === t)
        const el = sec && sec.querySelector(s)
        if (el) el.click()
        return !!el
      },
      title,
      sel,
    )
  const clickButton = (text, within = 'body') =>
    page.evaluate(
      (t, w) => {
        const b = [...document.querySelectorAll(`${w} button`)].find((x) => x.textContent.trim() === t)
        if (b && !b.disabled) b.click()
        return !!b && !b.disabled
      },
      text,
      within,
    )
  const pickView = async (label) => {
    await page.evaluate((t) => [...document.querySelectorAll('.x-main-bar > .x-segmented button')].find((b) => b.textContent.trim() === t)?.click(), label)
    await wait(400)
  }
  const thumbsDrawn = () =>
    page.evaluate(() => {
      const all = [...document.querySelectorAll('.x-side .b-thumb, .x-suggest-row .b-thumb')]
      const done = all.filter((t) => {
        const img = t.querySelector('img')
        return img && img.complete && img.naturalWidth > 0
      })
      const lit = done.map((t) => window.__bottle.lit(t.querySelector('img')))
      return { all: all.length, done: done.length, dark: lit.filter((x) => x < 0.01).length }
    })

  // the bottle: compiled and drawn
  check(await until(() => window.__bottle && window.__bottle.stageLit() > 0.02, null, 60000), 'the live bottle draws on the stage (the real GPU)')

  // the layout
  const shape = await page.evaluate(() => ({
    tabs: [...document.querySelectorAll('.x-side-tabs button')].map((b) => b.textContent.trim()),
    templates: [...document.querySelectorAll('.x-side .x-item-name')].map((n) => n.textContent.trim()),
    stage: !!document.querySelector('.x-stage .b-tile canvas'),
    suggestions: document.querySelectorAll('.x-suggest-row button').length,
    sections: [...document.querySelectorAll('.x-section h3')].map((h) => h.textContent.trim()),
    views: [...document.querySelectorAll('.x-main-bar > .x-segmented button')].map((b) => b.textContent.trim()),
    save: document.querySelector('.x-save')?.textContent.trim(),
  }))
  check(shape.tabs[0] === 'Templates' && /^Saved/.test(shape.tabs[1] || ''), `the sidebar has Templates and Saved (${shape.tabs.join(', ')})`)
  check(shape.templates.length >= 7, `the Templates tab lists every bottle (${shape.templates.join(', ')})`)
  check(shape.stage, 'the live canvas is in the middle')
  check(shape.suggestions >= 4, `a row of suggestions (${shape.suggestions})`)
  check(shape.sections.join() === 'Glass,Beer,Fizz & foam,Condensation,Light,Cap,Motion', `a section per aspect (${shape.sections.join(', ')})`)
  check(shape.views.join() === 'Alone,In the island,Every state,Every bottle', `the views (${shape.views.join(', ')})`)
  check(shape.save === 'Save', 'Save under the asset')

  // the thumbnails: drawn by the shared offscreen engine (cold shader caches take a few seconds)
  const drawn = await until(() => {
    const all = [...document.querySelectorAll('.x-side .b-thumb, .x-suggest-row .b-thumb')]
    return all.length > 0 && all.every((t) => t.querySelector('img')?.complete)
  }, null, 90000)
  const th = await thumbsDrawn()
  check(drawn && th.done === th.all && th.dark === 0, `every thumbnail draws, none blank (${th.done}/${th.all}, ${th.dark} blank)`)
  await wait(400)
  await page.screenshot({ path: join(out, 'lab.png') })

  // a template, then a suggestion (the row stays)
  const kind0 = (await lab()).doc.current.kind
  await page.evaluate(() => [...document.querySelectorAll('.x-side .x-item')][1].click())
  await wait(400)
  let s = await lab()
  check(s.doc.current.kind !== kind0, `picking a template puts it in the middle (${kind0} → ${s.doc.current.kind})`)
  check(await until((k) => window.__bottle.stats().kind === k && !window.__bottle.stats().compiling, s.doc.current.kind, 30000), 'the live bottle changes shape with it')
  const rowIds = s.doc.suggestions.map((g) => g.id).join()
  await page.evaluate(() => document.querySelectorAll('.x-suggest-row button')[2].click())
  await wait(300)
  s = await lab()
  check(JSON.stringify(s.doc.current) === JSON.stringify(s.doc.suggestions[2].design), 'clicking a suggestion tries it')
  check(s.doc.suggestions.map((g) => g.id).join() === rowIds, 'and the row stays')
  check(s.doc.suggestions.every((g) => g.design.kind === s.doc.current.kind), 'suggestions keep the template (its kind)')

  // More (V); then lock Beer and More again: every suggestion keeps the beer
  await press('KeyV')
  s = await lab()
  check(s.doc.suggestions.map((g) => g.id).join() !== rowIds, 'V makes a fresh row')
  await sectionTool('Beer', '.x-lock')
  await wait(200)
  await press('KeyV')
  s = await lab()
  const beerOf = (d) => [d.beer, d.depth, d.haze, d.fill].join()
  check(s.locks.beer && s.doc.suggestions.length > 0 && s.doc.suggestions.every((g) => beerOf(g.design) === beerOf(s.doc.current)), 'a locked aspect stays the same in every suggestion')
  await sectionTool('Beer', '.x-lock')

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

  // rename (double-click), in the Saved tab; S and V typed into the name don't fire
  await page.evaluate(() => [...document.querySelectorAll('.x-side-tabs button')][1].click())
  await wait(200)
  await page.evaluate(() => document.querySelector('.x-side .x-item .x-item-name').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })))
  await page.waitForSelector('.x-item-rename', { timeout: 3000 })
  await page.evaluate(() => document.querySelector('.x-item-rename').select())
  const rowBefore = (await lab()).doc.suggestions.map((g) => g.id).join()
  await page.keyboard.type('Night show s v')
  await wait(300)
  s = await lab()
  check(s.doc.saved.length === 1 && s.doc.suggestions.map((g) => g.id).join() === rowBefore, 'S and V don’t fire while typing (they type)')
  // (the shell's Enter here also picks the saved one: it bubbles to the item's Enter-to-pick)
  await page.keyboard.press('Enter')
  await wait(500)
  s = await lab()
  const named = (scratch('saved.json').items || [])[0] || {}
  check(s.doc.saved[0].name === 'Night show s v' && named.name === 'Night show s v' && named.named === true, 'double-click renames a saved one (and marks it named)')
  await page.screenshot({ path: join(out, 'saved.png') })

  // From…: change the glass, then take it back from the saved one
  const savedGlass = s.doc.saved[0].design.glass
  await page.evaluate(() => {
    const sec = [...document.querySelectorAll('.x-section')].find((x) => x.querySelector('h3')?.textContent.trim() === 'Glass')
    ;[...sec.querySelectorAll('.x-segmented button')].find((b) => !b.classList.contains('on'))?.click()
  })
  await wait(300)
  s = await lab()
  const changed = s.doc.current.glass !== savedGlass
  await sectionTool('Glass', '.x-from-button')
  await wait(200)
  await page.evaluate(() => document.querySelector('.x-from-menu button')?.click())
  await wait(300)
  s = await lab()
  check(changed && s.doc.current.glass === savedGlass, 'From… takes an aspect from a saved one')

  // the inbox: a batch Claude writes arrives as the suggestions, "from Claude"
  const caps = ['navy', 'white', 'black']
  const designs = s.doc.suggestions.slice(0, 3).map((g, i) => ({ ...g.design, cap: caps[i] }))
  writeFileSync(join(scratchDir, 'inbox.json'), JSON.stringify({ batches: [{ id: `b${Date.now()}`, title: 'three for the check', by: 'claude', at: new Date().toISOString(), designs }] }))
  await until(() => /from Claude/.test(document.querySelector('.x-suggest header')?.textContent || ''), null, 9000)
  s = await lab()
  check(s.doc.suggestions.length === 3 && /from Claude — three for the check/.test(s.doc.note), 'a batch in the inbox becomes the suggestions, “from Claude”')

  // unsave from the sidebar (its one control)
  const n0 = s.doc.saved.length
  await page.evaluate(() => document.querySelector('.x-side .x-item .x-tool')?.click())
  await wait(500)
  s = await lab()
  check(s.doc.saved.length === n0 - 1 && (scratch('saved.json').items || []).length === n0 - 1, 'Unsave in the sidebar takes it out')

  // the longest name a saved bottle can get still reads whole in the Saved tab (two lines at most)
  await page.evaluate(() => [...document.querySelectorAll('.x-side-tabs button')][0].click())
  await wait(200)
  await page.evaluate(() => [...document.querySelectorAll('.x-side .x-item')].find((x) => /Euro/.test(x.textContent))?.click())
  await wait(300)
  await clickButton('Hazy wheat', '.x-panel')
  await clickButton('Diamond band', '.x-panel')
  await wait(200)
  await press('KeyS')
  await page.evaluate(() => [...document.querySelectorAll('.x-side-tabs button')][1].click())
  await wait(300)
  const longName = await page.evaluate(() => {
    const n = document.querySelector('.x-side .x-item .x-item-name')
    return n ? { text: n.textContent.trim(), whole: n.scrollHeight <= n.clientHeight + 1 } : { text: '', whole: false }
  })
  check(/Euro half-litre · Hazy wheat · Diamond band/.test(longName.text) && longName.whole, `the longest saved name reads whole (“${longName.text}”)`)
  await page.evaluate(() => [...document.querySelectorAll('.x-side-tabs button')][0].click())
  await wait(200)

  // Motion: the buttons play the live bottle (Alone)
  await pickView('Alone')
  let st = await stats()
  await clickButton('Swing', '.x-panel')
  await wait(150)
  let st2 = await stats()
  const turned = Math.abs(st2.target - st.target) * (180 / Math.PI)
  check(turned >= 69 && turned <= 161, `Swing turns the bar 70–160° round (${turned.toFixed(0)}°)`)
  await wait(1500)
  st = await stats()
  await clickButton('Spin', '.x-panel')
  await wait(200)
  st2 = await stats()
  check(Math.abs(st2.engine.angle - st2.target) > 1, 'Spin sets the bottle spinning')
  await wait(2500)
  st = await stats()
  await clickButton('Shake', '.x-panel')
  check(await until((a) => window.__bottle.stats().engine.agitation > a + 0.01, st.engine.agitation, 3000), 'Shake stirs the beer up')
  await clickButton('Walk', '.x-panel')
  await wait(1200)
  st = await stats()
  check(st.walking && (await page.$$eval('.x-panel .b-acts button[aria-pressed="true"]', (b) => b.map((x) => x.textContent.trim()))).includes('Walk'), 'Walk strolls (and shows it’s on)')
  await clickButton('Walk', '.x-panel')
  await wait(300)
  check(!(await stats()).walking, 'and Walk again stops')
  await clickButton('Arrive', '.x-panel')
  await wait(300)
  st = await stats()
  check(st.arrived && Math.abs(st.target) < 1e-6 && (await clickButton('Leave', '.x-panel')), 'Arrive stands the bottle up (then Leave)')
  await wait(300)
  check(!(await stats()).arrived, 'and Leave walks on')
  const setTilt = (v) =>
    page.evaluate((x) => {
      const input = document.querySelector('.x-panel .b-tilt input[type="range"]')
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
      set.call(input, String(x))
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }, v)
  await setTilt(90)
  check(await until(() => window.__bottle.stats().tiltNow > 85, null, 4000), 'Tilt lays the phone flat (the beer follows)')
  await page.screenshot({ path: join(out, 'motion-flat.png') })
  await setTilt(0)
  await until(() => window.__bottle.stats().tiltNow < 2, null, 4000)
  // drag across the stage to swing it
  st = await stats()
  const box = await page.$eval('.x-stage', (e) => {
    const r = e.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  })
  await page.mouse.move(box.x - 60, box.y)
  await page.mouse.down()
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(box.x - 60 + i * 10, box.y)
    await wait(16)
  }
  await page.mouse.up()
  st2 = await stats()
  const dragged = (st2.target - st.target) * (180 / Math.PI)
  check(dragged > 50 && dragged < 70, `dragging across the stage swings the needle (${dragged.toFixed(0)}° for 120 px)`)
  check(await until(() => window.__bottle.stageLit() > 0.02, null, 3000), 'the live bottle is still drawing after all that')

  // each view draws
  await pickView('Alone')
  await wait(600)
  await page.screenshot({ path: join(out, 'view-alone.png') })

  await pickView('In the island')
  const island = await page.evaluate(async () => {
    const phone = document.querySelector('.b-phone')
    const url = phone && getComputedStyle(phone).backgroundImage.replace(/^url\("?|"?\)$/g, '')
    const img = new Image()
    const ok = await new Promise((r) => {
      img.onload = () => r(true)
      img.onerror = () => r(false)
      img.src = url
    })
    return { phone: !!phone, home: ok && img.naturalWidth === 1206 && img.naturalHeight === 2622, canvas: !!document.querySelector('.b-island .b-gl canvas'), w: phone?.getBoundingClientRect().width }
  })
  check(island.phone && island.home && island.w === 402, `In the island: his home screen at true size (${island.w} px wide, home.png ${island.home ? 'loaded' : 'missing'})`)
  check(island.canvas && (await until(() => window.__bottle.stageLit() > 0.02, null, 5000)), 'the live bottle is in the island')
  // every template's bar name and distance fit inside the island (its rounded corners too)
  const fitsIsland = () =>
    page.evaluate(() => {
      const isl = document.querySelector('.b-island')
      const r = isl.getBoundingClientRect()
      const R = parseFloat(getComputedStyle(isl).borderTopLeftRadius)
      const inside = (x, y) => {
        const cx = Math.min(Math.max(x, r.left + R), r.right - R)
        const cy = Math.min(Math.max(y, r.top + R), r.bottom - R)
        return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom && Math.hypot(x - cx, y - cy) <= R
      }
      return [...isl.querySelectorAll('.b-line span')].map((sp) => {
        const b = sp.getBoundingClientRect()
        const y0 = b.top + b.height * 0.2
        const y1 = b.bottom - b.height * 0.2
        const ok = [
          [b.left, y0],
          [b.right, y0],
          [b.left, y1],
          [b.right, y1],
        ].every(([x, y]) => inside(x, y))
        return { text: sp.textContent, ok, size: parseFloat(getComputedStyle(sp).fontSize) }
      })
    })
  const nTemplates = await page.$$eval('.x-side .x-item', (x) => x.length)
  const misfits = []
  for (let i = 0; i < nTemplates; i++) {
    await page.evaluate((j) => document.querySelectorAll('.x-side .x-item')[j].click(), i)
    await wait(250)
    const lines = await fitsIsland()
    for (const l of lines) if (!l.ok) misfits.push(`${l.text} (${l.size}px)`)
    const name = await page.evaluate((j) => document.querySelectorAll('.x-side .x-item .x-item-name')[j].textContent.trim(), i)
    if (/Green longneck/.test(name)) {
      await until(() => !window.__bottle.stats().compiling, null, 10000)
      await wait(500)
      await page.screenshot({ path: join(out, 'view-in-the-island-long-name.png') })
      check(lines.length === 3 && lines.every((l) => l.ok) && lines.some((l) => /Wheat Sheaf/.test(l.text)), `the longest bar name fits its island, whole (${lines.map((l) => l.text).join(' / ')})`)
    }
  }
  check(!misfits.length, `every template’s bar name and distance fit inside the island${misfits.length ? `: ${misfits.join(', ')}` : ''}`)
  await page.evaluate(() => document.querySelectorAll('.x-side .x-item')[0].click())
  await until(() => !window.__bottle.stats().compiling, null, 10000)
  await wait(600)
  await page.screenshot({ path: join(out, 'view-in-the-island.png') })

  await pickView('Every state')
  check(await until(() => window.__bottle.stats().sheetDrawn === 16, null, 20000), 'Every state draws its sixteen stills')
  const sheetDark = await page.evaluate(() => [...document.querySelectorAll('.b-cell canvas')].filter((c) => window.__bottle.lit(c) < 0.01).length)
  check(sheetDark === 0, `none of them blank (${sheetDark})`)
  await wait(300)
  await page.screenshot({ path: join(out, 'view-every-state.png') })

  await pickView('Every bottle')
  const lineupDone = await until(() => {
    const shots = [...document.querySelectorAll('.b-shot')]
    return shots.length > 0 && shots.every((x) => !x.classList.contains('wait') && !x.classList.contains('stale') && x.querySelector('img')?.complete)
  }, null, 60000)
  const lineup = await page.evaluate(() => {
    const shots = [...document.querySelectorAll('.b-shot img')]
    return { n: shots.length, dark: shots.filter((i) => window.__bottle.lit(i) < 0.01).length, names: [...document.querySelectorAll('.b-bottle figcaption')].map((f) => f.textContent.trim()) }
  })
  check(lineupDone && lineup.n === nTemplates && lineup.dark === 0, `Every bottle draws the look on all ${lineup.n} bottles (${lineup.dark} blank)`)
  await wait(300)
  await page.screenshot({ path: join(out, 'view-every-bottle.png') })

  // the Motion buttons wait for a live view
  check(await page.$$eval('.x-panel .b-acts button', (b) => b.length > 0 && b.every((x) => x.disabled)), 'the Motion buttons rest while no live bottle shows')
  await pickView('Alone')

  // no word cut off: nothing overflows its box, nothing ellipsized, no clamp hiding a line
  const clipped = await page.evaluate(() => {
    const bad = []
    const sel = '.x-shell button, .x-shell .x-label, .x-shell .x-value, .x-item-name, .x-shell h1, .x-shell h3, .x-shell h4, .x-main-foot strong, .x-title span, .x-muted, figcaption, .b-rose-mid *, .b-line span, .x-toggle span, .b-cap-name'
    for (const el of document.querySelectorAll(sel)) {
      if (!el.offsetParent || !el.textContent.trim()) continue
      const cs = getComputedStyle(el)
      if (cs.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) bad.push(el.textContent.trim().slice(0, 40))
      else if (cs.webkitLineClamp !== 'none' && el.scrollHeight > el.clientHeight + 1) bad.push(el.textContent.trim().slice(0, 40))
    }
    return bad
  })
  check(!clipped.length, `no word is cut off anywhere${clipped.length ? `: ${clipped.join(' | ')}` : ''}`)

  // no orange in the lab's own colours (text, fills, borders)
  const orange = await page.evaluate(() => {
    const hits = []
    for (const el of document.querySelectorAll('.x-shell *')) {
      if (el.tagName === 'IMG' || el.tagName === 'CANVAS') continue
      const cs = getComputedStyle(el)
      for (const c of [cs.color, cs.backgroundColor, cs.borderTopColor]) {
        const m = c.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/)
        if (m && (m[4] === undefined || Number(m[4]) > 0.2)) hits.push([+m[1], +m[2], +m[3], el.className])
      }
    }
    return hits
  })
  const oranges = orange.filter((c) => isOrange(c))
  check(!oranges.length, `no orange in the lab’s colours${oranges.length ? `: ${oranges.slice(0, 3).map((c) => c.join()).join(' | ')}` : ''}`)
  check(!errors.length, `no errors on the page${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`)
} finally {
  await browser.close()
  await server.close()
}
const after = HIS.map(print)
check(before.join() === after.join(), 'David’s files (data/saved.json, data/state.json) are untouched')
console.log(`\n${fails ? `${fails} failed` : 'all passed'} · screenshots in ${out}`)
process.exit(fails ? 1 : 0)
