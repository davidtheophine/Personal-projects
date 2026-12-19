// Screenshots of the canvas without the frame's checks (playwright-core can't be installed on this Mac right now):
// the built app (dist/) on a port of its own, this Mac's Chrome driven by puppeteer-core.
//
//   node tools/shoot.mjs board <direction>   every frame of its row, one PNG each, plus the row at 40%
//   node tools/shoot.mjs phone <direction>   Home in each state, each bag, and the Brew sheet (round 2: every sheet)
//   node tools/shoot.mjs canvas              the whole canvas, fitted, and the By element view (both rounds)
//   node tools/shoot.mjs camera              round 1's canvas as he'd move it (pinch, fit, select, a note)
//   node tools/shoot.mjs click <name> "<hash>" "<selector>" "<selector>"…
//                                            open a route (round 3's live app: "/r3/phone?view=sentence&sentence=<look>"),
//                                            shoot it, then click each selector in turn (600 ms apart), shooting after each
//                                            (a selector "@x,y" clicks at a point; "~x,y,dx,dy" drags from it)
// A round-2 direction's id starts "r2-" (r2-studio): its routes are under /r2; round 3's parts start "r3-" (/r3); round 4's flows start "r4-" (/r4: r4-make, r4-brew…).
//
// Shots go to /tmp/ondo-shots/<what>[-<direction>]/ (outside the prototype; ONDO_SHOTS=<folder> for another), overwriting the last run's.
// Run `npx vite build` first.
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const PUPPETEER =
  process.env.PUPPETEER_CORE ||
  "/Users/david.theophine/conductor/workspaces/personal-projects/ushuaia/placeprint/lab/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js"
const { default: puppeteer } = await import(pathToFileURL(PUPPETEER).href)

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json", ".glb": "model/gltf-binary" }
const dist = path.join(ROOT, "dist")
if (!fs.existsSync(path.join(dist, "app.html"))) {
  console.error("No dist/: run npx vite build first")
  process.exit(1)
}
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(new URL(req.url, "http://x").pathname)
  if (u === "/") u = "/index.html"
  const p = path.join(dist, u)
  if (!p.startsWith(dist) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) {
    res.writeHead(404)
    return res.end()
  }
  res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" })
  fs.createReadStream(p).pipe(res)
})
await new Promise((r) => server.listen(0, "127.0.0.1", r))
const base = `http://127.0.0.1:${server.address().port}`

const [what = "canvas", id] = process.argv.slice(2)
const out = path.join(process.env.ONDO_SHOTS || "/tmp/ondo-shots", id ? `${what}-${id}` : what)
fs.mkdirSync(out, { recursive: true })

const browser = await puppeteer.launch({ channel: "chrome", headless: true, args: ["--use-angle=metal", "--enable-gpu", "--hide-scrollbars"] })
const errors = []
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
async function open(hash, { w = 1600, h = 1000, scale = 1 } = {}) {
  const page = await browser.newPage()
  page.on("pageerror", (e) => errors.push(`${hash}: ${e.message}`))
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) errors.push(`${hash}: ${m.text()}`)
  })
  page.on("response", (r) => {
    if (r.status() >= 400 && !r.url().endsWith("/favicon.ico")) errors.push(`${hash}: ${r.status()} ${new URL(r.url()).pathname}`)
  })
  await page.setViewport({ width: w, height: h, deviceScaleFactor: scale })
  await page.goto(`${base}/app.html#${hash}`, { waitUntil: "load", timeout: 60000 })
  await page.waitForNetworkIdle({ idleTime: 500, timeout: 30000 }).catch(() => {})
  await page.evaluate(() => document.fonts.ready)
  await wait(700)
  return page
}
const saved = []
const save = (name) => {
  const p = path.join(out, `${name}.png`)
  saved.push(p)
  return p
}

try {
  if (what === "click") {
    const [, , hash, ...steps] = process.argv.slice(2)
    if (!hash) throw new Error('click <name> "<hash>" "<selector>"…')
    const page = await open(hash, { w: 402, h: 874, scale: 2 })
    await page.screenshot({ path: save("0-start") })
    let i = 0
    for (const step of steps) {
      i++
      if (step.startsWith("@")) {
        const [x, y] = step.slice(1).split(",").map(Number)
        await page.mouse.click(x, y)
      } else if (step.startsWith("~")) {
        const [x, y, dx, dy] = step.slice(1).split(",").map(Number)
        await page.mouse.move(x, y)
        await page.mouse.down()
        for (let k = 1; k <= 12; k++) await page.mouse.move(x + (dx * k) / 12, y + (dy * k) / 12)
        await page.mouse.up()
      } else {
        const el = await page.$(step)
        if (!el) errors.push(`click: no ${step}`)
        else await el.click()
      }
      await wait(600)
      await page.screenshot({ path: save(`${i}-${step.replace(/[^a-z0-9]+/gi, "_").slice(0, 40)}`) })
    }
    await page.close()
  } else if (what === "board") {
    if (!id) throw new Error("board <direction>")
    const pre = id.startsWith("r5-") ? "/r5" : id.startsWith("r4-") ? "/r4" : id.startsWith("r3-") ? "/r3" : id.startsWith("r2-") ? "/r2" : ""
    const page = await open(`${pre}/row/${id}`, { scale: 2 })
    for (const el of await page.$$(".cv-frame")) {
      const frame = await el.evaluate((n) => n.getAttribute("data-frame").split("/").pop())
      const box = await el.$(".cv-box")
      await box.screenshot({ path: save(`frame-${frame}`) })
    }
    await page.close()
    const all = await open(`${pre}/row/${id}`, { scale: 0.4 })
    const { width, height } = await all.evaluate(() => ({ width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight }))
    await all.setViewport({ width, height, deviceScaleFactor: 0.4 })
    await wait(300)
    await all.screenshot({ path: save("row"), fullPage: true })
  } else if (what === "phone" && id?.startsWith("r2-")) {
    const shots = [
      ...["ready", "water", "brewing", "done", "offline"].map((state) => ({ name: `home-${state}`, q: `state=${state}&bag=geisha` })),
      ...["hambela", "pink"].map((bag) => ({ name: `home-ready-${bag}`, q: `state=ready&bag=${bag}` })),
      { name: "home-brewing-pink", q: "state=brewing&bag=pink" },
      ...["settings", "brew", "coffee", "scan"].map((sheet) => ({ name: `sheet-${sheet}`, q: `state=ready&bag=geisha&sheet=${sheet}` })),
      { name: "sheet-settings-pink", q: "state=ready&bag=pink&sheet=settings" },
      { name: "sheet-scan-found", q: "state=ready&bag=geisha&sheet=scan&scan=found" },
    ]
    for (const s of shots) {
      const page = await open(`/r2/phone/${id}?${s.q}&still=1`, { w: 402, h: 874, scale: 2 })
      await page.screenshot({ path: save(s.name) })
      await page.close()
    }
  } else if (what === "phone") {
    if (!id) throw new Error("phone <direction>")
    const shots = [
      ...["ready", "brewing", "scheduled", "water"].map((state) => ({ name: `home-${state}`, q: `screen=home&state=${state}&bag=geisha` })),
      ...["hambela", "pink"].map((bag) => ({ name: `home-ready-${bag}`, q: `screen=home&state=ready&bag=${bag}` })),
      { name: "brew-sheet", q: "screen=brew&state=ready&bag=geisha" },
      { name: "brew-sheet-pink", q: "screen=brew&state=ready&bag=pink" },
    ]
    for (const s of shots) {
      const page = await open(`/phone/${id}?${s.q}&still=1`, { w: 402, h: 874, scale: 2 })
      await page.screenshot({ path: save(s.name) })
      await page.close()
    }
  } else if (what === "canvas") {
    for (const [name, hash] of [["all", "/"], ["by-element", "/by-element"], ["r2-all", "/r2"], ["r2-by-element", "/r2/by-element"]]) {
      const page = await open(hash)
      const fit = await page.$(".cv-fit")
      if (fit) {
        await fit.click()
        await wait(400)
      }
      await page.screenshot({ path: save(name) })
      await page.close()
    }
  } else if (what === "camera") {
    // the canvas as he'd move it: the first view, a pinch out to everything and past it, a frame at 100%, a selection
    const page = await open("/", { scale: 2 })
    const pinch = async (dy, n, x = 800, y = 460) => {
      await page.mouse.move(x, y)
      await page.keyboard.down("Control")
      for (let i = 0; i < n; i++) await page.mouse.wheel({ deltaY: dy })
      await page.keyboard.up("Control")
      await wait(500)
    }
    await page.screenshot({ path: save("1-first-view") })
        await page.keyboard.down("Shift")
    await page.keyboard.press("Digit1")
    await page.keyboard.up("Shift")
    await wait(900)
    await page.screenshot({ path: save("2-fit-all") })
    await pinch(20, 40)
    await page.screenshot({ path: save("3-far-out") })
    const dbl = async (sel, text) => {
      await page.$$eval(sel, (ns, t) => ns.find((n) => n.textContent === t)?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })), text)
      await wait(900)
    }
    await dbl(".cv-head-name", "Night console")
    await page.screenshot({ path: save("4-a-row") })
    await dbl(".cv-chip-name", "Controls")
    await page.screenshot({ path: save("5-a-section") })
    await page.mouse.move(700, 500)
    await wait(200)
    await page.screenshot({ path: save("6-hover") })
    // select a section by its title, then open a note on it
    await page.$$eval(".cv-chip-name", (ns) => ns.filter((n) => n.textContent === "Controls" && n.getBoundingClientRect().width > 0)[0]?.click())
    await wait(400)
    await page.screenshot({ path: save("7-selected") })
    await page.$$eval(".cv-actionbar .cv-act", (bs) => bs.find((b) => b.textContent === "Note")?.click())
    await wait(300)
    await page.type(".cv-composer textarea", "The dials feel right; the type on them is too small to read at arm's length.")
    await page.screenshot({ path: save("8-note") })
    await page.keyboard.down("Meta")
    await page.keyboard.press("Enter")
    await page.keyboard.up("Meta")
    await page.keyboard.press("Escape")
    await wait(400)
    await page.mouse.move(1500, 80)
    await page.screenshot({ path: save("9-note-pinned") })
    await page.close()
  } else throw new Error(`unknown: ${what}`)
} finally {
  await browser.close()
  server.close()
}
console.log(saved.join("\n"))
if (errors.length) {
  console.log("\nPage errors:\n" + [...new Set(errors)].join("\n"))
  process.exitCode = 1
}
