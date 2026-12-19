// Fetch the parts of Ten24's free full-body scan we actually use.
//
// Source: https://ten24.info/sample-scan/ — "free to use in commercial and
// personal projects. All we ask is that you provide us with a credit."
// (Credit lives in ../CREDITS.md.)
//
// The OBJ package is 1.9 GB; we pull roughly 320 MB of it with HTTP range
// requests (see lib/remote-zip.mjs). Re-running skips files already on disk.
//
//   node pipeline/fetch-ten24.mjs

import { existsSync, statSync } from 'node:fs'
import { join, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { listRemoteZip, extractRemoteEntry } from './lib/remote-zip.mjs'

const URL_OBJ_PACKAGE = 'https://s3-us-west-2.amazonaws.com/samplescan/OBJ+Package.zip'
const OUT = join(fileURLToPath(new URL('.', import.meta.url)), 'raw', 'ten24')

// Level 3 is ~120k quads: enough silhouette for ears and nose at face zoom,
// while the matching normal map carries the pores. Level 2 is kept as a
// lighter fallback for the phone.
const WANT = [
  'OBJ Package/OBJ/Export SubD/Ten24_Sample_OBJ_SubD_Level2.OBJ',
  'OBJ Package/OBJ/Export SubD/Ten24_Sample_OBJ_SubD_Level3.OBJ',
  'OBJ Package/OBJ/Export SubD/Ten24_Sample_OBJ_SubD_Level3.mtl',
  'OBJ Package/Colour Maps/JPG/Colour_16k.jpg',
  'OBJ Package/Normal Maps/Level_02_Normal.PSD',
  'OBJ Package/Normal Maps/Level_03_Normal.PSD',
]

const entries = await listRemoteZip(URL_OBJ_PACKAGE)
for (const name of WANT) {
  const entry = entries.find((e) => e.name === name)
  if (!entry) throw new Error(`Missing from package: ${name}`)
  const out = join(OUT, basename(name))
  if (existsSync(out) && statSync(out).size === entry.size) {
    console.log(`have ${basename(name)}`)
    continue
  }
  console.log(`fetch ${basename(name)} (${(entry.compressedSize / 1048576).toFixed(0)} MB compressed)`)
  await extractRemoteEntry(URL_OBJ_PACKAGE, entry, out)
  const got = statSync(out).size
  if (got !== entry.size) throw new Error(`${basename(name)}: expected ${entry.size} bytes, got ${got}`)
}
console.log(`done -> ${OUT}`)
