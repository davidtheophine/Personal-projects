// Fetch the free MakeHuman data the garment fitter needs, plus the Khronos sneaker.
//
//   node pipeline/fetch-makehuman.mjs
//
// - MakeHuman base mesh, shape targets and Mixamo-compatible rig (CC0), from the
//   MPFB2 repo on GitHub.
// - Clothes from MakeHuman asset packs (CC0 / CC-BY, credited in ../CREDITS.md).
//   The packs are 100+ MB zips; only the files of the garments we use are
//   pulled, by range request (lib/remote-zip.mjs).
// - The Khronos MaterialsVariantsShoe (CC-BY 4.0, (c) Shopify).
// Re-running skips anything already on disk.

import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, basename, dirname } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { listRemoteZip, extractRemoteEntry } from './lib/remote-zip.mjs'

const OUT = join(fileURLToPath(new URL('.', import.meta.url)), 'raw', 'makehuman')
const MPFB = 'https://raw.githubusercontent.com/makehumancommunity/mpfb2/master/src/mpfb/data'
const PACKS = 'https://files.makehumancommunity.org/asset_packs'

const MPFB_FILES = [
  '3dobjs/base.obj',
  'targets/macrodetails/caucasian-male-young.target.gz',
  'targets/macrodetails/african-male-young.target.gz',
  'targets/macrodetails/asian-male-young.target.gz',
  'rigs/standard/rig.mixamo.json',
  'rigs/standard/weights.mixamo.json',
]

// Garments live in a folder per asset inside each pack zip.
const GARMENTS = [
  { pack: 'shirts02/shirts02_ccby.zip', folder: 'clothes/mindfront_knitted_sweater_01/' },
  { pack: 'shirts01/shirts01_cc0.zip', folder: 'clothes/' , match: /fisherman/i },
  { pack: 'pants02/pants02_ccby.zip', folder: 'clothes/punkduck_male_classic_jeans/' },
  { pack: 'pants02/pants02_ccby.zip', folder: 'clothes/mindfront_male_trousers_2/' },
  { pack: 'hats03/hats03_cc-by.zip', folder: 'clothes/mindfront_knitted_hat_01/' },
]

const DIRECT = [
  { url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/MaterialsVariantsShoe/glTF-Binary/MaterialsVariantsShoe.glb', to: 'shoes/MaterialsVariantsShoe.glb' },
]

async function download(url, to) {
  if (existsSync(to)) return console.log(`have ${basename(to)}`)
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  mkdirSync(dirname(to), { recursive: true })
  let buf = Buffer.from(await res.arrayBuffer())
  // Targets ship gzipped; store them plain so every reader is simple.
  if (to.endsWith('.gz')) { buf = gunzipSync(buf); to = to.slice(0, -3) }
  writeFileSync(to, buf)
  console.log(`got  ${basename(to)} (${(buf.length / 1048576).toFixed(1)} MB)`)
}

for (const f of MPFB_FILES) await download(`${MPFB}/${f}`, join(OUT, 'mpfb', f))
for (const d of DIRECT) await download(d.url, join(OUT, d.to))

const listed = new Map()
for (const g of GARMENTS) {
  const url = `${PACKS}/${g.pack}`
  if (!listed.has(url)) listed.set(url, await listRemoteZip(url))
  const entries = listed.get(url).filter((e) => e.name.startsWith(g.folder) && !e.name.endsWith('/') && (!g.match || g.match.test(e.name)))
  if (!entries.length) {
    console.warn(`nothing matched ${g.folder} ${g.match ?? ''} in ${g.pack}; folders there:`)
    console.warn([...new Set(listed.get(url).map((e) => e.name.split('/').slice(0, 2).join('/')))].slice(0, 40).join('\n'))
    continue
  }
  for (const e of entries) {
    const to = join(OUT, e.name)
    if (existsSync(to)) { console.log(`have ${e.name}`); continue }
    await extractRemoteEntry(url, e, to)
    console.log(`got  ${e.name} (${(e.size / 1048576).toFixed(1)} MB)`)
  }
}
console.log(`done -> ${OUT}`)
