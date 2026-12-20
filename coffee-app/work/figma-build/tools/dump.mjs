// Dump every round-5 canvas frame's DOM as geometry + computed styles, for rebuilding it one-to-one in Figma.
//   node dump.mjs <coffee-app root> <out dir> [flow…]
// Writes <out>/<flow>/<frame>.json (the full tree) and <frame>.txt (an indented outline, the one to read first).
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { pathToFileURL } from "node:url"

const [ROOT, OUT, ...only] = process.argv.slice(2)
const FLOWS = only.length ? only : ["first-run", "home", "menu", "make", "brew", "taste", "schedule", "coffees", "scan", "settings", "care", "lock", "system"]
const PUPPETEER = "/Users/david.theophine/conductor/workspaces/personal-projects/ushuaia/placeprint/lab/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js"
const { default: puppeteer } = await import(pathToFileURL(PUPPETEER).href)
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json" }
const dist = path.join(ROOT, "dist")
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(new URL(req.url, "http://x").pathname)
  if (u === "/") u = "/index.html"
  const p = path.join(dist, u)
  if (!p.startsWith(dist) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end() }
  res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" })
  fs.createReadStream(p).pipe(res)
})
await new Promise((r) => server.listen(0, "127.0.0.1", r))
const base = `http://127.0.0.1:${server.address().port}`
const browser = await puppeteer.launch({ channel: "chrome", headless: true, args: ["--use-angle=metal", "--enable-gpu", "--hide-scrollbars"] })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

function walk() {
  // runs in the page: every .cv-frame → { id, name, section, variant, w, h, nodes }
  const r1 = (v) => Math.round(v * 10) / 10
  const out = []
  for (const fr of document.querySelectorAll(".cv-frame")) {
    const box = fr.querySelector(".cv-box")
    if (!box) continue
    const B = box.getBoundingClientRect()
    const section = fr.closest(".cv-page-section")
    const label = fr.querySelector(".cv-name")
    const nodes = []
    const visit = (el, parent, depth) => {
      const cs = getComputedStyle(el)
      if (cs.display === "none" || cs.visibility === "hidden") return
      if (parseFloat(cs.opacity) === 0) return
      const r = el.getBoundingClientRect()
      const n = { i: nodes.length, p: parent, d: depth, tag: el.tagName.toLowerCase() }
      const part = el.getAttribute("data-part")
      if (part) n.part = part
      const data = [...el.attributes].filter((a) => a.name.startsWith("data-") && a.name !== "data-part").map((a) => (a.value ? `${a.name.slice(5)}=${a.value.slice(0, 40)}` : a.name.slice(5)))
      if (data.length) n.data = data
      const cls = typeof el.className === "string" ? el.className.replace(/_([a-zA-Z]+)_[a-z0-9]{5}/g, "$1").trim() : ""
      if (cls) n.cls = cls.slice(0, 80)
      const al = el.getAttribute("aria-label")
      if (al) n.aria = al
      n.x = r1(r.left - B.left); n.y = r1(r.top - B.top); n.w = r1(r.width); n.h = r1(r.height)
      const s = {}
      if (cs.backgroundColor !== "rgba(0, 0, 0, 0)") s.bg = cs.backgroundColor
      if (cs.backgroundImage !== "none") s.bgi = cs.backgroundImage.slice(0, 600)
      if (cs.borderRadius !== "0px") s.radius = cs.borderRadius
      for (const side of ["Top", "Right", "Bottom", "Left"]) {
        const w = cs[`border${side}Width`]
        if (w !== "0px" && cs[`border${side}Style`] !== "none") s[`b${side[0]}`] = `${w} ${cs[`border${side}Style`]} ${cs[`border${side}Color`]}`
      }
      if (cs.outlineStyle !== "none" && cs.outlineWidth !== "0px") s.outline = `${cs.outlineWidth} ${cs.outlineStyle} ${cs.outlineColor} off ${cs.outlineOffset}`
      if (cs.boxShadow !== "none") s.shadow = cs.boxShadow
      if (cs.opacity !== "1") s.opacity = cs.opacity
      if (cs.backdropFilter && cs.backdropFilter !== "none") s.backdrop = cs.backdropFilter
      if (cs.filter !== "none") s.filter = cs.filter
      if (cs.mixBlendMode !== "normal") s.blend = cs.mixBlendMode
      if (cs.transform !== "none") s.transform = cs.transform
      if (cs.overflow !== "visible") s.overflow = cs.overflow
      if (cs.maskImage && cs.maskImage !== "none") s.mask = cs.maskImage.slice(0, 300)
      if (cs.clipPath !== "none") s.clip = cs.clipPath.slice(0, 200)
      if (cs.position === "absolute" || cs.position === "fixed") s.pos = cs.position
      if (cs.display.includes("flex")) s.flex = `${cs.flexDirection} gap ${cs.gap} jc ${cs.justifyContent} ai ${cs.alignItems}`
      if (cs.display.includes("grid")) s.grid = `${cs.gridTemplateColumns} gap ${cs.gap}`
      const pad = [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft]
      if (pad.some((v) => v !== "0px")) s.pad = pad.join(" ")
      // text directly in this element
      const texts = []
      for (const c of el.childNodes) {
        if (c.nodeType === 3 && c.textContent.trim()) {
          const range = document.createRange(); range.selectNodeContents(c)
          const rr = range.getBoundingClientRect()
          const lines = [...range.getClientRects()].length
          texts.push({ t: c.textContent.replace(/\s+/g, " ").trim(), x: r1(rr.left - B.left), y: r1(rr.top - B.top), w: r1(rr.width), h: r1(rr.height), lines })
        }
      }
      if (texts.length) {
        n.text = texts
        s.font = `${cs.fontWeight} ${cs.fontSize}/${cs.lineHeight} ${cs.fontFamily.split(",")[0].replace(/"/g, "")}`
        if (cs.letterSpacing !== "normal") s.ls = cs.letterSpacing
        s.color = cs.color
        if (cs.textAlign !== "start" && cs.textAlign !== "left") s.align = cs.textAlign
        if (cs.fontVariantNumeric !== "normal") s.num = cs.fontVariantNumeric
        if (cs.textTransform !== "none") s.tt = cs.textTransform
        if (cs.whiteSpace !== "normal") s.ws = cs.whiteSpace
      }
      if (Object.keys(s).length) n.s = s
      if (el.tagName === "IMG") { n.src = el.getAttribute("src"); n.fit = cs.objectFit; if (cs.objectPosition !== "50% 50%") n.fitPos = cs.objectPosition }
      if (el.tagName === "CANVAS") n.canvas = true
      nodes.push(n)
      if (el.tagName.toLowerCase() === "svg") {
        // the svg, with each shape's computed paint inlined, so it imports as vectors
        const clone = el.cloneNode(true)
        const src = el.querySelectorAll("*"), dst = clone.querySelectorAll("*")
        src.forEach((e, k) => {
          const c2 = getComputedStyle(e)
          const d = dst[k]
          for (const prop of ["fill", "stroke", "stroke-width", "opacity", "fill-opacity", "stroke-opacity", "stroke-dasharray", "stroke-linecap", "stroke-linejoin", "font-size", "font-weight", "font-family", "text-anchor", "letter-spacing", "mix-blend-mode", "filter"]) {
            const v = c2.getPropertyValue(prop)
            if (v && v !== "normal" && v !== "none" || prop === "fill" || prop === "stroke") d.setAttribute(prop, v)
          }
          if (c2.display === "none" || c2.visibility === "hidden") d.setAttribute("display", "none")
          d.removeAttribute("class"); d.removeAttribute("style")
        })
        const c0 = getComputedStyle(el)
        clone.setAttribute("width", r1(r.width)); clone.setAttribute("height", r1(r.height))
        if (!clone.getAttribute("viewBox")) clone.setAttribute("viewBox", `0 0 ${r1(r.width)} ${r1(r.height)}`)
        clone.removeAttribute("class"); clone.removeAttribute("style")
        if (c0.color) clone.setAttribute("color", c0.color)
        n.svg = clone.outerHTML.replace(/currentColor/g, c0.color)
        return
      }
      for (const c of el.children) visit(c, n.i, depth + 1)
    }
    for (const c of box.children) visit(c, -1, 0)
    out.push({
      id: fr.getAttribute("data-frame").split("/").pop(),
      key: fr.getAttribute("data-frame"),
      name: label ? label.textContent.trim() : "",
      section: section ? section.getAttribute("data-group") : "", variant: !!fr.querySelector(".cv-label .cv-variant"),
      w: r1(B.width), h: r1(B.height),
      boxBg: getComputedStyle(box).backgroundColor,
      nodes,
    })
  }
  return out
}

function outline(f) {
  const L = [`# ${f.id}  "${f.name}"  section: ${f.section}  ${f.w}x${f.h}  box bg ${f.boxBg}`]
  for (const n of f.nodes) {
    const pad = "  ".repeat(n.d)
    const head = `${n.tag}${n.part ? `[part=${n.part}]` : ""}${n.cls ? `.${n.cls.split(/\s+/).slice(0, 3).join(".")}` : ""}${n.aria ? ` aria="${n.aria}"` : ""}${n.data ? ` {${n.data.join(" ")}}` : ""}`
    const s = n.s || {}
    const bits = Object.entries(s).filter(([k]) => !["font", "color", "ls", "align", "num", "tt", "ws"].includes(k)).map(([k, v]) => `${k}:${v}`)
    let line = `${pad}${head} @${n.x},${n.y} ${n.w}x${n.h}${bits.length ? "  " + bits.join(" | ") : ""}`
    if (n.text) line += `\n${pad}  TEXT ${n.text.map((t) => `"${t.t}" @${t.x},${t.y} ${t.w}x${t.h}${t.lines > 1 ? ` (${t.lines} lines)` : ""}`).join(" + ")}  font:${s.font} color:${s.color}${s.ls ? ` ls:${s.ls}` : ""}${s.align ? ` align:${s.align}` : ""}${s.num ? ` num:${s.num}` : ""}${s.tt ? ` tt:${s.tt}` : ""}`
    if (n.src) line += `  src:${n.src} fit:${n.fit}${n.fitPos ? " " + n.fitPos : ""}`
    if (n.svg) line += `  SVG(${n.svg.length} chars, in json)`
    if (n.canvas) line += "  CANVAS"
    L.push(line)
  }
  return L.join("\n")
}

const index = []
for (const flow of FLOWS) {
  const page = await browser.newPage()
  await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 })
  await page.goto(`${base}/app.html#/r5/row/r5-${flow}`, { waitUntil: "load", timeout: 60000 })
  await wait(2500)
  const frames = await page.evaluate(walk)
  const dir = path.join(OUT, flow)
  fs.mkdirSync(dir, { recursive: true })
  for (const f of frames) {
    fs.writeFileSync(path.join(dir, `${f.id}.json`), JSON.stringify(f))
    fs.writeFileSync(path.join(dir, `${f.id}.txt`), outline(f))
    index.push({ flow, id: f.id, name: f.name, section: f.section, w: f.w, h: f.h, nodes: f.nodes.length })
  }
  await page.close()
  console.log(flow, frames.length)
}
fs.writeFileSync(path.join(OUT, "index.json"), JSON.stringify(index, null, 1))
await browser.close()
server.close()
