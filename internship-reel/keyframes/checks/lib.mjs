// What the checks share: the built prototype (dist/) served on a port of its own, this Mac's Chrome, and a folder for
// the screenshots outside the prototype
import fs from "node:fs"
import http from "node:http"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright-core"

/** The prototype's folder */
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff", ".json": "application/json" }

/** dist/ on 127.0.0.1, on a free port: its index page's address, and close() */
export async function serveDist() {
  const dist = path.join(ROOT, "dist")
  if (!fs.existsSync(path.join(dist, "index.html"))) {
    console.error("No dist/: run npm run build first (npm run check does)")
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
  return { base: `http://127.0.0.1:${server.address().port}/index.html`, close: () => server.close() }
}

/** This Mac's Chrome, headless: playwright-core drives it, so there's no browser to download */
export async function launch() {
  try {
    const browser = await chromium.launch({ channel: "chrome" })
    // the checks drive the screens' sidebar, whatever the prototype's sidebar lists (Prototype.sidebar: a film's lists
    // its rounds): smoke.mjs checks the rounds' sidebar on a context of its own (newContext({ sidebar: "rounds" }))
    const plain = browser.newContext.bind(browser)
    browser.newContext = async ({ sidebar = "screens", ...o } = {}) => {
      const ctx = await plain(o)
      await ctx.addInitScript((s) => { window.__frameSidebar = s }, sidebar)
      return ctx
    }
    return browser
  } catch (e) {
    console.error(`The checks drive Google Chrome, and it didn't start (is it installed?):\n${e.message.split("\n")[0]}`)
    process.exit(1)
  }
}

/** A folder for a check's screenshots, in the temp dir (outside the prototype, so nothing ships them), emptied */
export function shotsDir(name) {
  const dir = path.join(os.tmpdir(), `${path.basename(ROOT)}-${name}`)
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

/**
 * The sidebar as the rounds (Prototype.sidebar "rounds", a film's): the versions newest first, no version tabs in the
 * bar, the latest marked, a pick opens that round. Run on a context of its own, whatever the prototype's sidebar lists
 */
export async function checkRounds(browser, BASE, ok, errors, OUT) {
  const rc = await browser.newContext({ viewport: { width: 1440, height: 1000 }, sidebar: "rounds" })
  const rp = await rc.newPage()
  rp.on("pageerror", (e) => errors.push(e.message))
  await rp.goto(BASE)
  await rp.waitForSelector(".frame-sidebar .frame-item")
  const versions = await rp.evaluate(() => window.__prototype.versions)
  const rows = await rp.locator(".frame-sidebar .frame-item").evaluateAll((els) => els.map((e) => e.dataset.nav))
  ok(rows.join() === versions.map((v) => v.id).reverse().join(), "rounds: the sidebar lists the versions, newest first")
  ok((await rp.locator(".frame-tabs .frame-tab").allInnerTexts()).every((t) => t.trim().startsWith("Comments")), "rounds: the bar keeps only Comments")
  ok((await rp.locator(".frame-sidebar .frame-item[aria-current='page']").getAttribute("data-nav")) === versions[versions.length - 1].id, "rounds: the latest is marked")
  if (versions.length > 1) {
    await rp.locator(`.frame-sidebar .frame-item[data-nav="${versions[0].id}"]`).click()
    await rp.waitForTimeout(400)
    ok(new URL(rp.url()).searchParams.get("tab") === versions[0].id && (await rp.locator(".frame-sidebar .frame-item[aria-current='page']").getAttribute("data-nav")) === versions[0].id, "rounds: a pick opens that round")
  }
  await rp.screenshot({ path: path.join(OUT, "rounds.png") })
  await rc.close()
}
