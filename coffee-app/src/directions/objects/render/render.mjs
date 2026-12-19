// Renders every object of the Studio objects direction to PNG @2x, into ../assets, plus rig.json (where the parts
// sit in each machine picture: the ring's ellipse, the hopper, the tank), with this Mac's Chrome on its GPU.
//
//   node src/directions/objects/render/render.mjs            all shots
//   node src/directions/objects/render/render.mjs machine     only shots whose name starts with "machine"
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, "../../../..")
const OUT = path.resolve(HERE, "../assets")
const PUPPETEER =
  process.env.PUPPETEER_CORE ||
  "/Users/david.theophine/conductor/workspaces/personal-projects/ushuaia/placeprint/lab/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js"
const { default: puppeteer } = await import(pathToFileURL(PUPPETEER).href)

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" }
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, "http://x").pathname)
  const p = path.join(ROOT, u)
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) {
    res.writeHead(404)
    return res.end()
  }
  res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" })
  fs.createReadStream(p).pipe(res)
})
await new Promise((r) => server.listen(0, "127.0.0.1", r))
const base = `http://127.0.0.1:${server.address().port}`

// The machine, three-quarter from the front right, the tank side towards you
const M = { kind: "machine", w: 720, h: 900, yaw: 0.52, pitch: 0.2, fov: 20, margin: 0.05 }
const brewFrom = (p) => ({ water: 1.1 - 0.5 * p, cups: 2 * p, ring: 0 })
const SHOTS = [
  { name: "machine-ready", ...M,  water: 1.1, beans: 96 },
  { name: "machine-water", ...M, water: 0.12, beans: 96 },
  { name: "machine-brewing", ...M, water: 0.6, beans: 66, cups: 0.84 },
  { name: "machine-done", ...M, water: 0.6, beans: 66, cups: 2 },
  ...[0.25, 0.5, 0.75].map((p) => ({ name: `machine-p${Math.round(p * 100)}`, ...M, beans: 96 - 30 * p, ...brewFrom(p) })),
  // pairing: the machine, smaller, front on
  { name: "machine-front", ...M, w: 480, h: 600, yaw: 0.28, pitch: 0.1, water: 1.1, beans: 96 },
  // bags
  ...["geisha", "hambela", "pink"].map((id) => ({ name: `bag-${id}`, kind: "bag", id, w: 480, h: 600, yaw: 0.42, pitch: 0.16, fov: 22, margin: 0.06, key: 1.7 })),
  // the carafe, for the cups control, 1–8
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((cups) => ({ name: `carafe-${cups}`, kind: "carafe", cups, w: 360, h: 400, yaw: 0.35, pitch: 0.2, fov: 22, margin: 0.06 })),
  { name: "carafe-dark", kind: "carafe", cups: 0.84, w: 180, h: 200, yaw: 0.35, pitch: 0.2, fov: 22, margin: 0.04, bg: "#26272a", shadow: false, exposure: 1.15 },
  { name: "hopper", kind: "hopper", w: 200, h: 160, yaw: 0.3, pitch: 0.32, fov: 22, margin: 0.08 },
  { name: "cup", kind: "cup", w: 480, h: 400, yaw: 0.3, pitch: 0.5, fov: 22, margin: 0.06, key: 1.6 },
  { name: "drop", kind: "drop", w: 160, h: 160, yaw: 0.3, pitch: 0.22, fov: 22, margin: 0.1 },
  { name: "bean", kind: "bean", w: 160, h: 160, yaw: 0.3, pitch: 0.6, fov: 22, margin: 0.12 },
  { name: "thumb", kind: "thumb", w: 120, h: 120, ortho: true, margin: 0, shadow: false },
  { name: "icon", kind: "knob", ring: 0.72, w: 512, h: 512, ortho: true, margin: 0.26, shadow: false },
  { name: "knob-search", kind: "knob", ring: 0, w: 240, h: 240, ortho: true, margin: 0.1, shadow: false },
  ...["powder", "alu", "smoked", "glass", "paper", "ceramic"].map((m) => ({ name: `puck-${m}`, kind: "puck", mat: m, w: 200, h: 160, yaw: 0.3, pitch: 0.5, fov: 22, margin: 0.1, key: m === "paper" ? 1.8 : 1.4 })),
]

const only = process.argv[2]
const browser = await puppeteer.launch({ channel: "chrome", headless: true, userDataDir: "/tmp/objects-render-profile", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] })
const page = await browser.newPage()
const errors = []
page.on("pageerror", (e) => errors.push(e.message))
page.on("console", (m) => (m.type() === "error" ? errors.push(m.text() + " " + (m.location()?.url ?? "")) : console.log("  page:", m.text())))
await page.goto(`${base}/src/directions/objects/render/scene.html`, { waitUntil: "networkidle0" })
await page.waitForFunction(() => window.shoot && window.ready)
await page.evaluate(() => window.ready)
const gpu = await page.evaluate(() => {
  const gl = document.createElement("canvas").getContext("webgl2")
  const ext = gl.getExtension("WEBGL_debug_renderer_info")
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "?"
})
console.log("GPU:", gpu)
fs.mkdirSync(OUT, { recursive: true })
const rigPath = path.join(OUT, "rig.json")
const rig = fs.existsSync(rigPath) ? JSON.parse(fs.readFileSync(rigPath, "utf8")) : {}
for (const s of SHOTS) {
  if (only && !s.name.startsWith(only)) continue
  const t = Date.now()
  const { png, meta } = await page.evaluate((spec) => window.shoot(spec), s)
  fs.writeFileSync(path.join(OUT, `${s.name}.png`), Buffer.from(png.split(",")[1], "base64"))
  if (Object.keys(meta).length) rig[s.name] = meta
  console.log(s.name, `${Date.now() - t} ms`)
}
fs.writeFileSync(rigPath, JSON.stringify(rig))
fs.writeFileSync(path.join(OUT, "rig.ts"), "// Written by render/render.mjs: where the parts sit in each render, as fractions of the image\ntype P = [number, number]\nexport type Rig = { tank?: P; tankTop?: P; hopper?: P; hopperTop?: P; knob?: P; carafe?: P; ring?: P[] }\nexport const RIG: Record<string, Rig> = " + JSON.stringify(rig) + "\n")
await browser.close()
server.close()
if (errors.length) {
  console.log("errors:\n" + errors.join("\n"))
  process.exitCode = 1
}
