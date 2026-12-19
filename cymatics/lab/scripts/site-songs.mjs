// The site's shelf: site/songs.txt (Apple Music links, one per line) → src/site/songs.generated.js,
// each song's title, artist, cover and 30 s preview from Apple's iTunes lookup (free, no key). With no
// links in the list, the shelf is placeholder songs from a search for "cymatics".
//
//   npm run site-songs
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const API = 'https://itunes.apple.com'
const PLACEHOLDER_TERM = 'cymatics'
const PLACEHOLDER_COUNT = 10
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** { id, country } from an Apple Music link (or a bare id), else null */
function idOf(line) {
  if (/^\d+$/.test(line)) return { id: line, country: 'us' }
  try {
    const u = new URL(line)
    const country = (u.pathname.split('/')[1] || 'us').toLowerCase()
    const i = u.searchParams.get('i')
    if (i && /^\d+$/.test(i)) return { id: i, country }
    const m = u.pathname.match(/\/song\/(?:[^/]+\/)?(\d+)\/?$/)
    if (m) return { id: m[1], country }
  } catch {}
  return null
}

// Apple's API allows about 20 calls a minute: back off on 403 and 429
async function get(url) {
  for (let t = 0; t < 4; t++) {
    const r = await fetch(url)
    if (r.ok) return r.json()
    if (r.status !== 403 && r.status !== 429) throw new Error(`${r.status} from ${url}`)
    await sleep(15000 * (t + 1))
  }
  throw new Error(`Apple kept refusing ${url}`)
}

const songOf = (r) =>
  r?.previewUrl && r.trackId
    ? { id: r.trackId, title: r.trackName, artist: r.artistName, album: r.collectionName, art: r.artworkUrl100, preview: r.previewUrl, link: r.trackViewUrl, ms: r.trackTimeMillis }
    : null

const lines = readFileSync(join(root, 'site/songs.txt'), 'utf8')
  .split('\n')
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith('#'))
// anything after the link is a note; "Title · Artist" there is the name the shelf shows (Apple's can
// run long: "Coro de Monjes del Monasterio de Silos & Ismael Fernandez De La Cuesta")
const wanted = lines.map((l) => {
  const [link, ...rest] = l.split(/\s+/)
  const [title, artist] = rest.join(' ').split(' · ').map((x) => x.trim())
  return { line: l, ...idOf(link), title: title || null, artist: artist || null }
})
const bad = wanted.filter((w) => !w.id)
for (const b of bad) console.warn(`site-songs: not a song link, skipped: ${b.line}`)

let shelf = []
let placeholder = false
const ok = wanted.filter((w) => w.id)
if (ok.length) {
  const byCountry = new Map()
  for (const w of ok) byCountry.set(w.country, [...(byCountry.get(w.country) ?? []), w.id])
  const found = new Map()
  for (const [country, ids] of byCountry) {
    const j = await get(`${API}/lookup?id=${ids.join(',')}&country=${country}&entity=song`)
    for (const r of j.results) if (r.wrapperType === 'track') found.set(String(r.trackId), r)
  }
  for (const w of ok) {
    const s = songOf(found.get(String(w.id)))
    if (s && w.title && w.artist) Object.assign(s, { title: w.title, artist: w.artist })
    if (s) shelf.push(s)
    else console.warn(`site-songs: no preview for ${w.line}`)
  }
} else {
  placeholder = true
  const j = await get(`${API}/search?term=${encodeURIComponent(PLACEHOLDER_TERM)}&entity=song&limit=40&country=us`)
  const artists = new Set()
  for (const r of j.results) {
    const s = songOf(r)
    const who = s?.artist.toLowerCase().split(/ & |, | feat/)[0]
    if (!s || artists.has(who)) continue
    artists.add(who)
    shelf.push(s)
    if (shelf.length >= PLACEHOLDER_COUNT) break
  }
}
if (!shelf.length) throw new Error('site-songs: no songs with previews')

const out = `// Made by scripts/site-songs.mjs from site/songs.txt (${new Date().toISOString().slice(0, 10)}). Don't edit by hand:
// edit the list and run \`npm run site-songs\`.${placeholder ? ` PLACEHOLDER: the list was empty, so these are Apple's\n// results for a search for "${PLACEHOLDER_TERM}".` : ''}
export const PLACEHOLDER = ${placeholder}
export const SHELF = ${JSON.stringify(shelf, null, 2)}
`
writeFileSync(join(root, 'src/site/songs.generated.js'), out)
console.log(`site-songs: ${shelf.length} songs${placeholder ? ' (placeholders)' : ''}`)
for (const s of shelf) console.log(`  ${s.artist} – ${s.title}`)
