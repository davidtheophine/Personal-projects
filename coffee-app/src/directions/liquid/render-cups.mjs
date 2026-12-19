// Offline renders of the cup (cupShader.ts) to PNG@2x in assets/, through this Mac's Chrome on its GPU.
//
//   node src/directions/liquid/render-cups.mjs            every still the screens and frames use
//   node src/directions/liquid/render-cups.mjs <name>     only the jobs whose name starts with it
//
// The same shader runs live in CupCanvas.tsx, so a still and the live cup are the same picture.
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { CUP_FRAG, CUP_VERT } from "./cupShader.ts"
import { toneOf } from "./tone.ts"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const OUT = path.join(HERE, "assets")
const PUPPETEER =
  process.env.PUPPETEER_CORE ||
  "/Users/david.theophine/conductor/workspaces/personal-projects/ushuaia/placeprint/lab/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js"
const { default: puppeteer } = await import(pathToFileURL(PUPPETEER).href)

const BAGS = ["geisha", "hambela", "pink"]
const STRENGTHS = [0, 0.25, 0.5, 0.75, 1]
/** A pour from the centre, frozen part-way out: what a still of a brew shows */
const POUR = [[0, 0, 0, 0.00011], [0.03, -0.02, 0.5, 0.00006]]

const jobs = []
const job = (name, o) => jobs.push({ name, css: 375, extent: 1.5, level: 1, bag: "geisha", strength: 0.5, time: 0, ripples: [], calm: 1, bubbles: 0.8, shadow: 1, seed: 1.3, ...o })
for (const bag of BAGS) {
  for (const s of STRENGTHS) job(`cup-${bag}-${Math.round(s * 100)}`, { bag, strength: s, seed: 1.3 + BAGS.indexOf(bag) })
  job(`brewing-${bag}`, { bag, level: 0.37, ripples: POUR, time: 1.05, bubbles: 0.5, seed: 2.1 + BAGS.indexOf(bag) })
  job(`small-${bag}`, { bag, css: 60, bubbles: 0.5, seed: 4 + BAGS.indexOf(bag) })
  job(`touch-${bag}`, { bag, ripples: [[0.28, -0.22, 0, 0.0005]], time: 0.7, seed: 5 + BAGS.indexOf(bag) })
}
job("empty", { level: 0 })
job("small-empty", { css: 60, level: 0 })
job("icon", { css: 512, extent: 1.32, bag: "hambela", strength: 0.62, shadow: 1, seed: 9 })

const only = process.argv[2]
const todo = jobs.filter((j) => !only || j.name.startsWith(only))

const browser = await puppeteer.launch({ channel: "chrome", headless: true, args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] })
try {
  const page = await browser.newPage()
  page.on("console", (m) => console.log("page:", m.text()))
  await page.setContent("<canvas id=c></canvas>")
  await page.evaluate(
    (vert, frag) => {
      const c = document.getElementById("c")
      const gl = c.getContext("webgl2", { premultipliedAlpha: true, preserveDrawingBuffer: true, alpha: true })
      const sh = (type, src) => {
        const s = gl.createShader(type)
        gl.shaderSource(s, src)
        gl.compileShader(s)
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
        return s
      }
      const prog = gl.createProgram()
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, vert))
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag))
      gl.linkProgram(prog)
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog))
      gl.useProgram(prog)
      const buf = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
      const loc = gl.getAttribLocation(prog, "aPos")
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
      window.draw = (j) => {
        const px = Math.round(j.css * 2)
        c.width = px
        c.height = px
        gl.viewport(0, 0, px, px)
        const u = (n) => gl.getUniformLocation(prog, n)
        gl.uniform2f(u("uRes"), px, px)
        gl.uniform1f(u("uExtent"), j.extent)
        gl.uniform1f(u("uLevel"), j.level)
        gl.uniform3fv(u("uSigma"), j.sigma)
        gl.uniform1f(u("uTime"), j.time)
        const rip = new Float32Array(16)
        j.ripples.forEach((r, i) => rip.set(r, i * 4))
        gl.uniform4fv(u("uRipple[0]"), rip)
        gl.uniform1f(u("uCalm"), j.calm)
        gl.uniform1f(u("uBubbles"), j.bubbles)
        gl.uniform1f(u("uSeed"), j.seed)
        gl.uniform1i(u("uSamples"), 3)
        gl.uniform1f(u("uShadow"), j.shadow)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        return c.toDataURL("image/png")
      }
    },
    CUP_VERT,
    CUP_FRAG,
  )
  fs.mkdirSync(OUT, { recursive: true })
  for (const j of todo) {
    const sigma = toneOf(j.bag, j.strength).sigma
    const url = await page.evaluate((jj) => window.draw(jj), { ...j, sigma })
    fs.writeFileSync(path.join(OUT, `${j.name}.png`), Buffer.from(url.split(",")[1], "base64"))
    console.log(`${j.name}.png`)
  }
} finally {
  await browser.close()
}
