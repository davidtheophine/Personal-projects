// The ✓/✗ votes on the dev server (prototype.config.ts), tested like the frame's checks/dev.mjs: starts Vite on a free
// port of its own, refuses writes from elsewhere, then in headless Chrome on ?scratch presses ✓, ✗ and a clear, checks
// each lands in .prototype/scratch/votes.json and survives a reload. David's data/votes.json is checked byte for byte
// and never touched. The server closes however it ends.
//
// Usage: node tools/votes-test.mjs
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { createServer } from "vite"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const PUPPETEER =
  process.env.PUPPETEER_CORE ||
  "/Users/david.theophine/conductor/workspaces/personal-projects/ushuaia/placeprint/lab/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js"
const { default: puppeteer } = await import(pathToFileURL(PUPPETEER).href)

const DAVIDS = path.join(ROOT, "data/votes.json")
const SCRATCH = path.join(ROOT, ".prototype/scratch/votes.json")
const DAVIDS_NOTES = path.join(ROOT, "data/notes.json")
const NOTES = path.join(ROOT, ".prototype/scratch/notes.json")
const before = fs.existsSync(DAVIDS) ? fs.readFileSync(DAVIDS) : null
const beforeNotes = fs.existsSync(DAVIDS_NOTES) ? fs.readFileSync(DAVIDS_NOTES) : null
for (const f of [SCRATCH, NOTES]) if (fs.existsSync(f)) fs.unlinkSync(f)

const fails = []
let passed = 0
const ok = (cond, what) => {
  if (cond) passed++
  else fails.push(what)
}
const scratch = () => (fs.existsSync(SCRATCH) ? JSON.parse(fs.readFileSync(SCRATCH, "utf8")).votes ?? {} : {})
const raw = (port, headers) =>
  new Promise((resolve) => {
    const req = http.request({ host: "127.0.0.1", port, path: "/__ondo/votes?scratch=1", method: "POST", headers }, (res) => {
      res.resume()
      res.on("end", () => resolve(res.statusCode))
    })
    req.on("error", () => resolve(0))
    req.end(JSON.stringify({ key: "objects/levels", vote: "yes", direction: "objects", frame: "levels" }))
  })

const server = await createServer({ root: ROOT, logLevel: "silent", server: { host: "127.0.0.1", port: 0, strictPort: false, open: false } })
let browser
try {
  await server.listen()
  const port = server.httpServer.address().port
  ok((await raw(port, { "content-type": "application/json", origin: "https://elsewhere.example" })) === 403, "a write from another site is refused")
  ok((await raw(port, { "content-type": "text/plain" })) === 403, "a write that isn't JSON is refused")
  ok((await raw(port, { "content-type": "application/json", host: `rebound.example:${port}` })) === 403, "a write under another host name is refused")
  ok((await raw(port, { "content-type": "application/json", "sec-fetch-site": "cross-site" })) === 403, "a cross-site write is refused")
  ok(!scratch()["objects/levels"], "no refused write reached the file")

  browser = await puppeteer.launch({ channel: "chrome", headless: true })
  const page = await browser.newPage()
  const errors = []
  page.on("pageerror", (e) => errors.push(e.message))
  await page.setViewport({ width: 1600, height: 1000 })
  const url = `http://localhost:${port}/app.html?scratch=1#/d/objects`
  await page.goto(url, { waitUntil: "load" })
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  await page.waitForSelector(".cv-ov-frame", { timeout: 15000 })
  await wait(900)
  const F = (frame) => `.cv-ov-frame[data-key="objects/${frame}"]`
  // bring a frame on screen the way he would: double-click its name
  const fit = async (frame) => {
    await page.$eval(`${F(frame)} .cv-ov-name`, (n) => n.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })))
    await wait(700)
  }
  const press = async (frame, kind) => {
    await fit(frame)
    await page.hover(`${F(frame)} .cv-ov-name`)
    await page.click(`${F(frame)} .cv-vote.is-${kind}`)
    await wait(400)
  }
  const state = (frame) => page.$eval(F(frame), (n) => n.getAttribute("data-vote"))
  const worldState = (frame) => page.$eval(`.cv-world [data-frame="objects/${frame}"]`, (n) => n.getAttribute("data-vote"))

  await press("levels", "yes")
  ok(scratch()["objects/levels"]?.vote === "yes", "✓ lands in the scratch file")
  ok((await state("levels")) === "yes", "✓ marks the frame")
  await press("pairing", "no")
  ok(scratch()["objects/pairing"]?.vote === "no", "✗ lands in the scratch file")
  ok((await worldState("pairing")) === "no", "✗ dims the frame in the world")
  await press("pairing", "yes")
  ok(scratch()["objects/pairing"]?.vote === "yes", "✓ after ✗ replaces it")
  await press("pairing", "yes")
  ok(!scratch()["objects/pairing"], "pressing ✓ again clears it")
  ok((await state("pairing")) === "none", "a cleared frame is unmarked")

  // a whole section: ✗ on its title marks every frame in it (without a vote of their own)
  const sec = `.cv-ov-section[data-vote]:has(.cv-chip-name)`
  await page.$$eval(".cv-chip-name", (ns) => ns.find((n) => n.textContent === "Moments")?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })))
  await wait(700)
  const chip = await page.evaluateHandle(() => [...document.querySelectorAll(".cv-ov-chip")].find((c) => c.querySelector(".cv-chip-name")?.textContent === "Moments" && c.closest(".cv-ov-section").getBoundingClientRect().width > 0))
  await (await chip.asElement().$(".cv-vote.is-no")).click()
  await wait(400)
  ok(scratch()["objects/section-moments"]?.vote === "no" && scratch()["objects/section-moments"]?.scope === "section", "✗ on a section lands as the section's vote")
  ok((await worldState("live-activity")) === "no", "a section's ✗ dims its frames")
  ok((await page.$eval(F("live-activity"), (n) => n.getAttribute("data-inherited"))) === "no", "its frames show they take the section's ✗")
  void sec

  // a whole direction
  await page.$$eval(".cv-ov-head", (hs) => hs.find((h) => h.querySelector(".cv-head-name")?.textContent === "Studio objects")?.querySelector(".cv-vote.is-yes")?.click())
  await wait(400)
  ok(scratch()["objects/direction"]?.vote === "yes", "✓ on a direction lands as the direction's vote")
  ok((await worldState("home-ready")) === "yes", "the direction's ✓ reaches its frames")

  // drag to select two frames, then ✓ them together
  await fit("levels")
  await page.keyboard.press("Escape")
  const rects = await page.evaluate(() => {
    const r = (k) => {
      const b = document.querySelector(`.cv-ov-frame[data-key="${k}"]`).getBoundingClientRect()
      return { left: b.left, top: b.top }
    }
    return { a: r("objects/levels"), b: r("objects/bag-cards") }
  })
  const x0 = Math.min(rects.a.left, rects.b.left) - 12, y0 = Math.min(rects.a.top, rects.b.top) + 6
  const x1 = Math.max(rects.a.left + 20, rects.b.left + 20), y1 = Math.max(rects.a.top + 40, rects.b.top + 40)
  await page.mouse.move(x0, y0)
  await page.mouse.down()
  await page.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 4 })
  await page.mouse.move(x1, y1, { steps: 4 })
  await page.mouse.up()
  await wait(300)
  const selected = await page.$$eval(".cv-ov-frame[data-sel]", (ns) => ns.map((n) => n.dataset.key))
  ok(selected.includes("objects/levels") && selected.includes("objects/bag-cards"), `a drag selects what it covers (${selected.join(", ")})`)
  ok(!!(await page.$(".cv-actionbar")), "the selection gets its bar")
  await page.click(".cv-actionbar .cv-act.is-no")
  await wait(500)
  ok(selected.every((k) => scratch()[k]?.vote === "no"), "✗ on the bar marks every selected frame")

  // a note on the selection
  const noteBtn = await page.evaluateHandle(() => [...document.querySelectorAll(".cv-actionbar .cv-act")].find((b) => b.textContent === "Note"))
  if (!(await page.$(".cv-composer"))) await noteBtn.asElement()?.click()
  await page.waitForSelector(".cv-composer textarea", { timeout: 3000 })
  await page.type(".cv-composer textarea", "Too quiet for a 6 a.m. glance")
  await page.keyboard.down("Meta")
  await page.keyboard.press("Enter")
  await page.keyboard.up("Meta")
  await wait(500)
  const notes = fs.existsSync(NOTES) ? JSON.parse(fs.readFileSync(NOTES, "utf8")).notes ?? [] : []
  const note = notes.find((n) => n.text === "Too quiet for a 6 a.m. glance")
  ok(!!note && note.frames.length === selected.length, "a note lands in the scratch notes, on the selected frames")
  ok(!!(await page.$(".cv-note")), "the note shows on the canvas")

  // zooming moves the world, and the page itself never scrolls
  const before = await page.$eval(".cv-world", (n) => n.style.transform)
  await page.mouse.move(800, 500)
  await page.keyboard.down("Control")
  for (let i = 0; i < 6; i++) await page.mouse.wheel({ deltaY: -8 })
  await page.keyboard.up("Control")
  await wait(300)
  const after = await page.$eval(".cv-world", (n) => n.style.transform)
  ok(before !== after, "a pinch zooms the world")
  ok((await page.evaluate(() => window.scrollX + window.scrollY)) === 0, "the page never scrolls")

  await page.reload({ waitUntil: "load" })
  await page.waitForSelector(".cv-ov-frame", { timeout: 15000 })
  await wait(900)
  ok((await state("levels")) === "no", "a vote survives a reload")
  ok((await state("pairing")) === "none", "a clear survives a reload")
  // a comment on the canvas, with no name ever typed: the box doesn't ask, and it's filed under the prototype's commenter
  const COMMENTS = path.join(ROOT, ".prototype/scratch/comments.json")
  if (fs.existsSync(COMMENTS)) fs.unlinkSync(COMMENTS)
  const outer = await browser.newPage()
  outer.on("pageerror", (e) => errors.push(e.message))
  await outer.setViewport({ width: 1600, height: 1000 })
  await outer.goto(`http://localhost:${port}/?scratch=1&tab=canvas#all`, { waitUntil: "load" })
  await outer.evaluate(() => localStorage.removeItem("proto-comment-name"))
  await outer.reload({ waitUntil: "load" })
  const iframe = await (await outer.waitForSelector("iframe", { timeout: 15000 })).contentFrame()
  await iframe.waitForSelector(".cv-world [data-frame] .cv-box", { timeout: 15000 })
  await wait(1200)
  await outer.keyboard.press("c")
  await wait(200)
  const box = await iframe.$eval(".cv-world [data-frame] .cv-box", (n) => {
    const r = n.getBoundingClientRect()
    return { x: r.left + Math.min(r.width / 2, 40), y: r.top + Math.min(r.height / 2, 40) }
  })
  const at = await outer.$eval("iframe", (n) => n.getBoundingClientRect().toJSON())
  await outer.mouse.click(at.left + box.x, at.top + box.y)
  await outer.waitForSelector(".cm-composer textarea", { timeout: 4000 }).catch(() => {})
  ok(!!(await outer.$(".cm-composer textarea")), "C then a click opens the comment box on the canvas")
  ok(!(await outer.$(".cm-composer .cm-name")), "the comment box doesn't ask for a name")
  await outer.type(".cm-composer textarea", "Like the knob, but not the label")
  await outer.keyboard.press("Enter")
  await wait(800)
  const posted = fs.existsSync(COMMENTS) ? (JSON.parse(fs.readFileSync(COMMENTS, "utf8")).comments ?? []) : []
  ok(posted.some((c) => c.text === "Like the knob, but not the label" && c.author?.name === "David"), `the comment is posted as David (${JSON.stringify(posted.map((c) => c.author))})`)
  await outer.close()

  // round 4: a section named "Brewing · Rings forming" and a frame id with a dot both land (their keys are slugged)
  const r4 = await browser.newPage()
  r4.on("pageerror", (e) => errors.push(e.message))
  await r4.setViewport({ width: 1600, height: 1000 })
  await r4.goto(`http://localhost:${port}/app.html?scratch=1#/r4/d/r4-brew`, { waitUntil: "load" })
  await r4.waitForSelector(".cv-ov-frame", { timeout: 15000 })
  await wait(900)
  await r4.$$eval(".cv-chip-name", (ns) => ns.find((n) => n.textContent === "Brewing · Rings forming")?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })))
  await wait(700)
  const r4chip = await r4.evaluateHandle(() => [...document.querySelectorAll(".cv-ov-chip")].find((c) => c.querySelector(".cv-chip-name")?.textContent === "Brewing · Rings forming"))
  await (await r4chip.asElement()?.$(".cv-vote.is-yes"))?.click()
  await wait(500)
  ok(scratch()["r4-brew/section-brewing-rings-forming"]?.vote === "yes", "✓ on a round-4 section (spaces and ·) lands")
  ok((await r4.$eval(".cv-world [data-frame='r4-brew/k-brewing-rings--done']", (n) => n.getAttribute("data-vote"))) === "yes", "and it reaches its frames")
  await r4.goto(`http://localhost:${port}/app.html?scratch=1#/r4/d/r4-taste`, { waitUntil: "load" })
  await r4.waitForSelector(".cv-ov-frame", { timeout: 15000 })
  await wait(900)
  const DOT = `.cv-ov-frame[data-key="r4-taste/k-rated-shape--rated--0-55"]`
  await r4.$eval(`${DOT} .cv-ov-name`, (n) => n.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })))
  await wait(700)
  await r4.hover(`${DOT} .cv-ov-name`)
  await r4.click(`${DOT} .cv-vote.is-no`)
  await wait(500)
  ok(scratch()["r4-taste/k-rated-shape--rated--0-55"]?.vote === "no", "✗ on a frame whose id has a dot lands")
  await r4.close()

  ok(errors.length === 0, `no page errors (${errors.join("; ")})`)
} finally {
  await browser?.close()
  await server.close()
}
const after = fs.existsSync(DAVIDS) ? fs.readFileSync(DAVIDS) : null
ok(before === null ? after === null : after !== null && before.equals(after), "data/votes.json is untouched")
const afterNotes = fs.existsSync(DAVIDS_NOTES) ? fs.readFileSync(DAVIDS_NOTES) : null
ok(beforeNotes === null ? afterNotes === null : afterNotes !== null && beforeNotes.equals(afterNotes), "data/notes.json is untouched")

console.log(`${passed} passed${fails.length ? `, ${fails.length} failed:\n  ${fails.join("\n  ")}` : ""}`)
process.exitCode = fails.length ? 1 : 0
