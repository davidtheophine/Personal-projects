// The levels of a print, for the release page's 3D view. Each is drawn by the same engine, from the
// same ground and weather, as the print itself (shaders.js uLayer), so they are what it's made of,
// not pictures of it. Top to bottom:
//   the print     everything, with its words, exactly as on the page
//   the light     the sun's (or the moon's) streak on the strands, on black
//   the strands   the threads alone, on a clear film (so the colours show through from above)
//   the colours   the colourway mixed from the height and the winds, before any strand
//   the wind      the forecast's points, each an arrow with its speed, over the warm and cold air
//   the ground    the height, as a plaster relief with a line every so many metres
import { Engine } from '../src/render/engine.js'
import { drawWithWords } from '../src/asset/prints.js'
import { drawWords, momentOf } from '../src/asset/words.jsx'
import { hex3, lightFor, paramsFor, rampOf } from '../src/render/params.js'
import { bs } from '../src/fields/strands.js'
import { blur, nice } from '../src/fields/grid.js'
import { windVector } from '../src/place/weather.js'
import { sceneFor, withSnap } from '../src/asset/scene.js'
import { keyOf } from '../src/lab/vary.js'

export const LEVELS = [
  { key: 'print', name: 'The print' },
  { key: 'light', name: 'The light' },
  { key: 'strands', name: 'The strands' },
  { key: 'colours', name: 'The colours' },
  { key: 'wind', name: 'The wind' },
  { key: 'ground', name: 'The ground' },
]
const LAYER = { colours: 1, strands: 2, light: 3 }

// the print's art coords (0..1 across, 0..1 up) and its ground's field uv, as the shader maps them:
// the poster takes the square's middle two thirds across, a little inside its edge
const ACROSS = (2 / 3) * 0.92
const DOWN = 0.92
export const fieldOf = (ax, ay) => [0.5 + (ax - 0.5) * ACROSS, 0.5 + (ay - 0.5) * DOWN]
const artOf = (fu, fv) => [0.5 + (fu - 0.5) / ACROSS, 0.5 + (fv - 0.5) / DOWN]

const canvasOf = (w, h) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

let engine = null
const engineOf = () => engine || (engine = new Engine(canvasOf(8, 8), { preserve: true }))
const copyOf = (src, w, h) => {
  const c = canvasOf(w, h)
  c.getContext('2d').drawImage(src, 0, 0)
  return c
}

// --- the print, and the three levels the engine draws on their own ---
function paperArt(eng, d, scene, W, H, dpr, inked) {
  const { layout, ink, fills } = drawWithWords(eng, d, scene, { width: W, height: H, dpr, view: { x: 0.5, y: 0.5, zoom: 1 }, tilt: [0, 0] })
  const c = copyOf(eng.canvas, W, H)
  // the words as the stage sets them (its ink, measured on the same small print), plus-lighter
  drawWords(c.getContext('2d'), layout, (inked && inked.fills) || fills, (inked && inked.ink) || ink, W / layout.w)
  return c
}
function layerArt(eng, d, scene, layer, W, H, dpr) {
  eng.draw(d, scene, { width: W, height: H, dpr, view: { x: 0.5, y: 0.5, zoom: 1 }, tilt: [0, 0], layer })
  return copyOf(eng.canvas, W, H)
}

// --- the wind: the forecast's own points, each an arrow the way it blows with its speed beside it,
// over the warm and cold air it brings (the print's own tints). A clear sheet, so the ground shows
// through it from above ---
function windPoints(d) {
  const { g, air: A } = d.snap
  const out = []
  for (let j = 0; j < g; j++)
    for (let i = 0; i < g; i++) {
      const k = j * g + i
      const [ax, ay] = artOf(g === 1 ? 0.5 : i / (g - 1), g === 1 ? 0.5 : j / (g - 1))
      if (ax < 0.05 || ax > 0.95 || ay < 0.04 || ay > 0.96) continue
      const s = A.ws[k]
      const from = A.wd[k]
      if (!Number.isFinite(s) || !Number.isFinite(from)) continue
      const w = windVector(s, from)
      out.push({ ax, ay, s, u: w.u, v: w.v })
    }
  return out
}

function arrow(ctx, x, y, dx, dy, L, w, head) {
  const ex = x + dx * L
  const ey = y + dy * L
  ctx.lineWidth = w
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(ex - dx * head * 0.7, ey - dy * head * 0.7)
  ctx.stroke()
  const hw = head * 0.4
  ctx.beginPath()
  ctx.moveTo(ex, ey)
  ctx.lineTo(ex - dx * head - dy * hw, ey - dy * head + dx * hw)
  ctx.lineTo(ex - dx * head * 0.78, ey - dy * head * 0.78)
  ctx.lineTo(ex - dx * head + dy * hw, ey - dy * head - dx * hw)
  ctx.closePath()
  ctx.fill()
}

function windArt(d, scene, SF, ink, W = 1400) {
  const H = Math.round(W * 1.5)
  const c = canvasOf(W, H)
  const ctx = c.getContext('2d')
  const F = scene.fields
  // the warm and cold air, soft (it's the weather's scale, tens of km)
  if (SF) {
    const R = rampOf(d.ramp)
    const warm = hex3(R.warm || '#E2558D').map((v) => Math.round(v * 255))
    const cold = hex3(R.cold || '#38A8E0').map((v) => Math.round(v * 255))
    const w = 120
    const h = 180
    const small = canvasOf(w, h)
    const sctx = small.getContext('2d')
    const img = sctx.createImageData(w, h)
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const [fu, fv] = fieldOf((i + 0.5) / w, 1 - (j + 0.5) / h)
        const b = bs(SF.data2, SF.n, 1, fu, fv)
        const col = b > 0 ? warm : cold
        const k = (j * w + i) * 4
        img.data[k] = col[0]
        img.data[k + 1] = col[1]
        img.data[k + 2] = col[2]
        img.data[k + 3] = Math.round(255 * 0.62 * smooth(0.04, 1, Math.abs(b)))
      }
    sctx.putImageData(img, 0, 0)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(small, 0, 0, W, H)
  }
  const pts = windPoints(d)
  const g = d.snap.g
  const gap = g > 1 ? (1 / (g - 1) / ACROSS) * W : W * 0.4 // px between the points
  const fast = Math.max(8, ...pts.map((p) => p.s))
  const halo = ink === '#FFFFFF' ? 'rgba(0, 0, 0, 0.6)' : 'rgba(255, 255, 255, 0.75)'
  // each point: a dot where it was forecast, an arrow from it the way the wind blows (longer when
  // faster), and its speed upwind of the dot
  const R = W * 0.0062
  const marks = pts.map((p) => {
    const x = p.ax * W
    const y = (1 - p.ay) * H
    const l = Math.hypot(p.u, p.v)
    const dx = l > 1e-6 ? p.u / l : 0
    const dy = l > 1e-6 ? -p.v / l : 0
    const L = Math.min(gap * 0.72, gap * (0.26 + 0.46 * (p.s / fast)))
    const off = W * 0.04
    return { x, y, dx, dy, L, still: l <= 1e-6, s: p.s, tx: x - (l > 1e-6 ? dx : 0) * off, ty: y - (l > 1e-6 ? dy : 1) * off }
  })
  // how near a spot is to any of them (its arrow, its dot or its number)
  const near = (x, y) => {
    let best = Infinity
    for (const m of marks) {
      const ex = m.x + m.dx * (m.L + W * 0.012)
      const ey = m.y + m.dy * (m.L + W * 0.012)
      const vx = ex - m.x
      const vy = ey - m.y
      const t = Math.max(0, Math.min(1, ((x - m.x) * vx + (y - m.y) * vy) / Math.max(1e-6, vx * vx + vy * vy)))
      best = Math.min(best, Math.hypot(x - m.x - vx * t, y - m.y - vy * t), Math.hypot(x - m.tx, y - m.ty))
    }
    return best
  }
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  // between them, the wind as the print has it (smoothed from the points), finer and fainter, kept
  // clear of the points' own marks
  const nx = 9
  const ny = 13
  const step = W / nx
  ctx.strokeStyle = ink
  ctx.fillStyle = ink
  ctx.globalAlpha = 0.42
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const ax = (i + 0.5) / nx
      const ay = (j + 0.5) / ny
      if (near(ax * W, (1 - ay) * H) < step * 0.62) continue
      const [fu, fv] = fieldOf(ax, ay)
      const u = bs(F.wind, F.n, 0, fu, fv)
      const v = bs(F.wind, F.n, 1, fu, fv)
      const l = Math.hypot(u, v) || 1
      const L = step * (0.2 + 0.4 * Math.min(1, (l * 3.6) / fast))
      arrow(ctx, ax * W - ((u / l) * L) / 2, (1 - ay) * H + ((v / l) * L) / 2, u / l, -v / l, L, W * 0.0022, W * 0.01)
    }
  ctx.globalAlpha = 1
  // the points over them, each with a soft halo so it reads over the ground under it and the page
  ctx.font = `500 ${Math.round(W * 0.031)}px "IBM Plex Mono", ui-monospace, monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const draw = (extra) => {
    for (const m of marks) {
      ctx.beginPath()
      ctx.arc(m.x, m.y, R + extra, 0, Math.PI * 2)
      ctx.fill()
      if (!m.still) arrow(ctx, m.x + m.dx * W * 0.012, m.y + m.dy * W * 0.012, m.dx, m.dy, m.L, W * 0.005 + extra * 2, W * 0.021 + extra)
      const t = String(Math.round(m.s))
      if (extra) {
        ctx.lineWidth = extra * 2.2
        ctx.strokeText(t, m.tx, m.ty)
      }
      ctx.fillText(t, m.tx, m.ty)
    }
  }
  ctx.save()
  ctx.filter = `blur(${Math.round(W * 0.003)}px)`
  ctx.strokeStyle = halo
  ctx.fillStyle = halo
  draw(W * 0.003)
  ctx.restore()
  ctx.strokeStyle = ink
  ctx.fillStyle = ink
  draw(0)
  return { canvas: c, points: pts.length, slow: pts.length ? Math.min(...pts.map((p) => p.s)) : 0, fast: pts.length ? Math.max(...pts.map((p) => p.s)) : 0 }
}

// --- the ground: the height under the print as a relief (a grid of heights, and walls round it down
// to a base), drawn taller than life by a round factor when it's gentle, so it reads ---
const TALLER = [0.25, 1 / 3, 0.5, 0.75, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100, 150, 200]
export const BASE = 0.03 // the block's base under its lowest point (print widths)

function heightAt(t, u, v) {
  const x = Math.max(0, Math.min(t.n - 1.001, u * t.n - 0.5))
  const y = Math.max(0, Math.min(t.m - 1.001, v * t.m - 0.5))
  const i = Math.floor(x)
  const j = Math.floor(y)
  const fx = x - i
  const fy = y - j
  const D = t.data
  const a = D[j * t.n + i]
  const b = D[j * t.n + i + 1]
  const c = D[(j + 1) * t.n + i]
  const e = D[(j + 1) * t.n + i + 1]
  return (a + (b - a) * fx) * (1 - fy) + (c + (e - c) * fx) * fy
}

function groundArt(scene, { nx = 180, ny = 270, tx = 384, ty = 576, tall = 0.11 } = {}) {
  const { fields } = scene
  // smoothed a little first: the grid takes a height every two or three of the ground's cells, and the
  // ground's own speckle and terraces (where its flat parts were eased) shouldn't alias into it
  const terrain = { ...scene.terrain, ...blur(scene.terrain, 1.8) }
  const lo = Math.min(scene.terrain.lo, scene.terrain.hi - 4)
  const hi = Math.max(scene.terrain.hi, lo + 4)
  const metres = fields.cell * fields.n * ACROSS // the print's width on the ground
  const want = tall / ((hi - lo) / metres)
  let ex = TALLER[0]
  for (const e of TALLER) if (e <= want) ex = e
  const k = ex / metres // print widths per metre of height
  const cols = nx + 1
  const rows = ny + 1
  const pos = new Float32Array(cols * rows * 3)
  const uv = new Float32Array(cols * rows * 2)
  const hgt = new Float32Array(cols * rows)
  let top = -Infinity
  let low = Infinity
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const ax = i / nx
      const ay = j / ny
      const [fu, fv] = fieldOf(ax, ay)
      const raw = heightAt(terrain, fu, fv)
      const h = Math.max(lo, raw)
      const n = j * cols + i
      pos[n * 3] = ax - 0.5
      pos[n * 3 + 1] = (ay - 0.5) * 1.5
      pos[n * 3 + 2] = (h - lo) * k
      uv[n * 2] = ax
      uv[n * 2 + 1] = ay
      hgt[n] = h
      top = Math.max(top, raw)
      low = Math.min(low, raw)
    }
  // the same ground finer, for the light and the lines (read per pixel, so they're smooth)
  const tex = new Float32Array(tx * ty)
  for (let j = 0; j < ty; j++)
    for (let i = 0; i < tx; i++) {
      const [fu, fv] = fieldOf((i + 0.5) / tx, (j + 0.5) / ty)
      tex[j * tx + i] = (Math.max(lo, heightAt(terrain, fu, fv)) - lo) / (hi - lo)
    }
  const index = new Uint32Array(nx * ny * 6)
  let q = 0
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * cols + i
      const b = a + 1
      const c = a + cols
      const e = c + 1
      index.set([a, b, c, b, e, c], q)
      q += 6
    }
  // the walls: round the edge (south, east, north, west), each a strip from the surface down to the base
  const ring = []
  for (let i = 0; i <= nx; i++) ring.push([i, 0, 0, -1])
  for (let j = 0; j <= ny; j++) ring.push([nx, j, 1, 0])
  for (let i = nx; i >= 0; i--) ring.push([i, ny, 0, 1])
  for (let j = ny; j >= 0; j--) ring.push([0, j, -1, 0])
  const W = ring.length
  const wpos = new Float32Array(W * 2 * 3)
  const wnrm = new Float32Array(W * 2 * 3)
  const whgt = new Float32Array(W * 2)
  const wtop = new Float32Array(W * 2)
  ring.forEach(([i, j, nX, nY], r) => {
    const n = j * cols + i
    for (let s = 0; s < 2; s++) {
      const o = (r * 2 + s) * 3
      wpos[o] = pos[n * 3]
      wpos[o + 1] = pos[n * 3 + 1]
      wpos[o + 2] = s === 0 ? pos[n * 3 + 2] : -BASE
      wnrm[o] = nX
      wnrm[o + 1] = nY
      wnrm[o + 2] = 0
      whgt[r * 2 + s] = s === 0 ? hgt[n] : lo - BASE / k
      wtop[r * 2 + s] = s === 0 ? 1 : 0
    }
  })
  const windex = []
  for (let r = 0; r < W - 1; r++) {
    // (corners repeat with the next side's normal, so each side stays flat)
    if (ring[r][2] !== ring[r + 1][2] || ring[r][3] !== ring[r + 1][3]) continue
    const a = r * 2
    const b = a + 1
    const c = a + 2
    const e = a + 3
    windex.push(a, b, c, b, e, c)
  }
  return {
    cols,
    rows,
    pos,
    uv,
    hgt,
    index,
    tex: { data: tex, w: tx, h: ty },
    walls: { pos: wpos, nrm: wnrm, hgt: whgt, top: wtop, index: Uint32Array.from(windex) },
    lo,
    hi,
    top,
    low,
    ex,
    tall: (hi - lo) * k,
    k,
    across: metres,
    you: (Math.max(lo, heightAt(terrain, 0.5, 0.5)) - lo) * k, // the ground under you (the middle), at full height
    step: nice((hi - lo) / 14),
  }
}

// --- the words beside each level: what it is, from this print's own numbers ---
const DIR8 = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
const dirOf = (deg) => DIR8[Math.round((((deg % 360) + 360) % 360) / 45) % 8]
const metresOf = (m) => `${Math.round(m).toLocaleString('en-GB')} m`
const roundM = (m) => (Math.abs(m) >= 1000 ? Math.round(m / 10) * 10 : Math.abs(m) >= 100 ? Math.round(m / 5) * 5 : Math.round(m))
const tallerWords = (ex) =>
  ex === 1 ? 'true to scale' : ex === 0.5 ? 'half as tall as it is' : ex < 1 ? `${ex === 0.25 ? 'a quarter' : ex === 0.75 ? 'three quarters' : 'a third'} as tall as it is` : `drawn ${ex} times as tall`

function wordsOf(d, scene, P, ground, wind) {
  const r = scene.fields.readings
  const when = momentOf(d.snap.at, d.place.tz)
  const L = lightFor(d)
  const facts = P.facts
  const ramp = rampOf(d.ramp).label
  const lines = d.lines ?? 460
  const cloud = Number.isFinite(r.cloud) ? Math.round(r.cloud) : null
  const who = d.place.here ? 'where you are' : `at ${d.place.name}`
  const light =
    L.from === 'night'
      ? 'The night sky'
      : L.from === 'studio'
        ? 'A lamp to the north-west'
        : `The ${L.from === 'moon' ? 'moon' : 'sun'}, ${/below/.test(L.words || '') ? 'just under the horizon' : `${Math.round(L.alt)}° up`} in the ${dirOf(L.az)}`
  const sky = L.from === 'studio' || cloud == null ? '' : cloud < 35 ? ': sharp under a clear sky' : `: soft under ${cloud}% cloud`
  const rain = d.dashes !== false && r.rainChance >= 15
  const fray = d.index !== false && Number.isFinite(r.gust) && r.gust > r.wind + 12
  const frost = d.height === 'frost' && facts.frostLine != null
  const tint = { height: '', warmth: '', winds: ', tinted pink where the wind brings warmer air and blue where colder', all: ', and the warmth, tinted pink where the wind brings warmer air and blue where colder' }[d.colour] ?? ''
  const by = d.colour === 'warmth' ? 'the warmth' : 'the height'
  const deep = ground.low < -5
  const data = dataOf(d, scene, ground, wind, when, L, r)
  const words = {
    print: {
      short: `${d.place.name}, ${when.time}`,
      long: `All of it together, with the name and the weather printed over it, and the star ${who}.`,
    },
    light: {
      short: light,
      long: `${light}, catching the strands${sky}. The streak sits where its light would glance off them.`,
    },
    strands: {
      short: `${lines} across, along the wind`,
      long: `${lines} strands combed along the wind, closer where it’s faster and pushed aside by the hills${rain ? ', broken where rain is likely' : ''}${fray ? `, frayed where it gusts to ${Math.round(r.gust)} km/h` : ''}${frost ? `, white with frost above ${metresOf(roundM(facts.frostLine))}` : ''}.`,
    },
    colours: {
      short: `${ramp}, by ${by}${d.colour === 'winds' || d.colour === 'all' ? ' and the winds' : ''}`,
      long: `${ramp}: the higher the ground, the further along its colours${tint}.`.replace('the higher the ground', d.colour === 'warmth' ? 'the warmer the air' : 'the higher the ground'),
    },
    wind: {
      short: wind.points ? `${wind.points} forecast points, ${Math.round(wind.slow)}–${Math.round(wind.fast)} km/h` : 'The forecast',
      long: `The forecast for ${when.time}${wind.points ? ` at ${wind.points} points, each an arrow the way the wind blows with its speed in km/h` : ''}. Under them, pink where it brings warmer air and blue where colder.`,
    },
    ground: {
      short: `${metresOf(roundM(ground.top))} at the highest`,
      long: `The height of the ground, ${deep ? `from ${metresOf(roundM(ground.low))} under the sea ` : ''}up to ${metresOf(roundM(ground.top))}, a line every ${metresOf(ground.step)}, ${tallerWords(ground.ex)}. It sets the colours and turns the strands.`,
    },
  }
  for (const k of Object.keys(words)) words[k].data = data[k]
  return words
}

// --- what each level is made from: where its data comes from, and the numbers that shaped it here
// (rows of [what, value]; the last row of each says where it's from) ---
const kmh = (v) => `${Math.round(v)} km/h`
const deg = (v) => `${Math.round(v)}°`
function dataOf(d, scene, ground, wind, when, L, r) {
  const F = scene.fields
  const T = scene.terrain || {}
  const g = (d.snap && d.snap.g) || 0
  const km = ground.across >= 9500 ? `${Math.round(ground.across / 1000)} km` : `${(ground.across / 1000).toFixed(1)} km`
  const forecast = ['From', `Open-Meteo forecast, ${g} × ${g} points`]
  const has = (v) => Number.isFinite(v)
  const rows = (...xs) => xs.filter(Boolean)
  const p = d.place || {}
  return {
    print: rows(
      ['Place', p.name || 'Somewhere'],
      has(p.lat) && has(p.lon) && ['At', `${Math.abs(p.lat).toFixed(3)}° ${p.lat >= 0 ? 'N' : 'S'}, ${Math.abs(p.lon).toFixed(3)}° ${p.lon >= 0 ? 'E' : 'W'}`],
      ['Hour', `${when.time} ${when.zone}, ${when.date}`],
      ['Across', km],
      ['Size', '24 × 36 cm, 2400 × 3600 px'],
      ['Made of', 'the five levels under it'],
    ),
    light: rows(
      ['Light', L.from === 'night' ? 'none: the night sky' : L.from === 'studio' ? 'a lamp' : L.from === 'moon' ? 'the moon' : 'the sun'],
      has(L.alt) && L.from !== 'studio' && ['Height', `${deg(L.alt)} above the horizon`],
      has(L.az) && L.from !== 'studio' && ['Bearing', `${deg(L.az)}, ${dirOf(L.az)}`],
      has(r.cloud) && ['Cloud', `${Math.round(r.cloud)}% (softens the streak)`],
      ['From', 'worked out here from the place and the hour'],
    ),
    strands: rows(
      ['Strands', `${d.lines ?? 460} across`],
      has(r.wind) && ['Wind here', `${kmh(r.wind)} from the ${dirOf(r.windFrom)}`],
      F.speed && ['Across the print', `${Math.round(F.speed.min * 3.6)}–${kmh(F.speed.max * 3.6)}`],
      has(r.gust) && ['Gusts', kmh(r.gust)],
      has(r.rainChance) && ['Rain', `${Math.round(r.rainChance)}% chance`],
      ['Turned by', 'the slopes of the ground'],
      forecast,
    ),
    colours: rows(
      ['Colourway', rampOf(d.ramp).label],
      ['Height', `${roundM(Math.max(ground.low, 0)).toLocaleString('en-GB')}–${metresOf(roundM(ground.top))}`],
      F.temp && ['Air', `${Math.round(F.temp.min)}–${Math.round(F.temp.max)} °C`],
      (d.colour === 'winds' || d.colour === 'all') && ['Tint', 'pink: warmer air coming in, blue: colder'],
      ['From', 'the ground and the forecast together'],
    ),
    wind: rows(
      wind.points && ['Points', `${wind.points} on the print, of ${g * g}`],
      wind.points && ['Speeds', `${Math.round(wind.slow)}–${kmh(wind.fast)}`],
      has(r.temp) && ['Air here', `${Math.round(r.temp)} °C${has(r.pressure) ? `, ${Math.round(r.pressure)} hPa` : ''}`],
      r.weather && ['Sky', String(r.weather).toLowerCase()],
      ['Hour', `${when.time} ${when.zone}`],
      forecast,
    ),
    ground: rows(
      ['Highest', metresOf(roundM(ground.top))],
      ['Lowest', ground.low < -5 ? `${metresOf(roundM(-ground.low))} under the sea` : metresOf(roundM(Math.max(ground.low, 0)))],
      has(T.sea) && T.sea > 0.005 && ['Sea', `${Math.round(T.sea * 100)}% of it`],
      ['Across', km],
      ['Lines', `every ${metresOf(ground.step)}`],
      ['From', `Mapzen terrain tiles${has(T.z) ? `, zoom ${T.z}` : ''}`],
    ),
  }
}

// --- all of it, for a design at the size it shows on the stage (cached, so a hover can start it) ---
const made = new Map()
const grounds = new Map()
/**
 * The levels of a design: { paper, light, strands, colours (canvases), wind: { canvas, … }, ground,
 * words, size }. rect: the print's box on the stage (css px); theme: 'dark' | 'light' (the wind's ink).
 * inked: the stage's own word ink (usePrint at 360), so the words match it exactly.
 */
export function levelsOf(design, rect, theme, inked) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2600 / Math.max(rect.w, rect.h))
  const W = Math.max(64, Math.round(rect.w * dpr))
  const H = Math.max(96, Math.round(rect.h * dpr))
  const key = `${keyOf(design)}|${W}x${H}|${theme}|${inked ? keyOf(inked.fills || {}) : '-'}`
  if (made.has(key)) return made.get(key)
  const p = (async () => {
    const scene = await sceneFor(design, 768)
    const d = withSnap(design, scene)
    const eng = engineOf()
    const out = { key, size: [W, H], dpr }
    out.paper = paperArt(eng, d, scene, W, H, dpr, inked)
    await frame()
    // the levels at the print's size too, so on their own they're as sharp as it
    for (const k of ['light', 'strands', 'colours']) {
      out[k] = layerArt(eng, d, scene, LAYER[k], W, H, dpr)
      await frame()
    }
    const P = paramsFor(d, scene, { width: W, height: H, dpr })
    await document.fonts.load('500 32px "IBM Plex Mono"').catch(() => {})
    out.wind = windArt(d, scene, P.textures && P.textures.uSF, theme === 'light' ? '#0B0B0C' : '#FFFFFF')
    await frame()
    if (!grounds.has(scene.key)) {
      grounds.set(scene.key, groundArt(scene))
      if (grounds.size > 6) grounds.delete(grounds.keys().next().value)
    }
    out.ground = grounds.get(scene.key)
    out.light3 = lightFor(d) // the hour's light, for the relief
    out.words = wordsOf(d, scene, P, out.ground, out.wind)
    return out
  })()
  made.set(key, p)
  p.catch(() => made.delete(key))
  if (made.size > 8) made.delete(made.keys().next().value)
  return p
}
