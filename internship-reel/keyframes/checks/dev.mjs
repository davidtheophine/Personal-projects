#!/usr/bin/env node
// The comments file, on the dev server (vite-prototype-files.ts): starts Vite on a free port of its own, opens the
// prototype with ?scratch, posts a comment and checks it lands in .prototype/scratch/comments.json; a write that fails
// says so and goes through on Try again; a delete takes it out; requests that aren't the prototype's own page are
// refused. David's data/comments.json is never touched (checked byte for byte), and the server is closed at the end,
// however it ends.
//
// Usage: npm run check, or alone: node checks/dev.mjs
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { createServer } from "vite"
import { launch, ROOT } from "./lib.mjs"

const DAVIDS = path.join(ROOT, "data/comments.json")
const SCRATCH = path.join(ROOT, ".prototype/scratch/comments.json")
const BACKUPS = path.join(ROOT, ".prototype/backups")
const before = fs.existsSync(DAVIDS) ? fs.readFileSync(DAVIDS) : null
const backupsBefore = fs.existsSync(BACKUPS) ? fs.readdirSync(BACKUPS).length : 0
fs.rmSync(SCRATCH, { force: true })

const fails = []
let passed = 0
const ok = (cond, what) => { if (cond) passed++; else fails.push(what) }
const scratch = () => (fs.existsSync(SCRATCH) ? JSON.parse(fs.readFileSync(SCRATCH, "utf8")) : null)

/** A raw request to the route, with the headers a page elsewhere would send */
const raw = (port, { method = "POST", headers = {}, body = '{"remove":"nothing"}' } = {}) =>
  new Promise((resolve) => {
    const req = http.request({ host: "127.0.0.1", port, path: "/__prototype/comments?scratch=1", method, headers }, (res) => {
      res.resume()
      res.on("end", () => resolve(res.statusCode))
    })
    req.on("error", () => resolve(0))
    req.end(method === "POST" ? body : undefined)
  })

const server = await createServer({ root: ROOT, logLevel: "silent", server: { host: "127.0.0.1", port: 0, strictPort: false, open: false } })
let browser
try {
  await server.listen()
  const port = server.httpServer.address().port
  const BASE = `http://127.0.0.1:${port}/`

  // ---- 1. Only the prototype's own page reaches the file
  ok((await raw(port, { headers: { "content-type": "application/json", origin: "https://elsewhere.example" } })) === 403, "a write from another site is refused")
  ok((await raw(port, { headers: { "content-type": "text/plain" } })) === 403, "a write that isn't JSON (a form, a no-cors fetch) is refused")
  ok((await raw(port, { headers: { "content-type": "application/json", host: `rebound.example:${port}` } })) === 403, "a write under another host name (DNS rebinding) is refused")
  ok((await raw(port, { headers: { "content-type": "application/json", "sec-fetch-site": "cross-site" } })) === 403, "a write a browser marks cross-site is refused")
  ok((await raw(port, { headers: { "content-type": "application/json", host: `localhost:${port}`, origin: `http://localhost:${port}` } })) === 200, "the prototype's own page writes")

  // ---- 2. A comment from the page lands in the scratch file
  browser = await launch()
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  await ctx.addInitScript(() => localStorage.setItem("proto-comment-name", "Test Viewer"))
  const page = await ctx.newPage()
  const errors = []
  page.on("pageerror", (e) => errors.push(e.message))
  const wait = (ms) => page.waitForTimeout(ms)
  await page.goto(`${BASE}?scratch`)
  await page.waitForSelector(".frame-panel")
  const P = await page.evaluate(() => window.__prototype)
  ok(P.comments.where === "file", `the dev server keeps comments in the file (${P.comments.where})`)
  const latest = P.versions[P.versions.length - 1]
  const surface = latest.device === "desktop" ? ".browser" : ".phone"
  await page.waitForSelector(surface)
  await wait(600)
  const box = await page.locator(surface).boundingBox()
  const spot = { x: box.x + box.width / 2, y: box.y + box.height * 0.4 }
  const comment = async (text) => {
    await page.locator(".frame-site-title").click()
    await page.keyboard.press("c")
    await wait(200)
    await page.mouse.click(spot.x, spot.y)
    await wait(300)
    await page.keyboard.type(text)
    await page.keyboard.press("Enter")
    await wait(600)
  }
  await comment("Checking the comments file")
  let file = scratch()
  ok(file?.comments?.length === 1 && file.comments[0].text === "Checking the comments file" && typeof file.note === "string" && !!file.updatedAt, `it lands in .prototype/scratch/comments.json (${JSON.stringify(file?.comments?.map((c) => c.text))})`)

  // ---- 3. A write that fails says so; Try again sends it
  await page.route("**/__prototype/comments*", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()))
  await comment("Written while the server is away")
  const toast = page.locator(".frame-toast")
  ok(await toast.isVisible() && (await toast.innerText()).includes("is the dev server running?"), `with the server away, the comment says it wasn't saved (${await toast.innerText().catch(() => "no toast")})`)
  ok(scratch()?.comments?.length === 1, "and nothing was written")
  await page.unroute("**/__prototype/comments*")
  await toast.locator("button", { hasText: "Try again" }).click()
  await wait(600)
  ok(scratch()?.comments?.length === 2, "Try again writes it")

  // ---- 4. Delete takes them out
  await page.goto(`${BASE}?scratch&tab=comments`)
  await page.waitForSelector(".cm-page")
  await wait(500)
  ok((await page.locator(".cm-card").count()) === 2 && (await page.locator(".cm-where").count()) === 0, "the Comments tab lists both, with no 'this browser only' note")
  for (let i = 0; i < 2; i++) {
    await page.locator(".cm-card [aria-label='Delete']").first().click()
    await wait(500)
  }
  ok(scratch()?.comments?.length === 0, "deleted, they're out of the file")
  ok(errors.length === 0, `no errors on the page ${JSON.stringify(errors.slice(0, 3))}`)
} finally {
  await browser?.close()
  await server.close()
}

// ---- 5. David's file and its backups, untouched
const after = fs.existsSync(DAVIDS) ? fs.readFileSync(DAVIDS) : null
ok(before === null ? after === null : !!after && before.equals(after), "data/comments.json is untouched")
ok((fs.existsSync(BACKUPS) ? fs.readdirSync(BACKUPS).length : 0) === backupsBefore, "and no backups were made of the scratch file")
fs.rmSync(SCRATCH, { force: true })

console.log(fails.length ? `${fails.length} failed, ${passed} passed:\n- ${fails.join("\n- ")}` : `All ${passed} comments-file checks passed (the dev server is closed)`)
process.exit(fails.length ? 1 : 0)
