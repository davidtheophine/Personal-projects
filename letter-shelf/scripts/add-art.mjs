#!/usr/bin/env node
// Add artworks to David's picks from museum links (the pages of works at the Met, the Art
// Institute of Chicago, Cleveland, the Rijksmuseum or SMK): each is checked for the public domain,
// its image fetched into .cache/art, and it's added to src/look/art/picks.json, where the Stamp
// Lab's Artworks tab shows it.
//
//   node scripts/add-art.mjs <link> [<link> …]
//   node scripts/add-art.mjs --file links.txt        one link a line (a note after it is kept)
//   pbpaste | node scripts/add-art.mjs -             from stdin
//   node scripts/add-art.mjs --refetch               fetch any picked image that's missing
//   node scripts/add-art.mjs --reanalyse             read every pick's image again (analyse.js)
//   --scratch                                        the lab's scratch picks, for tests
import { readFileSync } from 'node:fs'
import { PATHS, addLinks, readPicks } from './lib/addArt.mjs'
import { fetchImage } from './lib/museums.mjs'

const args = process.argv.slice(2)
const scratch = args.includes('--scratch')
const file = scratch ? PATHS.scratchPicks : PATHS.picks

if (args.includes('--reanalyse')) {
  // read every pick's small image again (after analyse.js changes): its metadata kept
  const { readPicks, writePicks, pixelsOf } = await import('./lib/addArt.mjs')
  const { analyseArt } = await import('../src/look/art/analyse.js')
  const { join } = await import('node:path')
  const doc = readPicks(file)
  for (const p of doc.picks) {
    const px = await pixelsOf(join(PATHS.images, `${p.id}.sm.jpg`))
    Object.assign(p, analyseArt(px.rgba, px.w, px.h))
    console.log(`ok   ${p.id}`)
  }
  writePicks(file, doc, { backup: !scratch })
  process.exit(0)
}

if (args.includes('--refetch')) {
  const { picks } = readPicks(file)
  for (const p of picks) {
    await fetchImage(p, PATHS.images)
    console.log(`ok   ${p.id}`)
  }
  process.exit(0)
}

let text = ''
const fi = args.indexOf('--file')
if (fi >= 0) text = readFileSync(args[fi + 1], 'utf8')
else if (args.includes('-')) text = readFileSync(0, 'utf8')
else text = args.filter((a) => !a.startsWith('--')).join('\n')

const results = await addLinks(text, {
  file,
  log: (r) => {
    if (r.ok) console.log(`✓ ${r.pick.title} — ${r.pick.artist || 'unknown'}, ${r.pick.date || r.pick.year} (${r.pick.museum})${r.pick.rightsNote ? `  [${r.pick.rightsNote}]` : ''}`)
    else console.log(`✗ ${r.work ? `${r.work.title} — ` : ''}${r.reason}\n    ${r.line}`)
  },
})
const ok = results.filter((r) => r.ok).length
console.log(`\n${ok} added, ${results.length - ok} not${scratch ? ' (scratch)' : ''} → ${file.replace(/^.*letter-shelf\//, '')}`)
