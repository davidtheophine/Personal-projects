#!/usr/bin/env node
// Names the board's regions, so zooming out reads like a map: each genre on the board joins a
// family by name (Metal, Hip Hop, Dance…), each family's biggest patch of neighbouring cells
// becomes a region, and its label sits at the patch's middle. Each region also gets a home, the
// cell of its patch nearest its label (where the globe turns to when you pick it), and the
// regions get an order for the FAB's dial on the globe (see the end). Run after
// build-catalogue.mjs:
//
//   node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/build-regions.mjs
//
// Writes src/data/regions.generated.js.
import { writeFileSync } from 'node:fs'
import { CATALOGUE } from '../src/data/catalogue.generated.js'
import { COLS, ROWS, ROW_STEP, cellCentre, wrapNear } from '../src/lib/board.js'

// First match wins, so the order settles overlaps ("Trap Latino" is Latin, "Rap Metal" is Metal).
const FAMILIES = [
  ['Metal', /metal|deathcore|deathgrind|thrash/],
  ['Latin', /reggaeton|urbano|latino|\blatin\b|colombian|puerto rican/],
  ['Regional Mexican', /banda|norteno|corrido|ranchera|grupera|mexicana/],
  ['Brazilian', /sertanejo|forro|arrocha|pagode|carioca|umbanda|nacional br/],
  ['Hip Hop', /hip hop|\brap\b|\btrap\b|drill|grime|urbaine/],
  ['Classical', /classical|romantic|operetta|choral|\bopera\b|baroque|orchestra|string|piano|compositional/],
  ['Jazz', /jazz|bebop|bossa nova|lounge/],
  ['Ambient', /ambient|new age|white noise|binaural|focus|lullaby|soundtrack|movie tunes|hoerspiel|writing|easy listening/],
  ['Dance', /house|techno|\bedm\b|eurodance|electro\b|garage(?! rock)|bounce|breakcore|uk funky|uk dance|dance pop/],
  ['Country', /country|nashville|outlaw/],
  ['Folk', /folk|singer-songwriter|chanson|stomp and holler/],
  ['Soul', /soul|r&b|\bfunk\b/],
  ['Rock', /rock|punk|grunge|\bemo\b|shoegaze|new wave|psych|british invasion|merseybeat|jam band|blues|permanent wave/],
  ['Pop', /pop|girl group|boy group|j-pixie|bollywood|filmi|tollywood/],
  ['Indie', /indie|bedroom|lo-fi/],
]
const MIN_CELLS = 4 // smaller patches get no label
const LINK = 2.05 // tiles: cells of a family this close count as one patch (bridges a one-cell gap)
const APART = 2.6 // tiles: labels stay at least this far apart, so none overlap

const familyOf = (genre) => FAMILIES.find(([, re]) => re.test(genre.toLowerCase()))?.[0] ?? null
const cells = CATALOGUE.map((a, album) => {
  const p = cellCentre(album % COLS, Math.floor(album / COLS), 1)
  return { album, family: familyOf(a.genre), x: p.x, y: p.y }
})
const H = ROWS * ROW_STEP
const dist = (a, b) => Math.hypot(wrapNear(a.x - b.x, COLS), wrapNear(a.y - b.y, H))

// circular mean, so a patch that wraps round the board's seam centres correctly
const circMean = (vals, period) => {
  const s = vals.reduce((acc, v) => acc + Math.sin((2 * Math.PI * v) / period), 0)
  const c = vals.reduce((acc, v) => acc + Math.cos((2 * Math.PI * v) / period), 0)
  return ((((Math.atan2(s, c) * period) / (2 * Math.PI)) % period) + period) % period
}

const candidates = []
for (const [name] of FAMILIES) {
  const members = cells.filter((c) => c.family === name)
  const seen = new Set()
  let best = []
  for (const start of members) {
    if (seen.has(start.album)) continue
    const patch = []
    const queue = [start]
    seen.add(start.album)
    while (queue.length) {
      const c = queue.pop()
      patch.push(c)
      for (const o of members) {
        if (!seen.has(o.album) && dist(c, o) <= LINK) {
          seen.add(o.album)
          queue.push(o)
        }
      }
    }
    if (patch.length > best.length) best = patch
  }
  if (best.length < MIN_CELLS) continue
  candidates.push({
    name,
    x: Math.round(circMean(best.map((c) => c.x), COLS) * 100) / 100,
    y: Math.round(circMean(best.map((c) => c.y), H) * 100) / 100,
    cells: best.map((c) => c.album).sort((a, b) => a - b),
  })
}

// Biggest first. A label too close to a bigger region's moves to the cell of its own patch
// nearest its middle that's clear of the others, or is dropped if none is.
const regions = []
for (const r of candidates.sort((a, b) => b.cells.length - a.cells.length)) {
  const clear = (q) => regions.every((o) => dist(o, q) >= APART)
  if (clear(r)) {
    regions.push(r)
    continue
  }
  const spot = r.cells.map((album) => cells[album]).sort((a, b) => dist(a, r) - dist(b, r)).find(clear)
  if (!spot) {
    console.log(`dropped ${r.name} (${r.cells.length} cells): no room clear of the others`)
    continue
  }
  console.log(`moved ${r.name} to ${CATALOGUE[spot.album].genre}, clear of the others`)
  regions.push({ ...r, x: Math.round(spot.x * 100) / 100, y: Math.round(spot.y * 100) / 100 })
}

// each region's home: the cell of its own patch nearest its label
for (const r of regions) r.home = r.cells.reduce((best, album) => (dist(cells[album], r) < dist(cells[best], r) ? album : best))

// The dial's order: the shortest loop through every region that goes once round the globe from
// west to east, so neighbours on the dial are neighbours on the map and swiping along it mostly
// turns the globe the way the finger goes. Held-Karp over (regions visited, last, net times the
// loop has crossed the board's east-west seam), which is small at this size.
const crossing = (a, b) => {
  const e = a.x + wrapNear(b.x - a.x, COLS)
  return e >= COLS ? 1 : e < 0 ? -1 : 0
}
function dialOrder(rs) {
  const n = rs.length
  if (n < 3) return rs.map((_, i) => i)
  const W = 4 // seam crossings tracked either way
  const NW = 2 * W + 1
  const N = 1 << n
  const at = (m, j, w) => (m * n + j) * NW + (w + W)
  const cost = new Float64Array(N * n * NW).fill(Infinity)
  const from = new Int32Array(N * n * NW).fill(-1)
  cost[at(1, 0, 0)] = 0
  for (let m = 1; m < N; m += 2) {
    for (let j = 0; j < n; j++) {
      if (!((m >> j) & 1)) continue
      for (let w = -W; w <= W; w++) {
        const c = cost[at(m, j, w)]
        if (c === Infinity) continue
        for (let k = 0; k < n; k++) {
          if ((m >> k) & 1) continue
          const w2 = w + crossing(rs[j], rs[k])
          if (w2 < -W || w2 > W) continue
          const s = at(m | (1 << k), k, w2)
          if (c + dist(rs[j], rs[k]) < cost[s]) {
            cost[s] = c + dist(rs[j], rs[k])
            from[s] = at(m, j, w)
          }
        }
      }
    }
  }
  let best = Infinity
  let end = -1
  for (let j = 1; j < n; j++) {
    for (let w = -W; w <= W; w++) {
      const s = at(N - 1, j, w)
      if (cost[s] === Infinity || w + crossing(rs[j], rs[0]) !== 1) continue
      if (cost[s] + dist(rs[j], rs[0]) < best) {
        best = cost[s] + dist(rs[j], rs[0])
        end = s
      }
    }
  }
  const order = []
  for (let s = end; s !== -1; s = from[s]) order.push(Math.floor(s / NW) % n)
  return order.reverse()
}
const DIAL = dialOrder(regions)

writeFileSync(
  'src/data/regions.generated.js',
  `// AUTO-GENERATED by scripts/build-regions.mjs — do not edit.
// The board's regions, for the map labels: each family's biggest patch of neighbouring genres,
// labelled at its middle (x, y in tiles on the flat board, like cellCentre at P = 1), and its
// home, the cell of the patch nearest the label.
export const REGIONS = [
${regions.map((r) => `  { name: ${JSON.stringify(r.name)}, x: ${r.x}, y: ${r.y}, home: ${r.home}, cells: [${r.cells.join(', ')}] },`).join('\n')}
]

// The FAB's dial on the globe: indexes into REGIONS, round a loop that goes once round the globe
// from west to east, each next to its neighbours on the map.
export const DIAL = [${DIAL.join(', ')}]
`,
)
console.log('dial:', DIAL.map((i) => regions[i].name).join(' → '))
for (const r of regions) console.log(r.name.padEnd(10), `${r.cells.length} cells`.padEnd(9), `at ${r.x}, ${r.y}`)
const unlabelled = cells.filter((c) => !c.family).map((c) => CATALOGUE[c.album].genre)
console.log(`${unlabelled.length} genres in no family:`, unlabelled.slice(0, 30).join(', '))
