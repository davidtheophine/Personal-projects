#!/usr/bin/env node
// Put David's saved art stamps (src/look/savedStamps.json) into the app:
//   - each on a sender's envelope: a stamp saved with a sender (its `from`) on that sender's wherever
//     it can be (one saved before stamps had senders can go on any); every mail one stamp; no two
//     neighbours on the shelf (it loops) the same work, and as few as can be the same print and
//     frame. A stamp always takes its envelope's sender's words (the place they post from, their
//     name, their postage) — so moved first are those whose words don't change by it
//   - src/look/stampDesigns.js   { mailId: design } (the file before is backed up to
//                                 .cache/stamp-backups/)
//   - assets/art/<id>.jpg        each work used, downsized to what its stamp needs on a phone
//   - assets/art/CREDITS.md      who made each, where it is, its licence
//   - src/look/art/appArt.js     those works' entries from picks.json (registered on import)
//   - src/look/art/artSources.js a static require per image, for Metro
//
//   node scripts/art-for-app.mjs [--dry] [--keep]
//     --dry   print the plan, write nothing
//     --keep  every stamp the app prints now stays where it is; a mail without one (a new sender)
//             gets a saved stamp no mail has yet, or else one of his picks no stamp prints yet, as
//             the lab first shows it (its own colours, printed whole), never a neighbour's work
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MAIL, SHELF_ORDER } from '../src/data/mail.js'
import { addArtworks } from '../src/look/art/library.js'
import { artLayout, artPanel, artTemplate, stampWords } from '../src/look/posterArtworks.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dry = process.argv.includes('--dry')
const keep = process.argv.includes('--keep')
const designsFile = join(root, 'src/look/stampDesigns.js')
const { stamps } = JSON.parse(readFileSync(join(root, 'src/look/savedStamps.json'), 'utf8'))
const { picks } = JSON.parse(readFileSync(join(root, 'src/look/art/picks.json'), 'utf8'))
const pickBy = Object.fromEntries(picks.map((p) => [p.id, p]))
addArtworks(picks)
const art = stamps.filter((s) => s.design && s.design.motif === 'artwork' && pickBy[s.design.art])
if (!art.length) {
  console.log('no saved art stamps')
  process.exit(1)
}
// in the shelf's own order (by category: data/mail.js SHELF_ORDER), so neighbours are the shelf's
const mails = SHELF_ORDER.map((id) => MAIL.find((m) => m.id === id))
const N = mails.length
const used = art.slice(0, N)
if (art.length > N) console.log(`${art.length} saved; the newest ${N} go on the ${N} envelopes`)

// --- who gets which ----------------------------------------------------------------------------
// chosen: { mailId: { design, name } }, whichever way they're placed
const chosen = {}
if (keep) {
  const current = (await import(designsFile)).default || {}
  // the names the file lists them by (its comment lines), for the next file's
  const listed = Object.fromEntries([...readFileSync(designsFile, 'utf8').matchAll(/^\/\/ {3}(\S+)\s+(.+)$/gm)].map((m) => [m[1], m[2].trim()]))
  const onShelf = new Set(Object.entries(current).filter(([id]) => mails.some((m) => m.id === id)).map(([, d]) => d.art))
  const savedLeft = art.filter((s) => !onShelf.has(s.design.art))
  // his unused picks, the most colourful first (the palette's mean saturation): stamps of colour
  const sat = (hex) => {
    const v = [1, 3, 5].map((k) => parseInt(String(hex).slice(k, k + 2), 16) / 255)
    const hi = Math.max(...v)
    return hi > 0 ? (hi - Math.min(...v)) / hi : 0
  }
  const colour = (p) => (p.palette || []).reduce((t, c) => t + sat(c.hex || c) * (c.weight ?? 1), 0)
  const picksLeft = picks.filter((p) => !onShelf.has(p.id) && !savedLeft.some((s) => s.design.art === p.id)).sort((a, b) => colour(b) - colour(a))
  const workAt = (i) => {
    const m = mails[((i % N) + N) % N]
    return (chosen[m.id] && chosen[m.id].design.art) || (current[m.id] && current[m.id].art) || null
  }
  console.log('keeping every stamp where it is; for the mail without one:')
  mails.forEach((m, i) => {
    if (current[m.id]) {
      chosen[m.id] = { design: current[m.id], name: listed[m.id] || current[m.id].art }
      return
    }
    const clear = (id) => id !== workAt(i - 1) && id !== workAt(i + 1)
    const si = savedLeft.findIndex((s) => clear(s.design.art))
    if (si >= 0) {
      const [s] = savedLeft.splice(si, 1)
      chosen[m.id] = { design: s.design, name: s.name }
    } else {
      const pi = picksLeft.findIndex((p) => clear(p.id))
      if (pi < 0) {
        console.log(`  ${m.id.padEnd(12)} — nothing left to give it`)
        return
      }
      const [p] = picksLeft.splice(pi, 1)
      chosen[m.id] = { design: { ...artTemplate(p), text: 'sender' }, name: `${p.title.split(/[,(:]/)[0].trim()} · its own look (unsaved)` }
    }
    const w = stampWords(chosen[m.id].design, m, pickBy[chosen[m.id].design.art])
    console.log(`  ${m.id.padEnd(12)} ${chosen[m.id].name.slice(0, 60).padEnd(60)} says: ${[w.place, w.sender, w.value].filter(Boolean).join(' · ') || '—'}`)
  })
  if (dry) process.exit(0)
}
const intended = used.map((s) => s.design.from || null)
const wordsOn = (s, mail) => JSON.stringify(stampWords(s.design, mail, pickBy[s.design.art]))
const mailIndex = Object.fromEntries(mails.map((m, i) => [m.id, i]))
// what it costs to put stamp si on mail mi: nothing on its own sender; a little where its words
// come out the same (it says nothing, or only the place, and the new sender is in the same place);
// most where they change
function placeCost(si, mi) {
  if (!intended[si] || mails[mi].id === intended[si]) return 0
  const same = wordsOn(used[si], mails[mi]) === wordsOn(used[si], mails[mailIndex[intended[si]]])
  return same ? 0.15 : 1
}
const P = (s) => s.design.params || {}
function pairCost(a, b) {
  if (!a || !b) return 0
  let c = 0
  if (a.design.art === b.design.art) c += 10
  if (Math.round(P(a).process || 0) === Math.round(P(b).process || 0) && Math.round(P(a).frame ?? 1) === Math.round(P(b).frame ?? 1)) c += 0.6
  if ((a.design.format || 'portrait') === (b.design.format || 'portrait')) c += 0.15
  return c
}
// at[mi] = the stamp (index into used) on mail mi
function total(at) {
  let c = 0
  for (let mi = 0; mi < N; mi++) {
    if (at[mi] >= 0) c += placeCost(at[mi], mi)
    c += pairCost(used[at[mi]], used[at[(mi + 1) % N]])
  }
  return c
}
// first: each on its own sender where it's free (those with words that show go first), the rest in
// the gaps; then swap any two while that lowers the cost
const at = new Array(N).fill(-1)
const order = used.map((s, i) => i).sort((x, y) => (used[x].design.text === 'none') - (used[y].design.text === 'none') || x - y)
for (const si of order) {
  const mi = mailIndex[intended[si]]
  if (mi !== undefined && at[mi] < 0) at[mi] = si
}
for (const si of order) {
  if (at.includes(si)) continue
  const free = at.indexOf(-1)
  if (free >= 0) at[free] = si
}
let best = total(at)
for (let pass = 0; pass < (keep ? 0 : 40); pass++) {
  let better = false
  for (let i = 0; i < N; i++) {
    for (let j = i + 1; j < N; j++) {
      ;[at[i], at[j]] = [at[j], at[i]]
      const c = total(at)
      if (c < best - 1e-9) {
        best = c
        better = true
      } else [at[i], at[j]] = [at[j], at[i]]
    }
  }
  if (!better) break
}

const moved = []
if (!keep) console.log('the shelf, top to bottom:')
if (!keep) at.forEach((si, mi) => {
  const m = mails[mi]
  if (si < 0) {
    console.log(`  ${m.id.padEnd(12)} — (no saved stamp left: keeps its poster)`)
    return
  }
  const s = used[si]
  const own = !intended[si] || intended[si] === m.id
  if (!own) moved.push({ s, from: intended[si], to: m.id })
  const w = stampWords(s.design, m, pickBy[s.design.art])
  console.log(`  ${m.id.padEnd(12)} ${s.name.slice(0, 54).padEnd(54)} ${own ? '' : `(was ${intended[si]})`}  says: ${[w.place, w.sender, w.value].filter(Boolean).join(' · ') || '—'}`)
})
if (!keep) {
  console.log(`moved ${moved.length}; cost ${best.toFixed(2)}`)
  if (dry) process.exit(0)
  at.forEach((si, mi) => {
    if (si >= 0) chosen[mails[mi].id] = { design: used[si].design, name: used[si].name }
  })
}

// --- the images: each work as big as its stamp needs on a phone ---------------------------------
const PX = 4.5 * 1.25 // the face's 3× bake rasterizes a stamp at 4.5 px to the pt; a little more
const FORMATS = { portrait: [50, 62], tall: [44, 64], square: [54, 54], landscape: [66, 48] }
const need = {}
for (const c of Object.values(chosen)) {
  const d = c.design
  const p = pickBy[d.art]
  const f = d.outline === 'circle' ? FORMATS.square : FORMATS[d.format] || FORMATS.portrait
  const panel = artPanel(d, f[0] * 1.08, f[1] * 1.08)
  const { r } = artLayout(d, panel.w, panel.h)
  const iw = p.w
  const ih = p.h
  const zoom = Math.max(1, (d.params && d.params.zoom) || 1)
  const long = PX * zoom * Math.max(r.w / iw, r.h / ih) * Math.max(iw, ih)
  need[d.art] = Math.max(need[d.art] || 0, long)
}
const dir = join(root, 'assets/art')
mkdirSync(dir, { recursive: true })
for (const f of readdirSync(dir)) if (f.endsWith('.jpg') && !need[f.replace(/\.jpg$/, '')]) rmSync(join(dir, f))
for (const [id, long] of Object.entries(need)) {
  const src = join(root, '.cache/art', `${id}.jpg`)
  if (!existsSync(src)) throw new Error(`no image for ${id}: run node scripts/add-art.mjs --refetch`)
  const px = Math.min(1600, Math.max(640, Math.ceil(long / 40) * 40))
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '84', '-Z', String(px), src, '--out', join(dir, `${id}.jpg`)], { stdio: 'pipe' })
}
const ids = Object.keys(need).sort()
const credit = (p) => `- **${p.artist || 'Unknown'}**, *${p.title}*, ${p.date || p.year}. ${p.museum}${p.objectId ? `, ${p.objectId}` : ''}. ${p.licence}. ${p.page}`
writeFileSync(
  join(dir, 'CREDITS.md'),
  `# The artworks on the stamps\n\nEvery one is in the public domain, by its museum's own open-access data: made by 1930, and by an artist who died by 1955 or is unknown (scripts/lib/museums.mjs \`rightsOf\`). Images downsized from the museums' own. Written by \`scripts/art-for-app.mjs\`.\n\n${ids.map((id) => credit(pickBy[id])).join('\n')}\n`,
)

// --- the works' entries, and a require per image ------------------------------------------------
const KEEP = ['id', 'title', 'artist', 'artistShort', 'date', 'year', 'died', 'museum', 'objectId', 'page', 'licence', 'credit', 'w', 'h', 'aspect', 'format', 'whiten', 'paper', 'paperChroma', 'palette', 'grid', 'details', 'content', 'contentAspect']
const entries = ids.map((id) => Object.fromEntries(KEEP.filter((k) => pickBy[id][k] !== undefined).map((k) => [k, pickBy[id][k]])))
writeFileSync(
  join(root, 'src/look/art/appArt.js'),
  `// The works the app's stamps print (their entries from picks.json): registered with the art library\n// on import, so the artwork motif finds them. Written by scripts/art-for-app.mjs — run it again\n// rather than editing this.\nimport { addArtworks } from './library.js'\n\nexport const APP_ARTWORKS = ${JSON.stringify(entries)}\n\naddArtworks(APP_ARTWORKS)\n`,
)
writeFileSync(
  join(root, 'src/look/art/artSources.js'),
  `// The works the app's stamps print, for Metro (a static require per image; see assets/art/CREDITS.md).\n// Written by scripts/art-for-app.mjs.\nexport const ART_SOURCES = {\n${ids.map((id) => `  '${id}': require('../../../assets/art/${id}.jpg'),`).join('\n')}\n}\n`,
)

// --- the designs, mail by mail ------------------------------------------------------------------
if (existsSync(designsFile)) {
  const backups = join(root, '.cache/stamp-backups')
  mkdirSync(backups, { recursive: true })
  copyFileSync(designsFile, join(backups, `stampDesigns-${new Date().toISOString().replace(/[:.]/g, '-')}.js`))
}
const out = {}
const names = []
for (const m of mails) {
  const c = chosen[m.id]
  if (!c) continue
  // the words are the envelope's sender's: the stamp's own `from` doesn't travel with it
  const { from, ...design } = c.design
  void from
  out[m.id] = design
  names.push(`//   ${m.id.padEnd(12)} ${c.name}`)
}
writeFileSync(
  designsFile,
  `// The stamps the app prints, mail by mail ({ mailId: design }): David's saved art stamps from the\n// Stamp Lab (src/look/savedStamps.json), each on its own sender's envelope wherever it could be (its\n// words are always the envelope's sender's); a mail with none of those, one of his picks in its own\n// look. Written by scripts/art-for-app.mjs — run it again\n// rather than editing this.\n${names.join('\n')}\nimport './art/appArt.js' // the works they print\n\nexport default ${JSON.stringify(out, null, 2)}\n`,
)
const kb = ids.reduce((t, id) => t + readFileSync(join(dir, `${id}.jpg`)).length, 0) / 1024
console.log(`wrote ${Object.keys(out).length} designs, ${ids.length} images (${Math.round(kb)} KB) → src/look/stampDesigns.js, assets/art/`)
