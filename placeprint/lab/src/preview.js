// A bare page that draws one print, for looking at the engine headless (scripts/shots.mjs) without
// the lab around it. ?kind=strands&lat=..&lon=..&name=..&reach=city&w=1200&zoom=1&x=0.5&y=0.5
// &design={json} (fields over the defaults). Sets window.__done (or window.__error).
import { Engine } from './render/engine.js'
import { momentsFor, snapAt, terrainFor } from './place/snapshot.js'
import { buildFields } from './fields/build.js'
import { LOOKS } from './asset/looks.js'
import { PLACES } from './asset/places.js'

const q = new URLSearchParams(location.search)
const kind = q.get('kind') || 'strands'
// ex=<place>-<reach>: one of the baked examples (its place and its moment, no weather fetched)
const ex = q.get('ex')
const exPlace = ex ? PLACES[ex.split('-')[0]] : null
const place = exPlace || { name: q.get('name') || 'Vancouver', admin: '', country: '', lat: Number(q.get('lat') || 49.2827), lon: Number(q.get('lon') || -123.1207) }
const reach = ex ? ex.split('-')[1] : q.get('reach') || 'city'
// the lab's own defaults (asset/adapter.jsx BASE), so a shot here matches a fresh template there
const BASE = {
  strands: { lines: 460, weight: 1, ground: 0.25, smear: 0.45, crisp: 0.6, glints: 0.5, polish: 0.7, dashes: true, index: true, height: 'raised', you: 'starglass', ...LOOKS.strands[0] },
}
const design = { kind, place, reach, light: q.get('light') || 'sky', ...BASE[kind], ...JSON.parse(q.get('design') || '{}') }
const w = Number(q.get('w') || 1200)
const h = Math.round(w * 1.5)
const dpr = Number(q.get('dpr') || 2)

async function main() {
  const canvas = document.createElement('canvas')
  canvas.style.width = `${w / dpr}px`
  canvas.style.height = `${h / dpr}px`
  document.body.appendChild(canvas)
  const t0 = performance.now()
  if (ex) {
    const baked = await fetch(`/examples/${ex}.json`).then((r) => r.json())
    design.snap = baked.snap
  }
  const [terrain, moments] = await Promise.all([terrainFor(place, reach, Number(q.get('n') || 768)), ex ? null : momentsFor(place, reach)])
  if (!ex) design.snap = snapAt(moments, Number(q.get('hour') || 0))
  const fields = buildFields(terrain, design.snap, place, reach)
  const engine = new Engine(canvas)
  const td = performance.now()
  const P = engine.draw(design, { key: 'k', terrain, fields }, { width: w, height: h, dpr, view: { x: Number(q.get('x') || 0.5), y: Number(q.get('y') || 0.5), zoom: Number(q.get('zoom') || 1) }, tilt: [Number(q.get('tx') || 0), Number(q.get('ty') || 0)] })
  const drawMs = Math.round(performance.now() - td)
  window.__facts = { at: design.snap.at, drawMs, ...P.facts, readings: fields.readings, terrain: { min: terrain.min, max: terrain.max, lo: terrain.lo, hi: terrain.hi, z: terrain.z, sea: terrain.sea }, ms: Math.round(performance.now() - t0) }
  window.__done = true
}
main().catch((e) => {
  window.__error = String(e && e.message ? e.message : e)
  document.body.textContent = window.__error
})
