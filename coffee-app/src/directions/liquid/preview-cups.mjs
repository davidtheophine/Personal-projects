// A contact sheet of the rendered stills on the table's grey, for looking at them: /tmp/ondo-shots/liquid-cups.png
//   node src/directions/liquid/preview-cups.mjs [name prefix…]
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const PUPPETEER =
  process.env.PUPPETEER_CORE ||
  "/Users/david.theophine/conductor/workspaces/personal-projects/ushuaia/placeprint/lab/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js"
const { default: puppeteer } = await import(pathToFileURL(PUPPETEER).href)
const want = process.argv.slice(2)
const files = fs.readdirSync(path.join(HERE, "assets")).filter((f) => f.endsWith(".png") && (!want.length || want.some((w) => f.startsWith(w))))
const size = Number(process.env.SIZE || 375)
const imgs = files.map((f) => `<figure><img src="data:image/png;base64,${fs.readFileSync(path.join(HERE, "assets", f)).toString("base64")}" style="width:${size}px"><figcaption>${f}</figcaption></figure>`).join("")
const html = `<body style="margin:0;background:${process.env.BG || "#EEEEEE"};display:flex;flex-wrap:wrap;gap:0;font:11px Inter,sans-serif;color:#555;width:${size * Math.min(3, files.length)}px">${imgs}<style>figure{margin:0}figcaption{padding:0 0 8px 12px}</style></body>`
const browser = await puppeteer.launch({ channel: "chrome", headless: true })
const page = await browser.newPage()
await page.setViewport({ width: size * Math.min(3, files.length), height: 400, deviceScaleFactor: Number(process.env.SCALE || 1) })
await page.setContent(html)
await page.screenshot({ path: "/tmp/ondo-shots/liquid-cups.png", fullPage: true })
await browser.close()
console.log("/tmp/ondo-shots/liquid-cups.png")
