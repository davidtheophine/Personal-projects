#!/usr/bin/env node
// Builds the grid's albums: the 48 hand-picked ones in src/data/curated.js plus 240 genres
// sampled evenly across Every Noise at Once (everynoise.com), the genre map behind Spotify's
// "The Sound of Everything" playlist (one representative track per genre). Each sampled
// genre's track is looked up on its public Spotify embed page for the title, artist, cover
// and preview; no credentials needed. All 288 are laid out on the board (board.js) by map
// position, so neighbouring covers are neighbouring genres and no cell repeats an album.
//
//   node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/build-catalogue.mjs
//   python3 scripts/cover-colors.py   # then the player's background colours
//
// Writes src/data/catalogue.generated.js (plain data), covers.generated.js (image sources for
// the app) and previews.generated.js.
import { writeFileSync } from 'node:fs'
import { CURATED } from '../src/data/curated.js'
import { COLS, ROWS } from '../src/lib/board.js'

const BANDS = 20 // sampling grid over the map: 20 bands down × 12 slices across = 240 genres
const SLICES = 12
const FALLBACKS = 6 // candidates tried per slice if a track can't be looked up
const UA = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36',
}

// Every Noise names for the curated genres whose labels don't match one directly
const ALIAS = {
  'alt r&b': 'r&b',
  'alt rock': 'alternative rock',
  electronic: 'electronica',
  'flamenco pop': 'flamenco',
  'french house': 'filter house',
  idm: 'intelligent dance music',
  'neo-psychedelia': 'neo-psychedelic',
  'psych rock': 'psychedelic rock',
}

const decode = (s) =>
  s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')

// "uk garage" → "UK Garage", "k-pop" → "K-Pop"
const UPPER = new Set(['uk', 'us', 'usa', 'edm', 'idm', 'ebm', 'dj', 'nyc', 'dc', 'la', 'nz', 'atl', 'dfw', 'mpb', 'r&b', 'aor', 'dmv', 'vgm', 'ccm', 'lgbtq+'])
const titleCase = (g) => g.replace(/[^\s-]+/g, (w) => (UPPER.has(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))

// "Spectral Mornings - Remastered 2005" → "Spectral Mornings"
const cleanTitle = (t) =>
  t.replace(/\s+[-–]\s+(\d{4}\s+)?(digital(ly)?\s+)?remaster(ed)?\b.*$/i, '').replace(/\s*\((\d{4}\s+)?(digital(ly)?\s+)?remaster(ed)?\b[^)]*\)/i, '')

async function get(url, tries = 3) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) })
      if (res.ok) return await res.text()
      throw new Error(`HTTP ${res.status}`)
    } catch (err) {
      if (i + 1 >= tries || /HTTP 4(0[0-4]|10)/.test(err.message)) throw err
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)))
    }
  }
}

// 1. The map: every genre with its sample track, preview, colour, prominence and position
const html = await get('https://everynoise.com/')
const genres = []
for (const m of html.matchAll(/<div id=item\d+ ([^>]*)>/g)) {
  const a = m[1]
  const style = a.match(/color: (#[0-9a-fA-F]{6}); top: (\d+)px; left: (\d+)px; font-size: (\d+)%/)
  const play = a.match(/playx\(&quot;([A-Za-z0-9]+)&quot;, &quot;(.*?)&quot;, this\)/)
  if (!style || !play) continue
  genres.push({
    name: decode(play[2]),
    track: play[1],
    preview: (a.match(/preview_url="([^"]*)"/) || [])[1] || '',
    color: style[1].toLowerCase(),
    top: +style[2],
    left: +style[3],
    size: +style[4],
  })
}
if (genres.length < 1000) throw new Error(`only ${genres.length} genres parsed from everynoise.com`)
const span = (k) => [Math.min(...genres.map((g) => g[k])), Math.max(...genres.map((g) => g[k]))]
const [t0, t1] = span('top')
const [l0, l1] = span('left')
for (const g of genres) {
  g.x = (g.left - l0) / (l1 - l0)
  g.y = (g.top - t0) / (t1 - t0)
}
const byName = new Map(genres.map((g) => [g.name, g]))
console.log(`Every Noise: ${genres.length} genres`)

// 2. The curated albums, placed at their genre's spot on the map
const curated = CURATED.map((c) => {
  const key = c.name.toLowerCase()
  const g = byName.get(ALIAS[key] ?? key) ?? byName.get(key.replace(/-/g, ' ')) ?? byName.get(key.replace(/-/g, ''))
  if (!g) throw new Error(`no Every Noise genre for curated "${c.name}" (add it to ALIAS)`)
  return { genre: c.name, artist: c.artist, song: c.song, cover: c.cover, preview: c.preview, duration: 0, x: g.x, y: g.y, color: g.color, en: g.name }
})
const taken = new Set(curated.map((c) => c.en))

// 3. Sample 240 more, evenly over the map: 20 equal-count bands top to bottom, each cut into
// 12 equal-count slices left to right. Per slice, the most prominent genre (Every Noise draws
// popular genres larger), with the next ones as fallbacks.
const pool = genres.filter((g) => !taken.has(g.name)).sort((a, b) => a.y - b.y)
const cut = (list, n, i) => list.slice(Math.floor((i * list.length) / n), Math.floor(((i + 1) * list.length) / n))
const slices = []
for (let b = 0; b < BANDS; b++) {
  const band = cut(pool, BANDS, b).sort((a, c) => a.x - c.x)
  for (let s = 0; s < SLICES; s++) slices.push(cut(band, SLICES, s).sort((a, c) => c.size - a.size))
}

// 4. Look each pick's track up on its public Spotify embed page
async function lookup(g) {
  const page = await get(`https://open.spotify.com/embed/track/${g.track}`)
  const m = page.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s)
  if (!m) throw new Error('no track data on the page')
  const e = JSON.parse(m[1]).props.pageProps.state.data.entity
  const images = e.visualIdentity?.image ?? []
  const url = (images.find((i) => i.maxWidth === 640) ?? images[0])?.url
  if (!url || !e.name) throw new Error('no cover or title')
  // the embed names whichever CDN edge served it; the canonical host keeps rebuilds identical
  const cover = url.replace(/^https:\/\/[^/]+\/image\//, 'https://i.scdn.co/image/')
  return {
    genre: titleCase(g.name),
    artist: (e.artists ?? []).map((a) => a.name).join(', '),
    song: cleanTitle(e.name),
    cover,
    preview: e.audioPreview?.url || g.preview,
    duration: Math.round((e.duration ?? 0) / 1000),
    x: g.x,
    y: g.y,
    color: g.color,
  }
}
const seen = new Set(curated.map((c) => `${c.artist} — ${c.song}`.toLowerCase()))
const picks = new Array(slices.length)
const queue = slices.map((_, i) => i)
let done = 0
async function worker() {
  while (queue.length) {
    const i = queue.shift()
    for (const g of slices[i].slice(0, FALLBACKS)) {
      try {
        const p = await lookup(g)
        const key = `${p.artist} — ${p.song}`.toLowerCase()
        if (seen.has(key)) continue // the same song already stands for another genre
        seen.add(key)
        picks[i] = p
        break
      } catch (err) {
        console.warn(`  skipped "${g.name}": ${err.message}`)
      }
    }
    if (++done % 40 === 0) console.log(`  ${done}/${slices.length} genres looked up`)
  }
}
await Promise.all(Array.from({ length: 4 }, worker))
const missing = picks.filter((p) => !p).length
if (missing) throw new Error(`${missing} map slices found no usable track`)

// 5. Lay all 288 out on the board by map position: ROWS equal rows top to bottom, each sorted
// left to right, so neighbouring cells hold neighbouring genres.
const all = [...curated, ...picks].sort((a, b) => a.y - b.y)
if (all.length !== COLS * ROWS) throw new Error(`${all.length} albums for ${COLS * ROWS} cells`)
const board = []
for (let r = 0; r < ROWS; r++) board.push(...all.slice(r * COLS, (r + 1) * COLS).sort((a, b) => a.x - b.x))

// 6. Write the data files
const js = (v) => JSON.stringify(v)
const round = (v) => Math.round(v * 10000) / 10000
writeFileSync(
  'src/data/catalogue.generated.js',
  `// AUTO-GENERATED by scripts/build-catalogue.mjs — do not edit.
// ${board.length} albums in board order (cell = row × ${COLS} + col): the curated ${curated.length} and ${picks.length} genres sampled
// across Every Noise at Once (everynoise.com), the map behind Spotify's "The Sound of Everything".
// x, y = position on that map (0..1); cover = a bundled file name or an image URL.
export const CATALOGUE = [
${board.map((a) => `  { genre: ${js(a.genre)}, artist: ${js(a.artist)}, song: ${js(a.song)}, cover: ${js(a.cover)}, preview: ${js(a.preview)}, duration: ${a.duration}, x: ${round(a.x)}, y: ${round(a.y)}, color: ${js(a.color)} },`).join('\n')}
]
`,
)
writeFileSync(
  'src/data/covers.generated.js',
  `// AUTO-GENERATED by scripts/build-catalogue.mjs — do not edit.
// Image source per album, in board order: bundled covers for the curated albums, Spotify's
// image CDN for the rest (cached on the device by expo-image).
export const COVERS = [
${board.map((a) => (a.cover.startsWith('http') ? `  { uri: ${js(a.cover)} },` : `  require('../../assets/covers/${a.cover}'),`)).join('\n')}
]
`,
)
writeFileSync(
  'src/data/previews.generated.js',
  `// AUTO-GENERATED by scripts/build-catalogue.mjs — do not edit.
// A 30s preview URL per album, in board order (Spotify or iTunes), for when audio is wired up.
export const PREVIEWS = [
${board.map((a) => `  ${js(a.preview || null)},`).join('\n')}
]
`,
)
console.log(`wrote ${board.length} albums (${curated.length} curated + ${picks.length} from Every Noise)`)
