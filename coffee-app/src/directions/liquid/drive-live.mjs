// Drives the live phone (WebGL cup, no `still`) in the built app: tap the cup open, drag the taste, Start, watch it
// brew. Screenshots to /tmp/ondo-shots/liquid-live/. Run `npx vite build` first.
//   node src/directions/liquid/drive-live.mjs
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..")
const PUPPETEER = process.env.PUPPETEER_CORE || "/Users/david.theophine/conductor/workspaces/personal-projects/ushuaia/placeprint/lab/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js"
const { default: puppeteer } = await import(pathToFileURL(PUPPETEER).href)
const dist = path.join(ROOT, "dist")
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2", ".svg": "image/svg+xml" }
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(new URL(req.url, "http://x").pathname)
  const p = path.join(dist, u === "/" ? "/index.html" : u)
  if (!p.startsWith(dist) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) return res.writeHead(404), res.end()
  res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" })
  fs.createReadStream(p).pipe(res)
})
await new Promise((r) => server.listen(0, "127.0.0.1", r))
const out = "/tmp/ondo-shots/liquid-live"
fs.mkdirSync(out, { recursive: true })
const browser = await puppeteer.launch({ channel: "chrome", headless: true, args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] })
const errors = []
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
try {
  const page = await browser.newPage()
  page.on("pageerror", (e) => errors.push(e.message))
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
  await page.setViewport({ width: 402, height: 874, deviceScaleFactor: 2 })
  await page.goto(`http://127.0.0.1:${server.address().port}/app.html#/phone/liquid?screen=home&state=ready&bag=hambela`, { waitUntil: "networkidle0" })
  await wait(800)
  console.log("canvases", await page.$$eval("canvas", (c) => c.length))
  await page.screenshot({ path: `${out}/1-home.png` })
  await page.mouse.click(201, 416)
  await wait(900)
  await page.screenshot({ path: `${out}/2-sheet.png` })
  // drag across the sheet's cup toward richer
  await page.mouse.move(150, 92 + 26 + 60 + 120)
  await page.mouse.down()
  for (let i = 0; i < 12; i++) await page.mouse.move(150 + i * 12, 300), await wait(16)
  await wait(200)
  await page.screenshot({ path: `${out}/3-dragging.png` })
  await page.mouse.up()
  await wait(400)
  console.log("taste", await page.$eval("[role=slider]", (e) => e.getAttribute("aria-valuetext")))
  const start = await page.$$("button")
  for (const b of start) if ((await b.evaluate((n) => n.textContent)) === "Brew 2 cups") await b.click()
  await wait(5000)
  await page.screenshot({ path: `${out}/4-brewing.png` })
  await wait(22000)
  await page.screenshot({ path: `${out}/5-done.png` })
  console.log("text", (await page.$eval("body", (b) => b.innerText)).replace(/\s+/g, " ").slice(0, 200))
} finally {
  await browser.close()
  server.close()
}
console.log(errors.length ? "errors:\n" + errors.join("\n") : "no page errors")
