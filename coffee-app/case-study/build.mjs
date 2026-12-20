// Prints index.html to ondo-case-study.pdf (16:9 pages, 1920 × 1080) and shoots every page to preview/ for checking.
//   node build.mjs            the PDF and every page
//   node build.mjs 5 9        the PDF, and only pages 5 and 9
// It also prints ondo-case-study-small.pdf, with the JPEG copies in small/ (python3 tools/small.py assets small/assets 86)
// in place of the PNGs, for upload limits.
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const ROOT = path.dirname(fileURLToPath(import.meta.url))
// puppeteer-core: $PUPPETEER_CORE, else this folder's node_modules (npm i puppeteer-core --no-save), else the copy on David's work Mac
const LOCAL = path.join(ROOT, "node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js")
const PUPPETEER =
  process.env.PUPPETEER_CORE ||
  (fs.existsSync(LOCAL) ? LOCAL : "/Users/david.theophine/conductor/workspaces/personal-projects/ushuaia/placeprint/lab/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js")
const { default: puppeteer } = await import(pathToFileURL(PUPPETEER).href)
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2" }
let small = false

const server = http.createServer((req, res) => {
  let u = decodeURIComponent(new URL(req.url, "http://x").pathname)
  if (u === "/") u = "/index.html"
  let p = path.join(ROOT, u)
  const jpg = path.join(ROOT, "small", u.replace(/\.png$/, ".jpg"))
  if (small && u.endsWith(".png") && fs.existsSync(jpg)) p = jpg
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) {
    res.writeHead(404)
    return res.end()
  }
  res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" })
  fs.createReadStream(p).pipe(res)
})
await new Promise((r) => server.listen(0, "127.0.0.1", r))
const base = `http://127.0.0.1:${server.address().port}`

const only = process.argv.slice(2).map(Number)
const browser = await puppeteer.launch({ channel: "chrome", headless: true, args: ["--hide-scrollbars"] })
const errors = []
try {
  const page = await browser.newPage()
  page.on("pageerror", (e) => errors.push(e.message))
  page.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${new URL(r.url()).pathname}`))
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 })
  await page.goto(`${base}/index.html`, { waitUntil: "networkidle0" })
  await page.evaluate(() => document.fonts.ready)
  const fontOk = await page.evaluate(() => document.fonts.check('500 40px "Inter"'))
  if (!fontOk) errors.push("Inter did not load")

  // anything spilling out of its page, or text wider than its box
  const spills = await page.evaluate(() => {
    const out = []
    document.querySelectorAll(".page").forEach((p, i) => {
      const pr = p.getBoundingClientRect()
      p.querySelectorAll("*").forEach((el) => {
        const r = el.getBoundingClientRect()
        if (!r.width || !r.height || el.closest(".wires")) return
        if (r.bottom > pr.bottom - 64 + 0.5 && !el.classList.contains("foot") && !el.closest(".foot")) out.push(`page ${i + 1}: ${el.tagName.toLowerCase()}.${el.className} ends at ${Math.round(r.bottom - pr.top)}`)
        if (r.right > pr.right - 40 + 0.5) out.push(`page ${i + 1}: ${el.tagName.toLowerCase()}.${el.className} right edge ${Math.round(r.right - pr.left)}`)
      })
    })
    return [...new Set(out)].slice(0, 60)
  })

  await page.pdf({ path: path.join(ROOT, "ondo-case-study.pdf"), width: "1920px", height: "1080px", printBackground: true, preferCSSPageSize: true })

  const dir = path.join(ROOT, "preview")
  fs.mkdirSync(dir, { recursive: true })
  const pages = await page.$$(".page")
  for (let i = 0; i < pages.length; i++) {
    if (only.length && !only.includes(i + 1)) continue
    await pages[i].screenshot({ path: path.join(dir, `page-${String(i + 1).padStart(2, "0")}.png`) })
  }
  console.log(`${pages.length} pages → ondo-case-study.pdf`)

  if (fs.existsSync(path.join(ROOT, "small"))) {
    small = true
    await page.setCacheEnabled(false)
    await page.goto(`${base}/index.html`, { waitUntil: "networkidle0" })
    await page.evaluate(() => document.fonts.ready)
    await page.pdf({ path: path.join(ROOT, "ondo-case-study-small.pdf"), width: "1920px", height: "1080px", printBackground: true, preferCSSPageSize: true })
    console.log("and ondo-case-study-small.pdf")
  }
  if (spills.length) console.log("Spills:\n  " + spills.join("\n  "))
} finally {
  await browser.close()
  server.close()
}
if (errors.length) console.log("Errors:\n  " + errors.join("\n  "))
