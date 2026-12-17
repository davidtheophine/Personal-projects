// Bakes the example places' weather (one hour each: the hour it's run in) into
// public/examples/<id>-<reach>.json, so the lab's templates, Sheet and thumbnails draw without
// asking Open-Meteo. Gentle with the free API: one place at a time, a pause between.
//   node scripts/bake-examples.mjs            (everything in BAKED that isn't baked yet)
//   node scripts/bake-examples.mjs --all      (bake everything again)
import { mkdirSync, existsSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BAKED, PLACES, exampleId } from '../src/asset/places.js'
import { momentsFor, snapAt } from '../src/place/snapshot.js'

const here = dirname(fileURLToPath(import.meta.url))
const out = join(here, '..', 'public', 'examples')
mkdirSync(out, { recursive: true })
const all = process.argv.includes('--all')
const jobs = []
for (const [reach, ids] of Object.entries(BAKED)) for (const id of ids) jobs.push({ id, reach })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

let done = 0
for (const { id, reach } of jobs) {
  const file = join(out, `${exampleId(id, reach)}.json`)
  if (!all && existsSync(file)) continue
  const place = PLACES[id]
  const t0 = Date.now()
  try {
    const m = await momentsFor(place, reach)
    const snap = snapAt(m, 0)
    writeFileSync(file, JSON.stringify({ id, place, reach, snap, bakedAt: new Date().toISOString() }))
    done++
    console.log(`ok   ${exampleId(id, reach)}  ${Math.round((Date.now() - t0) / 100) / 10}s  sea ${snap.sea ? 'yes' : 'no'}`)
  } catch (e) {
    console.log(`FAIL ${exampleId(id, reach)}  ${e.message}`)
  }
  // the grid costs one call per point: wait in proportion (600 a minute is the limit)
  await sleep(reach === 'sky' ? 14000 : reach === 'region' ? 8000 : 3500)
}
console.log(`baked ${done}`)
