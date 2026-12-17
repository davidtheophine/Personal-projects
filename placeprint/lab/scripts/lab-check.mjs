// A lab, driven headless on scratch files and checked. It starts its own dev server and closes it
// when it's done (nothing is left running), and it never touches David's files: his saved and state
// files are fingerprinted before and after. It knows nothing about the asset: what it needs (the
// aspects, the views) it reads from the lab itself (window.__lab.adapter).
//
//   npm run check                       every lab in the app
//   node scripts/lab-check.mjs --lab lab [--out /tmp/lab-check]
//   CHROME=/path/to/chrome npm run check
//
// It checks the layout (templates and saved, the asset, suggestions big enough to read, a folder
// per aspect), the shell (Copy (C), a card on hover and a line under each control with ?, H hiding
// every panel, a panel hidden and brought back, the dock if there is one, a picker's list, folder
// summaries), picking a template and a suggestion (the strip runs from near to further, with no
// Near | Further and no brief beside it), More (V), locks, Save (S) and unsave, undo, rename,
// From…, that keys don't fire while typing, that a batch in the inbox arrives as the suggestions
// "from Claude" (a long one whole, scrolling), that DialKit's own controls (colour, images and an
// upload, the pad, a motion and Play) open beside their panel and change the design, that every
// view draws (not blank) with no orange in it, that no text is cut off (in the shell, or off an
// SVG asset), that nothing on the page throws, and that it fetches nothing from the web. A lab
// whose adapter turns its suggestions off (suggestions: false) is checked for no row and a V that
// does nothing, its locks through a template switch, and Claude's batch arriving (and going when
// it's hidden).
//
// Placeprint's own, on top (the template's check is otherwise as it came): no word of the record
// anywhere in the lab; no smoothstep in the shaders runs backwards (edge0 > edge1 is undefined, and
// on iPhone GPUs it draws garbage); typing fast keeps every letter; on Strands and a contour poster,
// with a very long name typed in, every view draws its prints and no line of type runs off one; an explain
// id may name its treatment (`strands.ink`: the design's key is its last part); and the lab may
// fetch its data (the ground, the weather and place names), nothing else from the web.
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
// the app's labs: the page, and the folder its files live under ('' for a lone lab: data/, .lab/).
// Sibling labs each name theirs (vite.config.js labFiles({ labs }), <html data-lab="…">), e.g.
//   patterns: { page: 'rig.html', dir: 'patterns' },  looks: { page: 'index.html', dir: 'looks' }
// (pending: true skips one that isn't built yet, unless it's asked for with --lab.)
const LABS = {
  lab: { page: 'index.html', dir: '' },
}
const only = arg('lab', '')
const outRoot = arg('out', '/tmp/lab-check')

let fails = 0
const check = (ok, what) => {
  if (!ok) fails++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`)
}

// the shaders: a smoothstep whose first edge is above its second is undefined (fine in browsers,
// garbage on iPhone GPUs): write 1.0 - smoothstep(a, b, x) instead
{
  const src = readFileSync(join(root, 'src/render/shaders.js'), 'utf8')
  const num = String.raw`\s*(-?\d*\.?\d+)\s*`
  const backwards = [...src.matchAll(new RegExp(`smoothstep\\(${num},${num},`, 'g'))].filter((m) => Number(m[1]) > Number(m[2]))
  check(backwards.length === 0, `no smoothstep in the shaders runs backwards${backwards.length ? `: ${backwards.map((m) => m[0]).join(' · ')}` : ''}`)
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
// the lines of type that run off their svg: each line's ink (its letters, as the canvas draws them,
// in the svg's own units, through its transform), against the svg's viewBox (else its size). Not
// the em box: a big line's em box rises past the page while its caps sit on the margin. A line with
// tspans is measured by its em box. closeUps: skip an svg showing part of its asset (a viewBox
// narrower than `full`), whose lines may run past it. → { n, where: ['text: side by', …] }
const inkOff = (page, sel, closeUps = 0) =>
  page.evaluate(
    (sel, full) => {
      const ctx = document.createElement('canvas').getContext('2d')
      const out = { n: 0, where: [] }
      for (const svg of document.querySelectorAll(sel)) {
        const vb = svg.viewBox && svg.viewBox.baseVal
        if (full && vb && vb.width && vb.width < full) continue
        const r = svg.getBoundingClientRect()
        const box = vb && vb.width ? { x0: vb.x, y0: vb.y, x1: vb.x + vb.width, y1: vb.y + vb.height } : { x0: 0, y0: 0, x1: r.width, y1: r.height }
        for (const t of svg.querySelectorAll('text')) {
          if (!t.textContent.trim()) continue
          let b
          if (t.children.length) {
            const e = t.getBBox()
            b = { x0: e.x, x1: e.x + e.width, top: e.y, bottom: e.y + e.height }
          } else {
            const cs = getComputedStyle(t)
            const size = parseFloat(cs.fontSize)
            ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${size}px ${cs.fontFamily}`
            ctx.letterSpacing = `${parseFloat(cs.letterSpacing) || 0}px`
            const m = ctx.measureText(t.textContent)
            const x = t.x.baseVal.length ? t.x.baseVal[0].value : 0
            const y = t.y.baseVal.length ? t.y.baseVal[0].value : 0
            const start = cs.textAnchor === 'end' ? x - m.width : cs.textAnchor === 'middle' ? x - m.width / 2 : x
            b = { x0: start - m.actualBoundingBoxLeft, x1: start + m.actualBoundingBoxRight, top: y - m.actualBoundingBoxAscent, bottom: y + m.actualBoundingBoxDescent }
          }
          const tf = t.transform.baseVal.consolidate()
          if (tf) {
            const M = tf.matrix
            const ps = [[b.x0, b.top], [b.x1, b.top], [b.x0, b.bottom], [b.x1, b.bottom]].map(([px, py]) => [M.a * px + M.c * py + M.e, M.b * px + M.d * py + M.f])
            b = { x0: Math.min(...ps.map((q) => q[0])), x1: Math.max(...ps.map((q) => q[0])), top: Math.min(...ps.map((q) => q[1])), bottom: Math.max(...ps.map((q) => q[1])) }
          }
          const sides = [b.x0 < box.x0 - 0.5 && 'left', b.x1 > box.x1 + 0.5 && 'right', b.top < box.y0 - 0.5 && 'top', b.bottom > box.y1 + 0.5 && 'bottom'].filter(Boolean)
          if (!sides.length) continue
          out.n++
          if (out.where.length < 4) out.where.push(`“${t.textContent.trim().slice(0, 24)}”: ${sides.join(', ')}`)
        }
      }
      return out
    },
    sel,
    closeUps,
  )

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
  const hosts = new Set() // every host the page asks for anything: only the lab's own server
  page.on('request', (r) => /^https?:/.test(r.url()) && hosts.add(new URL(r.url()).host))
  await page.goto(`${base}${cfg.page}?scratch`, { waitUntil: 'load' })
  await page.waitForSelector('.x-shell', { timeout: 60000 })
  await page.waitForFunction(() => window.__lab && window.__lab.adapter, { timeout: 30000 })
  await wait(1500)
  const A = await page.evaluate(() => window.__lab.adapter)
  const lab = () => page.evaluate(() => ({ doc: window.__lab.doc(), locks: window.__lab.locks(), tab: window.__lab.tab(), view: window.__lab.view(), layout: window.__lab.layout() }))
  const templateOf = (d) => page.evaluate((x) => window.__lab.templateOf(x), d)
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
  if (auto) {
    // big enough to read: never under two thirds of the strip's height, and none cut off by it
    const tiles = await page.evaluate(() => {
      const row = document.querySelector('.x-suggest-row')
      const r = row.getBoundingClientRect()
      const t = [...row.querySelectorAll('button')].map((b) => b.getBoundingClientRect())
      return { min: Math.min(...t.map((b) => b.height)), inside: t.every((b) => b.left >= r.left - 0.5 && b.right <= r.right + 0.5) }
    })
    check(tiles.min >= 47 && tiles.inside, `the suggestions are big enough to read (${shape.suggestions} of them, ${Math.round(tiles.min)}px tall or more, none cut off)`)
  }
  check(A.aspects.every((a) => shape.sections.includes(a.label)), `a section per aspect (${shape.sections.join(', ')})`)
  check(shape.save === 'Save', 'Save at the top of the controls')
  // the record is gone: no word of it anywhere in the lab (its text, hover titles or options)
  {
    const said = await page.evaluate(() => {
      const text = [document.body.innerText, ...[...document.querySelectorAll('[title]')].map((e) => e.getAttribute('title')), ...[...document.querySelectorAll('option')].map((o) => o.textContent)].join(' ')
      return (text.match(/groove|vinyl|record|sleeve/gi) || []).join(', ')
    })
    check(!said, `no record anywhere in the lab: no groove, vinyl, record or sleeve${said ? ` (${said})` : ''}`)
  }
  await page.screenshot({ path: join(out, 'lab.png') })

  // --- the shell ---
  // Copy (C): the name and every setting, as text for Claude
  await page.evaluate(() => {
    window.__copied = null
    navigator.clipboard.writeText = (t) => ((window.__copied = t), Promise.resolve())
  })
  await press('KeyC')
  await wait(200)
  {
    const copied = await page.evaluate(() => window.__copied)
    const cur = (await lab()).doc.current
    const json = copied ? copied.slice(copied.indexOf('{')) : ''
    let same = false
    try {
      same = JSON.stringify(JSON.parse(json)) === JSON.stringify(cur)
    } catch {}
    check(!!copied && copied.startsWith(A.name) && same, 'C copies the name and every setting (JSON) for Claude')
    check((await page.$eval('.x-copy', (b) => b.textContent.trim())) === 'Copied', 'Copy says Copied for a moment')
  }

  // a card on hover for a control with an explanation; ? puts a line under each control
  const explained = await page.$('.x-float.right .dk-folder.open [data-explain]')
  if (explained) {
    await explained.hover()
    await page.waitForSelector('.dk-card', { timeout: 3000 }).catch(() => {})
    const card = await page.evaluate(() => document.querySelector('.dk-card h4')?.textContent.trim() || '')
    check(card.length > 0, `hovering a control shows its card (“${card}”)`)
    await page.screenshot({ path: join(out, 'card.png') })
    await page.mouse.move(720, 450)
    await wait(300)
    check(!(await page.$('.dk-card')), 'and the card goes when the pointer leaves')
  } else check(false, 'no control has an explanation (the adapter’s explain table, by control key)')
  const help = '.x-ctl-head .x-icon[aria-pressed]'
  await page.click(help)
  await wait(350)
  const lines = await page.$$eval('.x-float.right .dk-line', (x) => x.length)
  check(lines > 0, `? puts a line under the controls (${lines})`)
  await page.screenshot({ path: join(out, 'lines.png') })
  await page.click(help)
  await wait(300)
  check((await page.$$eval('.x-float.right .dk-line', (x) => x.length)) === 0, 'and ? again takes them away')

  // the folders: each says in a few words what it holds, shut or open; a title shuts and opens it
  const sums = await page.$$eval('.x-float.right .dk-folder', (fs) => fs.map((f) => ({ t: f.querySelector('h3')?.textContent.trim(), sum: f.querySelector('.dk-folder-sum')?.textContent.trim() || '' })))
  check(sums.every((f) => f.sum), `every folder has a summary${sums.some((f) => !f.sum) ? ` (none: ${sums.filter((f) => !f.sum).map((f) => f.t).join(', ')})` : ''}`)
  {
    const first = A.aspects[0].label
    const toggle = (t) => page.evaluate((x) => [...document.querySelectorAll('.x-float.right .dk-folder')].find((f) => f.querySelector('h3')?.textContent.trim() === x)?.querySelector('.dk-folder-toggle').click(), t)
    const isOpen = (t) => page.evaluate((x) => [...document.querySelectorAll('.x-float.right .dk-folder')].find((f) => f.querySelector('h3')?.textContent.trim() === x)?.classList.contains('open'), t)
    const was = await isOpen(first)
    await toggle(first)
    await wait(350)
    const now = await isOpen(first)
    await toggle(first)
    await wait(350)
    check(now === !was && (await isOpen(first)) === was, `a folder’s title shuts and opens it (${first})`)
  }

  // a picker opens its list, and a choice in it changes the design
  const picker = await page.$('.x-float.right .dk-folder.open .dk-pick')
  if (picker) {
    const before = JSON.stringify((await lab()).doc.current)
    await picker.click()
    await wait(250)
    const n = await page.$$eval('.dk-menu button', (x) => x.length)
    check(n >= 2, `a picker opens its list (${n} choices)`)
    await page.screenshot({ path: join(out, 'menu.png') })
    await page.evaluate(() => [...document.querySelectorAll('.dk-menu button')].find((b) => !b.classList.contains('on'))?.click())
    await wait(300)
    check(JSON.stringify((await lab()).doc.current) !== before && !(await page.$('.dk-menu')), 'a choice in it changes the design, and the list closes')
    await page.keyboard.down('Meta')
    await page.keyboard.press('KeyZ')
    await page.keyboard.up('Meta')
    await wait(250)
  }

  // H: every panel away (the asset alone), and back
  await press('KeyH')
  await wait(500)
  {
    const bare = await page.evaluate(() => ({ bare: !!document.querySelector('.x-floating.bare'), shown: [...document.querySelectorAll('.x-float')].filter((f) => getComputedStyle(f).opacity !== '0').length }))
    check(bare.bare && bare.shown === 0, `H hides every panel (${bare.shown} still showing)`)
    await page.screenshot({ path: join(out, 'bare.png') })
  }
  await press('KeyH')
  await wait(500)
  check(!(await page.$('.x-floating.bare')), 'H again brings them back')

  // a panel hidden on its own leaves a button to bring it back
  await page.click('.x-float.left .x-float-tools .x-icon:last-child')
  await wait(450)
  {
    const shut = await page.evaluate(() => ({ lib: document.querySelector('.x-float.left')?.classList.contains('shut'), reopen: !document.querySelector('.x-reopen.left')?.classList.contains('gone') }))
    check(shut.lib && shut.reopen, 'hiding the library leaves a button to bring it back')
    await page.screenshot({ path: join(out, 'library-hidden.png') })
    await page.click('.x-reopen.left')
    await wait(450)
    check(!(await page.evaluate(() => document.querySelector('.x-float.left')?.classList.contains('shut'))), 'and the button brings it back')
  }
  if (A.dock) {
    await page.click('.x-dock-hide')
    await wait(450)
    const hidden = await page.evaluate(() => document.querySelector('.x-float.bottom')?.classList.contains('shut') && !document.querySelector('.x-reopen.bottom')?.classList.contains('gone'))
    await page.click('.x-reopen.bottom')
    await wait(450)
    check(hidden && !(await page.evaluate(() => document.querySelector('.x-float.bottom')?.classList.contains('shut'))), 'the dock hides, and comes back')
  }

  // a template, then a suggestion (the row stays)
  const kind0 = await templateOf((await lab()).doc.current)
  await page.evaluate(() => [...document.querySelectorAll('.x-side .x-item')][1].click())
  await wait(400)
  let s = await lab()
  const kind1 = await templateOf(s.doc.current)
  check(kind1 !== kind0, `picking a template puts it in the middle (${kind0} → ${kind1})`)
  if (auto) {
    const rowIds = s.doc.suggestions.map((g) => g.id).join()
    const picked = await page.evaluate(() => {
      const b = document.querySelectorAll('.x-suggest-row button')[2]
      b.click()
      return b.dataset.id
    })
    await wait(300)
    s = await lab()
    check(JSON.stringify(s.doc.current) === JSON.stringify(s.doc.suggestions.find((g) => g.id === picked)?.design), 'clicking a suggestion tries it')
    check(s.doc.suggestions.map((g) => g.id).join() === rowIds, 'and the row stays')
    // what the strip shows of them (as many as fit at a size that reads), in its order
    const shown = (await page.evaluate(() => [...document.querySelectorAll('.x-suggest-row button')].map((b) => b.dataset.id))).map((id) => s.doc.suggestions.find((g) => g.id === id))
    const kinds = await page.evaluate((list) => list.map((g) => window.__lab.templateOf(g.design)), shown)
    if (!A.ownSuggest) {
      check(kinds[0] === kind1, 'the strip starts near: its first suggestion keeps the template')
      check(shape.templates < 2 || kinds.some((k) => k !== kind1), 'and runs further: some come from other templates')
    }
    const extras = await page.evaluate(() => ({ mode: /Near|Further/.test(document.querySelector('.x-suggest')?.textContent || ''), brief: /Brief/.test(document.querySelector('.x-float.left')?.textContent || '') || !!document.querySelector('.x-float.left textarea') }))
    check(!extras.mode && !extras.brief, 'no Near | Further on the strip, and no brief in the library')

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

  // a words row: S and V type there too, and Enter is done (no new line)
  const textFolder = await page.evaluate(() => {
    const ta = document.querySelector('.x-float.right .dk-text textarea')
    const f = ta && ta.closest('.dk-folder')
    if (f && f.classList.contains('shut')) f.querySelector('.dk-folder-toggle').click()
    return f ? f.querySelector('h3')?.textContent.trim() : null
  })
  if (textFolder) {
    await wait(400)
    const n = (await lab()).doc.saved.length
    await page.focus('.x-float.right .dk-text textarea')
    await page.keyboard.press('End')
    await page.keyboard.type(' s v')
    await wait(250)
    await page.keyboard.press('Enter')
    await wait(250)
    const t = await page.evaluate(() => {
      const ta = document.querySelector('.x-float.right .dk-text textarea')
      return { value: ta.value, focused: document.activeElement === ta }
    })
    check((await lab()).doc.saved.length === n && /s v$/.test(t.value), `S and V type in a words row (${textFolder})`)
    check(!t.focused && !/\n/.test(t.value), 'and Enter is done there (no new line)')
  }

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

  // DialKit's own controls (src/explorer/dialkit.jsx), each that the adapter uses: it opens beside
  // its panel, on screen, and changes the design. Images first: a control shown only once there's
  // one (when) shows after.
  {
    const KIT = ['image', 'color', 'pad', 'motion']
    const kit = A.aspects
      .flatMap((a) => (a.controls || []).filter((c) => KIT.includes(c.type)).map((c) => ({ ...c, folder: a.label })))
      .sort((a, b) => KIT.indexOf(a.type) - KIT.indexOf(b.type))
    const value = async (key) => (await lab()).doc.current[key]
    const open = (folder) =>
      page.evaluate((t) => {
        const sec = [...document.querySelectorAll('.x-section')].find((x) => x.querySelector('h3')?.textContent.trim() === t)
        if (sec && sec.classList.contains('shut')) sec.querySelector('.dk-folder-toggle')?.click()
      }, folder)
    const into = (key) => page.evaluate((k) => document.querySelector(`[data-control="${k}"]`)?.scrollIntoView({ block: 'center' }), key)
    // the popover: beside the panel its row is in (not over it), and all of it on screen
    const pop = () =>
      page.evaluate(() => {
        const p = document.querySelector('.dkx-pop')
        if (!p) return null
        const r = p.getBoundingClientRect()
        const row = document.querySelector('[aria-haspopup="dialog"][aria-expanded="true"]')
        const f = (row?.closest('.x-float') || document.body).getBoundingClientRect()
        return { beside: r.right <= f.left + 1 || r.left >= f.right - 1, onScreen: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && r.height > 40 }
      })
    const clickIn = async (sel, fx, fy) => {
      const el = await page.$(sel)
      const b = el && (await el.boundingBox())
      if (!b) return false
      await page.mouse.click(b.x + b.width * fx, b.y + b.height * fy)
      await wait(300)
      return true
    }
    for (const c of kit) {
      await open(c.folder)
      await wait(350)
      await into(c.key)
      await wait(250)
      const shown = !!(await page.$(`[data-control="${c.key}"]`))
      if (!shown) {
        check(!c.when, `${c.folder}: ${c.label} (${c.type}) shows`)
        continue
      }
      const before = JSON.stringify(await value(c.key))
      if (c.type === 'image') {
        await page.click(`[data-control="${c.key}"] button`)
        await wait(600)
        const tiles = await page.$$('.dkx-pop .dialkit-image-option')
        const where = await pop()
        check(tiles.length >= 2 && where?.beside && where?.onScreen, `${c.folder}: ${c.label} opens DialKit’s images beside the panel (${tiles.length})`)
        const free = await page.$('.dkx-pop .dialkit-image-option[aria-pressed="false"]')
        if (free) await free.click()
        await wait(400)
        const picked = await value(c.key)
        check(JSON.stringify(picked) !== before && !String(picked).startsWith('data:'), `and a tile picks one (${String(picked).slice(0, 24)})`)
        await page.screenshot({ path: join(out, `kit-${c.key}.png`) })
        // your own: a big drawing, uploaded, is kept small
        const png = await page.evaluate(() => {
          const cv = Object.assign(document.createElement('canvas'), { width: 1600, height: 1000 })
          const g = cv.getContext('2d')
          g.fillStyle = '#fff'
          g.fillRect(0, 0, 1600, 1000)
          g.fillStyle = '#111'
          g.beginPath()
          g.arc(800, 500, 380, 0, Math.PI * 2)
          g.fill()
          g.fillStyle = '#fff'
          g.fillRect(560, 440, 480, 120)
          return cv.toDataURL('image/png').split(',')[1]
        })
        mkdirSync(scratchDir, { recursive: true })
        const file = join(scratchDir, 'upload-check.png')
        writeFileSync(file, Buffer.from(png, 'base64'))
        const input = await page.$('.dkx-pop .dialkit-image-file')
        if (input) await input.uploadFile(file)
        await wait(1500)
        const up = String(await value(c.key))
        check(up.startsWith('data:image/') && up.length < 400000, `an upload is kept, made small (${Math.round(up.length / 1024)} KB of a ${Math.round(png.length / 1024)} KB file)`)
        const tilesAfter = await page.$$eval('.dkx-pop .dialkit-image-option', (x) => x.length)
        check(tilesAfter === tiles.length + 1, `and the picker shows it once (${tilesAfter} tiles)`)
        await press('Escape')
        check(!(await page.$('.dkx-pop')), 'Escape shuts the picker')
        // Copy names the upload, rather than pasting its data
        await press('KeyC')
        await wait(200)
        const copied = await page.evaluate(() => window.__copied || '')
        check(!/base64/.test(copied) && /an uploaded image/.test(copied), 'Copy names an uploaded image (no data in the text)')
      } else if (c.type === 'color') {
        await page.click(`[data-control="${c.key}"] button`)
        await wait(600)
        const where = await pop()
        check(!!(await page.$('.dkx-pop .dialkit-color-popover')) && where?.beside && where?.onScreen, `${c.folder}: ${c.label} opens DialKit’s colour picker beside the panel`)
        await clickIn('.dkx-pop .dialkit-color-plane', 0.3, 0.35)
        const a = await value(c.key)
        check(JSON.stringify(a) !== before, `a click on its plane changes the colour (${before} → ${JSON.stringify(a)})`)
        await clickIn('.dkx-pop .dialkit-color-format:nth-of-type(2)', 0.5, 0.5)
        const ok = String(await value(c.key))
        check(/^oklch\(/.test(ok), `OKLCH keeps it as OKLCH (${ok})`)
        await page.screenshot({ path: join(out, `kit-${c.key}.png`) })
        await press('Escape')
        check(!(await page.$('.dkx-pop')), 'Escape shuts it')
      } else if (c.type === 'pad') {
        const el = await page.$(`[data-control="${c.key}"] .dialkit-pad-surface`)
        const b = el && (await el.boundingBox())
        if (b) {
          await page.mouse.move(b.x + b.width * 0.5, b.y + b.height * 0.5)
          await page.mouse.down()
          await page.mouse.move(b.x + b.width * 0.35, b.y + b.height * 0.4, { steps: 4 })
          await page.mouse.move(b.x + b.width * 0.22, b.y + b.height * 0.25, { steps: 6 })
          await page.mouse.up()
          await wait(300)
        }
        const v = await value(c.key)
        check(!!b && JSON.stringify(v) !== before && v.x < 0 && v.y > 0, `${c.folder}: dragging ${c.label}’s point moves it, up and left (${JSON.stringify(v)})`)
        await page.screenshot({ path: join(out, `kit-${c.key}.png`) })
      } else if (c.type === 'motion') {
        const seg = (label) =>
          page.evaluate(
            (k, l) => {
              const b = [...document.querySelectorAll(`[data-control="${k}"] .dk-seg button`)].find((x) => x.textContent.trim() === l)
              b?.click()
              return !!b
            },
            c.key,
            label,
          )
        await seg('Physics')
        await wait(300)
        const ph = await value(c.key)
        await seg('Ease')
        await wait(300)
        const ea = await value(c.key)
        await seg('Time')
        await wait(300)
        const ti = await value(c.key)
        check(ph?.stiffness !== undefined && ea?.type === 'easing' && JSON.stringify(ti) === before, `${c.folder}: ${c.label}’s type is a spring by physics, an ease, or back to the spring by time as it was`)
        // Play: something on the stage moves
        await wait(1200)
        const moved = await page.evaluate(async (k) => {
          const look = () => [...document.querySelectorAll('.x-stage-art *')].slice(0, 400).map((e) => getComputedStyle(e).transform).join('|')
          const a = look()
          document.querySelector(`[data-control="${k}"] .dkx-play`)?.click()
          await new Promise((r) => setTimeout(r, 120))
          const b = look()
          await new Promise((r) => setTimeout(r, 1500))
          const z = look()
          return { during: a !== b, settles: a === z }
        }, c.key)
        check(moved.during && moved.settles, `Play moves the asset, and it comes to rest where it was (${JSON.stringify(moved)})`)
        await page.screenshot({ path: join(out, `kit-${c.key}.png`) })
      }
    }
    // a colour row's swatch: DialKit's picker, beside the panel; a click outside shuts it
    // (Placeprint's folders draw their own rows, so the row is found on the page)
    if (await page.$('.x-float.right .dk-colour-now')) {
      await page.evaluate(() => document.querySelector('.x-float.right .dk-colour-now').scrollIntoView({ block: 'center' }))
      await wait(250)
      // (an explain id may name its treatment, `strands.ink`: the design's key is its last part)
      const key = await page.evaluate(() => (document.querySelector('.x-float.right .dk-colour-now').closest('[data-control]')?.dataset.control || '').split('.').pop())
      const before = key ? JSON.stringify(await value(key)) : ''
      await page.click('.x-float.right .dk-colour-now')
      await wait(700)
      const where = await pop()
      check(!!(await page.$('.dkx-pop .dialkit-color-popover')) && where?.beside && where?.onScreen, 'a colour row’s swatch opens DialKit’s picker beside the panel')
      await clickIn('.dkx-pop .dialkit-color-plane', 0.7, 0.2)
      if (key) check(JSON.stringify(await value(key)) !== before, `and its colour becomes the one picked (${key})`)
      await page.screenshot({ path: join(out, 'kit-any-colour.png') })
      const t = await (await page.$('.x-float.right .x-name'))?.boundingBox()
      if (t) await page.mouse.click(t.x + 8, t.y + t.height / 2)
      await wait(300)
      check(!(await page.$('.dkx-pop')), 'a click outside shuts it')
      await page.keyboard.down('Meta')
      await press('KeyZ')
      await page.keyboard.up('Meta')
    }
  }

  // the controls that show instead of list (src/explorer/pickers.jsx), and DialKit's keys
  {
    const cur = async () => JSON.stringify((await lab()).doc.current)
    const peekNow = () => page.evaluate(() => window.__lab.peek())
    const away = async () => {
      const b = await (await page.$('.x-viewbar-pill'))?.boundingBox()
      if (b) await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
      await wait(350)
    }
    const undo = async () => {
      await page.keyboard.down('Meta')
      await press('KeyZ')
      await page.keyboard.up('Meta')
    }
    // undo until the design is as it was (changes less than 400 ms apart are one step)
    const back = async (to) => {
      for (let i = 0; i < 6 && (await cur()) !== to; i++) await undo()
      check((await cur()) === to, 'and undo puts it back')
    }
    // every folder open, so each control is there to find
    await page.evaluate(() => document.querySelectorAll('.x-float.right .dk-folder.shut .dk-folder-toggle').forEach((b) => b.click()))
    await wait(600)

    // a strip of the asset: every tile in view drawn; resting on one shows it on the stage and keeps
    // nothing; leaving the strip puts the design back; a click picks it; See them all
    const strip = await page.evaluateHandle(() => [...document.querySelectorAll('.x-float.right .dk-strip')].find((s) => s.querySelector('.dk-tile-art') && s.querySelector('.dk-tile:not(.on)')) || null)
    if (await strip.evaluate((s) => !!s)) {
      await strip.evaluate((s) => s.scrollIntoView({ block: 'center' }))
      await wait(1200)
      const drew = await strip.evaluate((s) => {
        const r = s.getBoundingClientRect()
        const seen = [...s.querySelectorAll('.dk-tile')].filter((t) => {
          const b = t.getBoundingClientRect()
          return b.right > r.left + 2 && b.left < r.right - 2
        })
        return { seen: seen.length, drawn: seen.filter((t) => t.querySelector('.dk-tile-art > *')).length }
      })
      check(drew.seen >= 2 && drew.drawn === drew.seen, `a strip draws the asset in every tile in view (${drew.drawn} of ${drew.seen})`)
      const before = await cur()
      const tile = await strip.evaluateHandle((s) => {
        const r = s.getBoundingClientRect()
        return [...s.querySelectorAll('.dk-tile:not(.on)')].find((t) => {
          const b = t.getBoundingClientRect()
          return b.left >= r.left && b.right <= r.right
        })
      })
      await tile.hover()
      await wait(500)
      const peeked = await peekNow()
      check(!!peeked && JSON.stringify(peeked) !== before && (await cur()) === before, 'resting on a tile shows it on the stage, and keeps nothing')
      await page.screenshot({ path: join(out, 'peek.png') })
      // the design changing under a resting pointer (a key, Undo) shows what changed, not the tile
      // redrawn under the pointer (the browser hovers it again, but the pointer hasn't moved)
      const other = await page.evaluate(() => {
        const t = [...document.querySelectorAll('.x-side .x-item')].find((x) => !x.classList.contains('on'))
        return t ? [...document.querySelectorAll('.x-side .x-item')].indexOf(t) : -1
      })
      if (other >= 0) {
        await page.evaluate((j) => [...document.querySelectorAll('.x-side .x-item')][j].click(), other)
        await wait(900)
        check(!(await peekNow()), 'the design changing under a resting pointer doesn’t peek the tile under it')
        await page.keyboard.down('Meta')
        await page.keyboard.press('KeyZ')
        await page.keyboard.up('Meta')
        await wait(600)
      }
      await away()
      check(!(await peekNow()) && (await cur()) === before, 'and leaving the strip puts the design back')
      await tile.click()
      await wait(400)
      const picked = await cur()
      check(picked !== before, 'a click on a tile picks it')
      await away()
      check(!(await peekNow()) && (await cur()) === picked, 'and it stays when the pointer leaves')
      const all = await strip.evaluateHandle((s) => s.closest('.dk-stripgroup')?.querySelector('.dk-icon[aria-pressed]') || null)
      if (await all.evaluate((b) => !!b)) {
        await all.click()
        await wait(400)
        check(await strip.evaluate((s) => s.classList.contains('all')), 'See them all opens the strip into a grid')
        await page.screenshot({ path: join(out, 'strip-all.png') })
        await all.click()
        await wait(300)
      }
      await back(before)
    }

    // a position grid: a click on a cell puts it there; a click on the one that's on takes it out
    const spot = await page.$('.x-float.right .dk-spot')
    if (spot) {
      await spot.evaluate((s) => s.scrollIntoView({ block: 'center' }))
      await wait(300)
      const before = await cur()
      await (await spot.$('.dk-spot-cell:not(.empty):not(.on)')).click()
      await wait(350)
      check((await cur()) !== before && !!(await spot.$('.dk-spot-cell.on')), 'a position grid puts it in the cell clicked')
      const offable = await spot.evaluate((s) => !!s.closest('.dk-spotgroup')?.querySelector('.dk-spot-words .dk-chip-btn'))
      if (offable) {
        await (await spot.$('.dk-spot-cell.on')).click()
        await wait(350)
        check(!(await spot.$('.dk-spot-cell.on')), 'and a click on the one that’s on takes it out')
      }
      await page.screenshot({ path: join(out, 'spot.png') })
      await away()
      await back(before)
    }

    // ordered stops: a click on one picks it
    const steps = await page.$('.x-float.right .dk-steps:not([aria-disabled])')
    if (steps) {
      await steps.evaluate((s) => s.scrollIntoView({ block: 'center' }))
      await wait(250)
      const b = await steps.boundingBox()
      const n = await steps.evaluate((s) => s.querySelectorAll('.dk-steps-stop').length)
      const now = await steps.evaluate((s) => Number(s.getAttribute('aria-valuenow')))
      const to = now === n - 1 ? 0 : n - 1
      const before = await cur()
      await page.mouse.click(b.x + ((to + 0.5) / n) * b.width, b.y + b.height / 2)
      await wait(350)
      const got = await steps.evaluate((s) => Number(s.getAttribute('aria-valuenow')))
      check(got === to, `ordered stops: a click picks the stop (${now} → ${got})`)
      await back(before)
    }

    // DialKit's switch (Off | On): its key, the pill on its label, flips it
    const sw = await page.evaluate(() => {
      const row = [...document.querySelectorAll('.x-float.right .dk-segrow')].find((r) => r.querySelector('.dk-key') && /^(Off|On)$/.test(r.querySelector('.dk-seg button.on')?.textContent.trim() || ''))
      return row ? { key: row.querySelector('.dk-key').textContent.trim(), on: row.querySelector('.dk-seg button.on').textContent.trim(), label: row.querySelector('.dk-label').firstChild.textContent } : null
    })
    if (sw) {
      await page.evaluate(() => document.activeElement && document.activeElement.blur())
      await press(`Key${sw.key}`)
      const now = await page.evaluate((l) => [...document.querySelectorAll('.x-float.right .dk-segrow')].find((r) => r.querySelector('.dk-label')?.firstChild?.textContent === l)?.querySelector('.dk-seg button.on')?.textContent.trim(), sw.label)
      check(!!now && now !== sw.on, `a switch’s key flips it (${sw.label}: ${sw.on} → ${now}, with ${sw.key})`)
      await press(`Key${sw.key}`)
    }

    // a dial's key: hold it and scroll (anywhere), and the dial moves a step a notch
    const dial = await page.evaluate(() => {
      const d = [...document.querySelectorAll('.x-float.right .dk-dial')].find((x) => x.querySelector('.dk-key'))
      return d ? { key: d.querySelector('.dk-key').textContent.trim().split('+')[0], label: d.getAttribute('aria-label'), v: d.getAttribute('aria-valuenow'), top: d.getAttribute('aria-valuenow') === d.getAttribute('aria-valuemax') } : null
    })
    if (dial) {
      const before = await cur()
      const b = await (await page.$('.x-stage')).boundingBox()
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
      await page.keyboard.down(`Key${dial.key}`)
      await wait(80)
      for (let i = 0; i < 3; i++) {
        await page.mouse.wheel({ deltaY: dial.top ? 120 : -120 })
        await wait(80)
      }
      await page.keyboard.up(`Key${dial.key}`)
      await wait(300)
      const v = await page.evaluate((l) => [...document.querySelectorAll('.dk-dial')].find((x) => x.getAttribute('aria-label') === l)?.getAttribute('aria-valuenow'), dial.label)
      check(v !== dial.v, `holding a dial’s key and scrolling moves it (${dial.label}: ${dial.v} → ${v}, with ${dial.key})`)
      await back(before)
    }

    // a colour row: an ink picks at a click; the tone track takes the colour darker
    const row = await page.$('.x-float.right .dk-colour')
    if (row) {
      await row.evaluate((r) => r.scrollIntoView({ block: 'center' }))
      await wait(250)
      const key = await row.evaluate((r) => (r.closest('[data-control]')?.dataset.control || '').split('.').pop())
      const val = async () => JSON.stringify((await lab()).doc.current[key])
      const start = await cur()
      const v0 = await val()
      const chip = await row.$('.dk-chip:not(.on)')
      if (chip) {
        await chip.click()
        await wait(300)
        check((await val()) !== v0 && !!(await row.$('.dk-chip.on')), `a colour row’s ink picks at a click (${key})`)
      }
      const tone = await row.$('.dk-tone')
      if (tone) {
        const v1 = await val()
        const tb = await tone.boundingBox()
        await page.mouse.click(tb.x + tb.width * 0.15, tb.y + tb.height / 2)
        await wait(300)
        check((await val()) !== v1, `and its tone track takes it darker (${v1} → ${await val()})`)
      }
      await page.screenshot({ path: join(out, 'colour.png') })
      await back(start)
    }
  }

  // the inbox: a batch Claude writes arrives as the suggestions, "from Claude"
  const pool = auto ? s.doc.suggestions.map((g) => g.design) : []
  const designs = auto ? pool.slice(0, 3) : [s.doc.current, s.doc.current, s.doc.current]
  const batch = (title, list) => writeFileSync(join(scratchDir, 'inbox.json'), JSON.stringify({ batches: [{ id: `b${Date.now()}`, title, by: 'claude', at: new Date().toISOString(), designs: list }] }))
  if (pool.length > 5) {
    // a long one first: every design shows (none dropped), big enough to read, and the row scrolls
    batch('a long one for the check', pool)
    await page.waitForFunction(() => /a long one for the check/.test(document.querySelector('.x-suggest')?.textContent || ''), { timeout: 9000 }).catch(() => {})
    await wait(400)
    const long = await page.evaluate(async () => {
      const row = document.querySelector('.x-suggest-row')
      const t = [...row.querySelectorAll('button')]
      const settle = () => new Promise((r) => setTimeout(r, 150))
      const before = row.dataset.edge || ''
      row.scrollLeft = row.scrollWidth
      await settle()
      const after = row.dataset.edge || ''
      row.scrollLeft = 0
      await settle()
      return { n: t.length, min: Math.min(...t.map((b) => b.getBoundingClientRect().height)), scrolls: row.scrollWidth > row.clientWidth + 1, before, after }
    })
    check(long.n === pool.length && long.min >= 47, `a long batch from Claude shows every one (${long.n}), big enough to read (${Math.round(long.min)}px)`)
    check(long.scrolls ? long.before === 'r' && long.after === 'l' : !long.before, long.scrolls ? 'and scrolls, fading at the end with more past it' : 'and they all fit')
    await page.screenshot({ path: join(out, 'batch-long.png') })
  }
  batch('three for the check', designs)
  await page.waitForFunction(() => /three for the check/.test(document.querySelector('.x-suggest')?.textContent || ''), { timeout: 9000 }).catch(() => {})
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
      if (r.width <= 1 || r.height <= 1) continue // nothing to see (text for screen readers only)
      if ((cs.overflow === 'hidden' || cs.overflowX === 'hidden' || cs.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1) bad.push(el.textContent.trim().slice(0, 40))
    }
    return bad
  })
  check(cut.length === 0, `no text is cut off${cut.length ? `: ${cut.slice(0, 6).map((t) => `“${t}”`).join(', ')}` : ''}`)
  // and on an asset drawn as SVG, every line of type sits inside it (in every view)
  let off = 0
  const offAt = []
  for (const [, label] of A.views) {
    await page.evaluate((l) => [...document.querySelectorAll('.x-viewbar button')].find((b) => b.textContent.trim() === l)?.click(), label)
    await wait(500)
    const o = await inkOff(page, '.x-stage svg')
    off += o.n
    offAt.push(...o.where.map((w) => `${label}: ${w}`))
  }
  check(off === 0, `no line of type runs off the asset (${off}${offAt.length ? `: ${offAt.slice(0, 3).join('; ')}` : ''})`)

  // --- Placeprint's prints ---
  const LONG = 'Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch'
  const nameRow = () =>
    page.evaluate(() => {
      const f = [...document.querySelectorAll('.x-float.right .dk-folder')].find((x) => x.querySelector('h3')?.textContent.trim() === 'Words')
      if (f && f.classList.contains('shut')) f.querySelector('.dk-folder-toggle').click()
      const ta = f && f.querySelector('.dk-text textarea')
      if (!ta) return false
      ta.scrollIntoView({ block: 'center' })
      ta.focus()
      ta.select()
      return true
    })
  const typeName = async (delay) => {
    const ok = await nameRow()
    await wait(300)
    await page.keyboard.press('Backspace')
    await page.keyboard.type(LONG, { delay })
    await page.evaluate(() => document.activeElement && document.activeElement.blur())
    return ok
  }
  // typing fast keeps every letter (and nothing loops): the name, with no pause between keys
  await page.evaluate(() => [...document.querySelectorAll('.x-viewbar button')].find((b) => b.textContent.trim() === 'Alone')?.click())
  check(await typeName(0), 'the Words folder has a Name row')
  await wait(900)
  s = await lab()
  check(s.doc.current.title === LONG, `typing fast keeps every letter (${(s.doc.current.title || '').length} of ${LONG.length})`)
  // every line of type sits inside its print, in every view, on Strands and on a contour poster,
  // each with that very long name (a template starts with no name of its own)
  // (the letters' ink, measured as the canvas draws them: a big line's em box may rise past the
  // page while its caps sit on the margin)
  const offPrint = async () => (await inkOff(page, '.x-stage svg.pp-words.pp-ink', 999)).n
  const drawn = () => page.evaluate(() => document.querySelectorAll('.x-stage canvas.pp-canvas, .x-stage .pp-print > img').length)
  // both templates
  for (const t of [0, 1]) {
    await page.evaluate(() => [...document.querySelectorAll('.x-side-tabs button')][0].click())
    await wait(200)
    await page.evaluate((j) => [...document.querySelectorAll('.x-side .x-item')][j].click(), t)
    await wait(600)
    await typeName(5)
    await wait(600)
    const kind = (await lab()).doc.current.kind
    for (const [v, label] of A.views) {
      await page.evaluate((l) => [...document.querySelectorAll('.x-viewbar button')].find((b) => b.textContent.trim() === l)?.click(), label)
      await page.waitForFunction(() => document.querySelectorAll('.x-stage canvas.pp-canvas, .x-stage .pp-print > img').length > 0, { timeout: 30000 }).catch(() => {})
      await wait(v === 'sheet' ? 6000 : 2500)
      const n = await drawn()
      check(n >= (v === 'sheet' ? 6 : 1), `${kind}: the ${label} view draws (${n} print${n === 1 ? '' : 's'})`)
      const bad = await offPrint()
      check(bad === 0, `${kind}: in ${label}, no line of type runs off its print, even a very long name (${bad})`)
      await page.screenshot({ path: join(out, `${kind}-${v}.png`) })
    }
    await page.evaluate(() => [...document.querySelectorAll('.x-viewbar button')].find((b) => b.textContent.trim() === 'Alone')?.click())
  }
  // --- the words: blended plus-lighter, sized piece by piece, never off the page ---
  const alone = () => page.evaluate(() => [...document.querySelectorAll('.x-viewbar button')].find((b) => b.textContent.trim() === 'Alone')?.click())
  const firstTemplate = async () => {
    await page.evaluate(() => [...document.querySelectorAll('.x-side-tabs button')][0].click())
    await wait(200)
    await page.evaluate(() => [...document.querySelectorAll('.x-side .x-item')][0].click())
    await wait(2500)
  }
  await alone()
  await firstTemplate()
  const blendNow = () =>
    page.evaluate(() => {
      const svg = document.querySelector('.x-stage svg.pp-ink')
      const t = svg && svg.querySelector('text')
      return svg ? { blend: getComputedStyle(svg).mixBlendMode, fill: t && t.getAttribute('fill'), opacity: t ? Number(t.getAttribute('opacity')) : null, invert: document.querySelectorAll('.x-stage .pp-invert').length } : null
    })
  let bl = await blendNow()
  check(bl && bl.blend === 'plus-lighter' && String(bl.fill).toUpperCase() === '#FFFFFF' && bl.opacity > 0 && bl.opacity < 1, `the words are blended plus-lighter into the print (${JSON.stringify(bl)})`)
  await page.screenshot({ path: join(out, 'words-plus.png') })
  await page.evaluate(() => window.__lab.set({ blend: 'normal' }))
  await wait(2000)
  bl = await blendNow()
  check(bl && bl.blend === 'normal' && bl.invert === 0, `Blend: Normal prints plain ink (${bl && bl.blend})`)
  await page.evaluate(() => window.__lab.set({ blend: 'plus', ramp: 'frost' }))
  await wait(3000)
  bl = await blendNow()
  check(bl && bl.invert === 2, `on a pale print the words take light away (plus-darker, ${bl && bl.invert} difference layers)`)
  await page.screenshot({ path: join(out, 'words-plus-pale.png') })
  await firstTemplate()

  // every layout, every piece at its smallest and its biggest (and the long name at its biggest):
  // nothing leaves the page, meets the mark or another piece
  const ARR = ['foot', 'split', 'centre', 'masthead', 'monument', 'horizon', 'spine', 'sentence', 'corners', 'numeral', 'banner', 'weather']
  const faulty = []
  let offs = 0
  for (const arrange of ARR)
    for (const [m, title] of [[3, ''], [3, LONG], [0.4, '']]) {
      await page.evaluate((p) => window.__lab.set(p), { arrange, big: 'tr', nameSize: m, bigSize: m, headSize: m, smallSize: m, title })
      await wait(700)
      const n = await page.evaluate(async () => {
        const W = await import('/src/asset/words.jsx')
        const L = window.__stage && window.__stage.words
        return L ? W.faultsOf(L).length : -1
      })
      if (n !== 0) faulty.push(`${arrange}@${m}${title ? '+long' : ''}: ${n}`)
      offs += await offPrint()
      if (m === 3 && !title && ['sentence', 'monument', 'banner'].includes(arrange)) await page.screenshot({ path: join(out, `size-max-${arrange}.png`) })
    }
  check(!faulty.length, `every layout keeps its words on the page at any size${faulty.length ? `: ${faulty.slice(0, 6).join(', ')}` : ''}`)
  check(offs === 0, `no line of type runs off the print at any size (${offs})`)

  // a click on the words picks that piece, and a dial beside it sizes it
  await page.evaluate(() => window.__lab.set({ arrange: 'sentence', nameSize: 1, bigSize: 1, headSize: 1, smallSize: 1, title: '' }))
  await wait(1500)
  const nameAt = await page.evaluate(() => {
    const t = document.querySelector('.x-stage svg.pp-ink text[data-piece="name"]')
    if (!t) return null
    const r = t.getBoundingClientRect()
    return [r.left + Math.min(r.width / 2, 60), r.top + r.height * 0.62]
  })
  check(!!nameAt, 'the stage marks which words are which')
  if (nameAt) {
    await page.mouse.move(nameAt[0], nameAt[1])
    await wait(250)
    const lit = await page.evaluate(() => document.querySelectorAll('.x-stage .pp-picks rect.hover').length)
    check(lit > 0, `the words under the pointer are outlined (${lit})`)
    // (what the click met, for a failure's message: the events on the canvas and what lay under it)
    await page.evaluate(([x, y]) => {
      const c = document.querySelector('.x-stage canvas.pp-canvas')
      window.__clickLog = { ev: [], under: null }
      if (c) {
        c.dataset.clickCheck = '1'
        for (const n of ['pointerdown', 'pointerup', 'pointerleave', 'pointercancel']) c.addEventListener(n, () => window.__clickLog.ev.push(n))
      }
      const el = document.elementFromPoint(x, y)
      window.__clickLog.under = el ? `${el.tagName.toLowerCase()}.${String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className).trim().replace(/\s+/g, '.')}` : null
    }, nameAt)
    await page.mouse.click(nameAt[0], nameAt[1])
    await page.waitForSelector('.x-stage .pp-size-pop .dk-dial', { timeout: 2500 }).catch(() => {})
    const pop = await page.evaluate(() => {
      const p = document.querySelector('.x-stage .pp-size-pop')
      const c = document.querySelector('.x-stage canvas.pp-canvas')
      const log = window.__clickLog || {}
      return { dial: !!(p && p.querySelector('.dk-dial')), text: p ? p.textContent.trim() : null, why: `under ${log.under}; ${(log.ev || []).join(',') || 'no events'}; ${c && c.dataset.clickCheck ? 'same canvas' : 'a new canvas'}; peek ${window.__lab.peek() ? 'on' : 'off'}` }
    })
    check(pop.dial, `a click on the name brings its size dial beside it (${pop.text || `none: ${pop.why}`})`)
    await page.screenshot({ path: join(out, 'size-pick.png') })
    const was = (await lab()).doc.current.nameSize ?? 1
    await page.evaluate(() => document.querySelector('.x-stage .pp-size-pop .dk-dial')?.focus())
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await wait(700)
    const now = (await lab()).doc.current.nameSize ?? 1
    check(now < was, `the dial sizes the name (${was} → ${now})`)
    const chip = await page.evaluate(() => document.querySelector('.x-float.right [role="radiogroup"][aria-label="Size"] .dk-chip-btn.on')?.textContent.trim() || null)
    check(chip === 'Name', `the Words folder’s Size row has the name picked too (${chip})`)
    await page.keyboard.press('Escape')
    await wait(400)
    check(await page.evaluate(() => !document.querySelector('.x-stage .pp-size-pop')), 'Escape lets the words go')
  }

  // a folder's Reset waits for the pointer, and sets the folder back to its template's
  await page.evaluate(() => window.__lab.set({ face: 'mono' }))
  await wait(500)
  const typeSec = () =>
    page.evaluate(() => {
      const sec = [...document.querySelectorAll('.x-float.right .x-section')].find((x) => x.querySelector('h3')?.textContent.replace(' · locked', '').trim() === 'Type')
      if (!sec) return null
      sec.scrollIntoView({ block: 'center' })
      const r = sec.querySelector('.dk-folder-head').getBoundingClientRect()
      const b = sec.querySelector('.x-reset')
      return { x: r.left + 30, y: r.top + r.height / 2, reset: b ? Number(getComputedStyle(b).opacity) : null }
    })
  await page.mouse.move(5, 450)
  await wait(300)
  let ts = await typeSec()
  check(ts && ts.reset === 0, `a folder’s Reset waits for the pointer (${ts && ts.reset})`)
  if (ts) {
    await page.mouse.move(ts.x, ts.y)
    await wait(350)
    ts = await typeSec()
    check(ts && ts.reset === 1, `hovering a folder shows its Reset (${ts && ts.reset})`)
    await page.evaluate(() => [...document.querySelectorAll('.x-float.right .x-section')].find((x) => x.querySelector('h3')?.textContent.replace(' · locked', '').trim() === 'Type')?.querySelector('.x-reset')?.click())
    await wait(500)
    const face = (await lab()).doc.current.face
    check((face ?? 'glyphic') === 'glyphic', `Reset sets the Type folder back to its template’s (${face})`)
  }

  // the big temperature's grid: press, slide across, let go sets it; Escape on the way puts it back
  await page.evaluate(() => window.__lab.set({ arrange: 'foot', big: 'none' }))
  await wait(500)
  const cells = await page.evaluate(() => {
    const g = document.querySelector('.x-float.right .dk-spot')
    if (!g) return []
    g.scrollIntoView({ block: 'center' })
    return [...g.querySelectorAll('.dk-spot-cell')].map((c) => {
      const r = c.getBoundingClientRect()
      return [r.left + r.width / 2, r.top + r.height / 2]
    })
  })
  check(cells.length === 9, `the big temperature’s grid shows (${cells.length} cells)`)
  if (cells.length === 9) {
    const slide = async (a, b, esc) => {
      await page.mouse.move(cells[a][0], cells[a][1])
      await page.mouse.down()
      await page.mouse.move((cells[a][0] + cells[b][0]) / 2, (cells[a][1] + cells[b][1]) / 2, { steps: 4 })
      await page.mouse.move(cells[b][0], cells[b][1], { steps: 4 })
      if (esc) await page.keyboard.press('Escape')
      await page.mouse.up()
      await wait(500)
    }
    await slide(0, 2, false)
    check((await lab()).doc.current.big === 'tr', `sliding across the grid and letting go sets it (${(await lab()).doc.current.big})`)
    await slide(6, 8, true)
    check((await lab()).doc.current.big === 'tr', `Escape on the way puts it back (${(await lab()).doc.current.big})`)
  }

  check(!errors.length, `no errors on the page${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`)
  // Placeprint's data: the ground (the Terrain Tiles on S3), the weather and place names
  // (Open-Meteo), and where you are (BigDataCloud). Nothing else.
  const DATA = /(^|\.)open-meteo\.com$|^s3\.amazonaws\.com$|^elevation-tiles-prod\.s3\.amazonaws\.com$|^api\.bigdatacloud\.net$/
  const web = [...hosts].filter((h) => h !== new URL(base).host && !DATA.test(h))
  check(!web.length, `the lab fetches nothing from the web but its data${web.length ? ` (${web.join(', ')})` : ''}`)
  await page.close()
  // leave no scratch behind (its test batch would greet the next ?scratch session)
  rmSync(scratchDir, { recursive: true, force: true })
  const after = HIS.map(print)
  check(before.join() === after.join(), `David’s files (${join('data', cfg.dir, 'saved.json')}, state.json) are untouched`)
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
