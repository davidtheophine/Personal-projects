// The film's stage (1920 × 1080, or another format's: format.js). Its layers, back to front:
//   the shadow   the release page's own, under the print whenever it lies flat on the page (one for
//                the story's print, the levels' and the places', so nothing steps between them)
//   the story    the print being made (story.js), drawn by the print's own shader through the film's eye
//   the paper    the levels' own print with its words (app/levels-art.js), coming in over the story's
//                last frame: the same print, so all that changes is its words arriving
//   the levels   the release page's 3D view (app/Levels.jsx View), posed each frame from the timeline;
//                it holds the places' prints too, for the cuts at the end, and the poster at the end with
//                its name giving way to the line (script.js LINE)
import * as THREE from 'three'
import { View } from '../app/Levels.jsx'
import { LEVELS, levelsOf } from '../app/levels-art.js'
import { Engine } from '../src/render/engine.js'
import { drawWords } from '../src/asset/words.jsx'
import { canvasOf, designOf, engineOf, fontsReady, poster } from './designs.js'
import { makeStory, headingAcross } from './story.js'
import { FORMAT } from './format.js'
import { FLAT, HERO, LAYOUT, LINE, MONTAGE, PITCH, RAD, STORY_AT, cameraKeys, cameraOf, frameAt, glossAt, lineAt, storyAt } from './script.js'

export const STAGE = { w: FORMAT.w, h: FORMAT.h }
// the print on the page: 600 × 900 css px (16:9), in the middle of the stage (its star at the stage's middle)
export const RECT = FORMAT.rect
export const DPR = 2 // the levels draw their print at its size at 2× (levels-art.js: min(DPR, 2600 / its height))
// drawn sharp (paused, or exported), the story's drawn at twice that and the screen takes it down: its
// strands, seen far off and edge on, come closer than a pixel, and one sample each would shimmer
// (?ss=1 to see it without; 3× would be past the GPU's largest canvas, which crops the picture silently)
const STORY_SS = new URLSearchParams(location.search).get('ss') === '1' ? 1 : 2
const HEADROOM = 1.15 // the places' prints, drawn bigger, so the push in stays sharp
const N = LEVELS.length
// the light on the print as the stack turns: its gloss drawn again from the eye's way in the print's
// own frame (the engine's tilt), this much of the true way (the release page keeps it still; the
// switch turns it off)
export const LIGHT = { sway: 0.55 }
const WHOLE = { x: 0.5, y: 0.5, zoom: 1 }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

// --- the stack's framing: as View.fit, but over the film's turn alone, with room for its names ---
const GAP = FORMAT.gap || 0.42 // (Levels.jsx GAP, or the format's: the view's own, v.gap)
const heights = (room) => {
  const span = (N - 1) * GAP + room
  return LEVELS.map((_, i) => span / 2 - i * GAP - (i === N - 1 ? room : 0))
}
const X = new THREE.Vector3(1, 0, 0)
const Z = new THREE.Vector3(0, 0, 1)
const tilt = (pitch, yaw, out = new THREE.Quaternion()) => out.setFromAxisAngle(X, -(90 - pitch) * RAD).multiply(new THREE.Quaternion().setFromAxisAngle(Z, yaw))
// css px kept clear round the open stack: the names' column (340 wide, 44 from it) and its margins
export const FRAME = FORMAT.frame
function fitFilm(v, room) {
  const { w, h } = v.size
  const u = v.unit
  const q = new THREE.Quaternion()
  const p = new THREE.Vector3()
  let r = 0
  let top = -Infinity
  let bottom = Infinity
  const zz = heights(room)
  const zs = [zz[0] + 0.17, zz[N - 1] - 0.15] // (the drawing's posts over and under it)
  for (let a = -60; a <= 0; a += 4) {
    tilt(PITCH, a * RAD, q)
    for (const z of zs)
      for (const x of [-0.5, 0.5])
        for (const y of [-0.75, 0.75]) {
          p.set(x, y, z).applyQuaternion(q)
          r = Math.max(r, Math.abs(p.x))
          top = Math.max(top, p.y)
          bottom = Math.min(bottom, p.y)
        }
  }
  const roomW = w - FRAME.left - FRAME.namesW
  const roomH = h - FRAME.top - FRAME.bottom
  const s = Math.min(roomW / (2 * r), roomH / (top - bottom)) * u * 0.94
  v.s1 = s
  const cx = FRAME.left + roomW / 2 - w / 2
  const cy = FRAME.top + roomH / 2 - h / 2
  v.p1 = { x: cx * u, y: -cy * u - ((top + bottom) / 2) * s }
}

function printTexture(canvas) {
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.minFilter = THREE.LinearFilter
  t.generateMipmaps = false
  return t
}

// --- where the story's eye goes on this place's ground ---
/** the ground's height (print widths, risen) at a world point, from the levels' height map */
function groundAt(g, x, y) {
  const { data, w, h } = g.tex
  const u = clamp((x + 0.5) * w - 0.5, 0, w - 1.001)
  const v = clamp((y / 1.5 + 0.5) * h - 0.5, 0, h - 1.001)
  const i = Math.floor(u)
  const j = Math.floor(v)
  const fx = u - i
  const fy = v - j
  const a = data[j * w + i]
  const b = data[j * w + i + 1]
  const c = data[(j + 1) * w + i]
  const e = data[(j + 1) * w + i + 1]
  return ((a + (b - a) * fx) * (1 - fy) + (c + (e - c) * fx) * fy) * g.tall
}
/**
 * The place as the story's camera needs it: the heading that runs the wind left to right, the
 * ground's highest point on the print, and a point on its flank facing the eye (where it goes close),
 * part way down from the top and a little upwind, where the strands bend round it.
 */
function placeOf(g, wind, along = false) {
  const { data, w, h } = g.tex
  let best = -1
  let bi = 0
  // (the highest point a little inside the print, so the eye isn't sent to its edge)
  for (let j = Math.floor(h * 0.12); j < h * 0.88; j++)
    for (let i = Math.floor(w * 0.12); i < w * 0.88; i++)
      if (data[j * w + i] > best) {
        best = data[j * w + i]
        bi = j * w + i
      }
  const peak = [((bi % w) + 0.5) / w - 0.5, ((Math.floor(bi / w) + 0.5) / h - 0.5) * 1.5, 0]
  peak[2] = groundAt(g, peak[0], peak[1])
  const hw = headingAcross(wind)
  // toward the eye (it stands back from where it looks, against its heading) and a little upwind (the
  // eye looks across the wind, or, in an upright frame, down it: script.js cameraKeys)
  const hd = (along ? 0 : hw) + 12 * RAD
  const back = [-Math.sin(hd), -Math.cos(hd)]
  const dir = [back[0] * 0.8 - wind[0] * 0.6, back[1] * 0.8 - wind[1] * 0.6]
  const dl = Math.hypot(dir[0], dir[1])
  const step = [dir[0] / dl, dir[1] / dl]
  let flank = [peak[0], peak[1], peak[2]]
  for (let s = 0; s < 0.6; s += 0.005) {
    const x = clamp(peak[0] + step[0] * s, -0.38, 0.38)
    const y = clamp(peak[1] + step[1] * s, -0.6, 0.6)
    flank = [x, y, groundAt(g, x, y)]
    if (flank[2] < peak[2] * 0.3) break // (low on it, where its colours are deep)
  }
  return { hw, peak, flank, wind, along: 0.6133 * (flank[0] * wind[0] + flank[1] * wind[1]) }
}

/**
 * Make the film on its stage. els: { story (its canvas), paper (the print's canvas over it), shade
 * (the shadow), box (the .lv root), gl (where the view's canvas goes), ink (the .lv-ink canvas), names
 * (the six .lv-name boxes), data (the .lv-data box) }. progress(words) says what it's making.
 * Resolves to { render(t, { dpr }), info }.
 */
export async function makeFilm(els, progress = () => {}) {
  await fontsReady()
  const say = (w) => progress(w)
  const { w: SW, h: SH } = STAGE
  const W = Math.round(RECT.w * DPR)
  const H = Math.round(RECT.h * DPR)

  // the hero: its print, its levels (the words set as its print sets them), and its story
  say('The print')
  // (a print wider than the stage, its sides off it, has its name set smaller, so the name keeps the
  // print's own margin inside the frame: format.js nameSize)
  const sized = (d) => (FORMAT.nameSize ? { ...d, nameSize: FORMAT.nameSize } : d)
  const heroD = sized(await designOf(HERO.id, HERO.reach, HERO.colour, LAYOUT))
  const hero = await poster(heroD, { W, H, dpr: DPR })
  say('Its levels')
  const art = await levelsOf(heroD, RECT, 'dark', { fills: hero.fills, ink: hero.ink })
  say('Its story')
  const story = makeStory(new Engine(els.story, { preserve: false }), hero.design, hero.scene, art)
  const P = { ...placeOf(art.ground, story.wind, FORMAT.along), advect: story.advect, sun: story.sun, heightAt: (x, y) => groundAt(art.ground, x, y), aspect: SW / SH }
  const cam = cameraOf(cameraKeys(P))
  globalThis.__filmCam = cam // (for scripts/film-shot.mjs --flow: how fast the camera moves the picture)
  // the levels' print, word for word, for the words to come in on
  els.paper.width = art.paper.width
  els.paper.height = art.paper.height
  els.paper.getContext('2d').drawImage(art.paper, 0, 0)

  // the view, posed by the film
  const room = Math.max(0.04, Math.min(0.3, art.ground.tall))
  const hooks = { names: () => els.names, ink: () => els.ink, data: () => els.data, root: () => els.box, onSolo: () => {}, onLanded: () => {}, onHover: () => {}, onTurned: () => {} }
  const canvas = document.createElement('canvas')
  els.gl.appendChild(canvas)
  const v = new View(canvas, hooks)
  v.kick = () => {} // (the film is its clock)
  v.px = (x) => x // (and its words move smoothly, not a whole pixel at a time)
  v.sizePx = 15 // (the drawing's sizes, big enough to read in a film)
  v.room = () => room
  if (FORMAT.gap) v.gap = FORMAT.gap // (the levels further apart in an upright frame, so the stack stands taller)
  const fit = v.fit
  v.fit = () => {
    fit.call(v)
    fitFilm(v, room)
  }
  v.setSize(SW, SH, RECT)
  v.setTheme('dark')
  v.setArt(art)
  v.shown.forEach((x) => x.snap(1))
  const sheet = v.items[0]
  const heroTex = sheet.sheet.uniforms.map.value
  const s0 = v.s0
  els.names.forEach((el, i) => {
    const span = el && el.querySelector('.lv-words span')
    // (the colours' line says what the winds bring them: the warmth of their air)
    if (span) span.textContent = art.words[LEVELS[i].key].short.replace(/ and the winds$/, ' and the winds’ warmth')
  })

  // a print drawn again for a tilt (the eye's offset over it), its words set as they were, into a
  // canvas of its own size and that canvas's texture
  const litOf = (w, h) => {
    const into = { canvas: canvasOf(w, h), tex: null, p: null, tilt: null }
    into.tex = printTexture(into.canvas)
    into.tex.anisotropy = v.aniso
    return into
  }
  const lightOn = (into, p, tl, w, h, dpr) => {
    if (into.p === p && Math.abs(into.tilt[0] - tl[0]) < 1e-4 && Math.abs(into.tilt[1] - tl[1]) < 1e-4) return into.tex
    into.p = p
    into.tilt = tl
    const eng = engineOf()
    const L = p.layout
    eng.draw(p.design, p.scene, { width: w, height: h, dpr, view: WHOLE, tilt: tl, quiet: L.quiet && L.quiet.length ? L.quiet : undefined })
    const ctx = into.canvas.getContext('2d')
    ctx.drawImage(eng.canvas, 0, 0)
    drawWords(ctx, L, p.fills, p.ink, w / L.w)
    into.tex.needsUpdate = true
    return into.tex
  }
  // the hero's, for the eye's way as the stack turns
  const lit = litOf(W, H)

  // the poster at the end, its name giving way to the line: the line set in the name's place as the name
  // is set (its own print, for the words' places, inks and the strands' quiet under them), the two drawn
  // together, each word at its own strength and rise (script.js lineAt)
  say('The line')
  // (in an upright frame a little smaller than a name, so it keeps clear of the Reels buttons on the right: format.js lineSize)
  const said = await poster({ ...heroD, title: LINE.text, ...(FORMAT.lineSize ? { nameSize: FORMAT.lineSize } : {}) }, { W, H, dpr: DPR })
  const lined = litOf(W, H)
  // (a group's ink at a strength: drawWords takes its alpha from the group, 0 as 1, so a word all gone isn't drawn)
  const faint = (fills, a) =>
    fills && Object.fromEntries(Object.entries(fills).map(([k, g]) => [k, g && { ...g, haloA: (g.haloA || 0) * a, alpha: { name: ((g.alpha && g.alpha.name) || 1) * a, small: ((g.alpha && g.alpha.small) || 1) * a, big: ((g.alpha && g.alpha.big) || 1) * a } }]))
  const wordsOf = (ctx, p, at) => {
    const L = p.layout
    let i = 0
    for (const t of L.items) {
      const s = at(t, t.role === 'name' ? i++ : null)
      if (s.a < 0.004) continue
      const one = { ...t, y: t.y + s.dy, opacity: (t.opacity ?? 1) * s.a }
      drawWords(ctx, { ...L, items: [one] }, faint(p.fills, s.a), p.ink, W / L.w)
    }
  }
  const lineOn = (k, tl) => {
    const key = [k.out.a, k.out.dy, k.rise, ...[0, 1, 2, 3].flatMap((i) => [k.line(i).a, k.line(i).dy]), tl[0], tl[1]].map((x) => x.toFixed(5)).join(' ')
    if (lined.key === key) return lined.tex
    lined.key = key
    const eng = engineOf()
    const draw = (p) => {
      const L = p.layout
      eng.draw(p.design, p.scene, { width: W, height: H, dpr: DPR, view: WHOLE, tilt: tl, quiet: L.quiet && L.quiet.length ? L.quiet : undefined })
    }
    const ctx = lined.canvas.getContext('2d')
    // the print, its strands quiet under the name, then under the line
    if (k.rise < 1) {
      draw(hero)
      ctx.drawImage(eng.canvas, 0, 0)
    }
    if (k.rise > 0) {
      draw(said)
      ctx.globalAlpha = k.rise
      ctx.drawImage(eng.canvas, 0, 0)
      ctx.globalAlpha = 1
    }
    // the place's words going, the line's coming (the name's lines, then the weather under them)
    const names = said.layout.items.filter((t) => t.role === 'name').length
    wordsOf(ctx, hero, () => k.out)
    wordsOf(ctx, said, (t, i) => k.line(i === null ? names : i))
    lined.tex.needsUpdate = true
    return lined.tex
  }
  const eye = new THREE.Vector3()
  const back = new THREE.Quaternion()
  const relight = () => {
    const obj = sheet.obj
    eye.copy(v.camera.position).sub(obj.position).applyQuaternion(back.copy(obj.quaternion).invert()).normalize()
    const k = LIGHT.sway * clamp(v.open.x / 0.2, 0, 1) * (1.25 / 2.2)
    const tl = [clamp((k * eye.x) / Math.max(eye.z, 0.2), -1, 1), clamp((k * eye.y) / Math.max(eye.z, 0.2), -1, 1)]
    return lightOn(lit, hero, tl, W, H, DPR)
  }

  // the places' prints, bigger than shown, so the push stays sharp (each kept as it was set, for the
  // light to run over)
  // (at most 3600 px tall: 26 prints the size of an upright stage, with room, would be 2.7 GB)
  const MDPR = Math.min(DPR * HEADROOM, 3600 / RECT.h)
  const MW = Math.round(RECT.w * MDPR)
  const MH = Math.round(RECT.h * MDPR)
  const montage = []
  for (const m of MONTAGE) {
    say(`${m.id}, ${m.reach}`)
    const d = sized(await designOf(m.id, m.reach, m.colour, m.layout || LAYOUT))
    const p = await poster(d, { W: MW, H: MH, dpr: MDPR })
    const t = printTexture(p.canvas)
    v.renderer.initTexture(t)
    montage.push({ ...m, tex: t, name: d.place.name, p })
  }
  const mlit = litOf(MW, MH)

  const opts = { light: true, clouds: true }
  const INK = [244, 244, 245]
  const GREY = [142, 142, 148]
  const show = (el, on) => {
    const s = on ? 'visible' : 'hidden'
    if (el.style.visibility !== s) el.style.visibility = s
  }
  let last = null
  function render(t, { dpr = DPR } = {}) {
    const f = frameAt(t)
    if (f.story) {
      const s = storyAt(f.t - STORY_AT, cam, P, opts.clouds) // (the story on its own clock)
      const ss = dpr >= DPR ? STORY_SS : 1
      story.draw(s, { width: Math.round(SW * dpr * ss), height: Math.round(SH * dpr * ss), dpr: dpr * ss })
      show(els.story, true)
      show(els.box, false)
      // (the levels' names too: the view gives each its own visibility, which a hidden box doesn't
      // override, so a jump back from the open stack would leave them over the story)
      for (const el of els.names) if (el) show(el, false)
      els.paper.style.opacity = s.paper.toFixed(4)
      show(els.paper, s.paper > 0)
      els.shade.style.opacity = clamp(s.shadow, 0, 1).toFixed(4)
      // (as big as the print looks from where the eye is: the ground starts as close as the places end)
      const k = FLAT / s.cam.d
      els.shade.style.transform = s.shadow > 0 && Math.abs(k - 1) > 1e-4 ? `scale(${k.toFixed(5)})` : ''
      last = { ...f, s }
      return last
    }
    show(els.story, false)
    show(els.paper, false)
    show(els.box, true)
    // the hero's print, or a place's
    sheet.sheet.uniforms.map.value = f.print >= 0 ? montage[f.print].tex : heroTex
    v.s0 = s0 * f.zoom
    const turned = opts.light && f.open > 1e-4 && f.print < 0
    v.open.x = f.open
    v.open.v = f.openV
    v.pitch.x = f.pitch
    v.yaw = f.yaw
    for (let i = 0; i < N; i++) {
      v.pull[i].x = f.pull[i]
      v.look[i].x = f.look[i]
    }
    v.inspect.x = f.inspect
    v.layout()
    // (its shadow is the stage's, so it's one and the same under every flat print)
    els.shade.style.opacity = v.shade.material.opacity.toFixed(4)
    els.shade.style.transform = f.zoom !== 1 ? `scale(${f.zoom.toFixed(5)})` : ''
    v.shade.visible = false
    const k = f.print < 0 ? lineAt(f.t) : null
    if (turned) sheet.sheet.uniforms.map.value = relight()
    else if (k) sheet.sheet.uniforms.map.value = lineOn(k, (opts.light && glossAt(f.t)) || [0, 0])
    else if (opts.light) {
      // (the light running on over the flat prints, the hero's and then each place's)
      const g = glossAt(t)
      if (g) sheet.sheet.uniforms.map.value = f.print >= 0 ? lightOn(mlit, montage[f.print].p, g, MW, MH, MDPR) : lightOn(lit, hero, g, W, H, DPR)
    }
    v.renderer.render(v.scene, v.camera)
    v.annotate()
    // (the names under the pointer stay ink, the rest go grey, as .lv-names.some has it)
    els.names.forEach((el, i) => {
      const b = el && el.firstElementChild && el.firstElementChild.firstElementChild
      if (!b) return
      const g = f.inspect * (1 - Math.min(1, f.look[i]))
      b.style.color = `rgb(${INK.map((c, j) => Math.round(c + (GREY[j] - c) * g)).join(', ')})`
    })
    last = f
    return f
  }
  const info = {
    place: hero.design.place.name,
    wind: story.wind,
    hw: P.hw / RAD,
    peak: P.peak,
    flank: P.flank,
    along: P.along,
    ground: { top: art.ground.top, low: art.ground.low, tall: art.ground.tall, ex: art.ground.ex, step: art.ground.step },
    light: art.light3,
    plasterL: story.plasterL,
    advect: story.advect,
    flowK: story.flowK,
    room,
    montage: montage.map((m) => `${m.name} · ${m.colour}`),
    words: Object.fromEntries(LEVELS.map((L) => [L.key, art.words[L.key].short])),
  }
  return { render, info, last: () => last, setLight: (on) => (opts.light = !!on), setClouds: (on) => (opts.clouds = !!on) }
}
