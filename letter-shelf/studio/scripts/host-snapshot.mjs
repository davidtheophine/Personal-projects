// Bakes David's collection into the hosted Stamp Lab (public/host/): his picks, his saved stamps,
// his lab as he left it (opening on the Board's sunflower, at its middle), and every work's image at
// the lab's three sizes. Run it (on this Mac) whenever the hosted lab should catch up, then commit
// public/host and push.   node scripts/host-snapshot.mjs
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const studio = join(dirname(fileURLToPath(import.meta.url)), '..')
const app = join(studio, '..')
const out = join(studio, 'public/host')
const read = (f) => JSON.parse(readFileSync(join(app, f), 'utf8'))
rmSync(join(out, 'data'), { recursive: true, force: true })
rmSync(join(out, 'art'), { recursive: true, force: true })
mkdirSync(join(out, 'data'), { recursive: true })
mkdirSync(join(out, 'art'), { recursive: true })

const picks = read('src/look/art/picks.json')
const saved = read('src/look/savedStamps.json')
const lab = read('src/look/stampLab.json')
// his lab, opening on the Board's sunflower at its middle (his dials kept)
const field = { ...(lab.field || {}), arrangement: 'sunflower', show: 'stamps', camera: null, panel: true }
const hosted = { ...lab, mode: 'board', boardFilter: 'all', field, imported: [] }
writeFileSync(join(out, 'data/picks.json'), JSON.stringify(picks))
writeFileSync(join(out, 'data/savedStamps.json'), JSON.stringify(saved))
writeFileSync(join(out, 'data/stampLab.json'), JSON.stringify(hosted))

// each work's image: the big one (1600), the board's (800), the small (360)
const cache = join(app, '.cache/art')
let bytes = 0
for (const p of picks.picks) {
  const big = join(cache, `${p.id}.jpg`)
  if (!existsSync(big)) {
    console.warn(`no image for ${p.id}: open it once in the studio first`)
    continue
  }
  for (const [suffix, px] of [['', 1600], ['.md', 800], ['.sm', 360]]) {
    const src = join(cache, `${p.id}${suffix}.jpg`)
    const dst = join(out, 'art', `${p.id}${suffix}.jpg`)
    if (existsSync(src)) copyFileSync(src, dst)
    else execFileSync('sips', ['-Z', String(px), '-s', 'format', 'jpeg', '-s', 'formatOptions', '82', big, '--out', dst], { stdio: 'ignore' })
    bytes += statSync(dst).size
  }
}
console.log(`${picks.picks.length} works, ${saved.stamps.length} saved, ${(bytes / 1048576).toFixed(1)} MB of images → public/host`)
