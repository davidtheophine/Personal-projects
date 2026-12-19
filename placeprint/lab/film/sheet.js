// A contact sheet for picking the film's prints: every baked place (?set=places, at City and Region,
// in Lagoon), the film's own places (?set=film: each at every reach it's baked at, once in each of the
// three layouts, the colourways cycling) or one place in every colourway (?set=colours&ex=vancouver-city,
// or a film place's: &ex=hongkong-region), or the cuts as the film runs them (?set=montage). Sets
// window.__done.
import '../src/asset/fonts.css'
import { BAKED } from '../src/asset/places.js'
import { COLOURS, FILM_PLACES, LAYOUTS, colourOf, designOf, fontsReady, poster } from './designs.js'

// the film set's colourways, in turn
const SPREAD = ['lagoon', 'reef', 'emerald', 'berry', 'dusk', 'aurora', 'polar', 'abyss', 'pearl']

const q = new URLSearchParams(location.search)
const set = q.get('set') || 'places'
const W = Number(q.get('w') || 740)
const root = document.getElementById('root')

async function row(title, jobs, cols = 6) {
  const h = document.createElement('h2')
  h.textContent = title
  const grid = document.createElement('div')
  grid.className = 'grid'
  grid.style.setProperty('--cols', cols)
  root.append(h, grid)
  for (const [label, make] of jobs) {
    const fig = document.createElement('figure')
    const cap = document.createElement('figcaption')
    cap.textContent = label
    try {
      const d = await make()
      const { canvas } = await poster(d, { W, H: Math.round(W * 1.5), dpr: W / 740 })
      fig.append(canvas, cap)
    } catch (e) {
      cap.textContent = `${label}: ${e.message}`
      fig.append(cap)
    }
    grid.append(fig)
  }
}

async function main() {
  await fontsReady()
  if (set === 'places') {
    await row('City · Lagoon', BAKED.city.map((id) => [id, () => designOf(id, 'city')]))
    await row('Region · Lagoon', BAKED.region.map((id) => [id, () => designOf(id, 'region')]))
    await row('Sky · Lagoon', BAKED.sky.map((id) => [id, () => designOf(id, 'sky')]))
  } else if (set === 'film') {
    const prints = Object.entries(FILM_PLACES).flatMap(([id, p]) => p.reaches.map((reach) => ({ id, reach })))
    // each layout's row starts three colourways on, so every print shows in three of them
    for (const [r, key] of ['sentence', 'monument', 'line'].entries()) {
      const layout = LAYOUTS.find((l) => l.key === key)
      const jobs = prints.map(({ id, reach }, i) => {
        const c = colourOf(SPREAD[(i + 3 * r) % SPREAD.length])
        return [`${id} ${reach} · ${c.label}`, () => designOf(id, reach, c.key, key)]
      })
      await row(`${layout.label} · the film’s places`, jobs, 7)
    }
  } else if (set === 'montage') {
    // the cuts, in their order, as the film shows them
    const { LAYOUT, MONTAGE } = await import('./script.js')
    const jobs = MONTAGE.map((m, i) => [`${i + 1} · ${m.id} ${m.reach} · ${colourOf(m.colour).label} · ${m.layout || LAYOUT}`, () => designOf(m.id, m.reach, m.colour, m.layout || LAYOUT)])
    await row('The cuts, in order', jobs, 8)
  } else {
    const [id, reach] = (q.get('ex') || 'vancouver-city').split('-')
    await row(`${id} · ${reach}`, COLOURS.map((c) => [c.label, () => designOf(id, reach, c.key)]), 5)
  }
  window.__done = true
}
main().catch((e) => {
  window.__error = String(e && e.message ? e.message : e)
  root.textContent = window.__error
})
