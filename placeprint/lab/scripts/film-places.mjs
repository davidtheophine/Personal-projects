// Bakes the launch film's own places (film/places.js) into film/places/<id>-<reach>.json, in the shape
// of the product's examples (public/examples, scripts/bake-examples.mjs: one hour each, the hour it's
// run in), so the film's prints draw without asking Open-Meteo for anything. The product's examples
// are left alone. Gentle with the free API: one place at a time, a pause between.
//   node scripts/film-places.mjs            (every place and reach in FILM_PLACES that isn't baked yet)
//   node scripts/film-places.mjs --all      (bake everything again)
import { mkdirSync, existsSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FILM_PLACES, filmPlaceOf } from '../film/places.js'
import { momentsFor, snapAt } from '../src/place/snapshot.js'

const here = dirname(fileURLToPath(import.meta.url))
const out = join(here, '..', 'film', 'places')
mkdirSync(out, { recursive: true })
const all = process.argv.includes('--all')
const jobs = []
for (const [id, { reaches }] of Object.entries(FILM_PLACES)) for (const reach of reaches) jobs.push({ id, reach, file: join(out, `${id}-${reach}.json`) })
const todo = jobs.filter((j) => all || !existsSync(j.file))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

let done = 0
const failed = []
for (const [i, { id, reach, file }] of todo.entries()) {
  const place = filmPlaceOf(id)
  const t0 = Date.now()
  try {
    const m = await momentsFor(place, reach)
    const snap = snapAt(m, 0)
    writeFileSync(file, JSON.stringify({ id, place, reach, snap, bakedAt: new Date().toISOString() }))
    done++
    console.log(`ok   ${id}-${reach}  ${Math.round((Date.now() - t0) / 100) / 10}s  sea ${snap.sea ? 'yes' : 'no'}`)
  } catch (e) {
    failed.push(`${id}-${reach}`)
    console.log(`FAIL ${id}-${reach}  ${e.message}`)
  }
  // the grid costs one call per point: wait in proportion (600 a minute is the limit)
  if (i < todo.length - 1) await sleep(reach === 'sky' ? 14000 : reach === 'region' ? 8000 : 3500)
}
console.log(`baked ${done} (${jobs.length - todo.length} already were)${failed.length ? `; failed: ${failed.join(', ')} (run it again for those)` : ''}`)
if (failed.length) process.exitCode = 1
