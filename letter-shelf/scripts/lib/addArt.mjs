// Pasted museum links → David's picks (src/look/art/picks.json): each work checked (museums.mjs
// rightsOf), its image fetched and resized into .cache/art, read (analyse.js) and added. Used by
// scripts/add-art.mjs (links pasted in chat) and the studio's server (the lab's Paste links box).
//
// picks.json is his work: the file before is backed up (.cache/stamp-backups/picks-<time>.json)
// before every write.

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fetchImage, parseLink, resolve, rightsOf } from './museums.mjs'
import { analyseArt, formatFor, oklab, rgbOf } from '../../src/look/art/analyse.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
export const PATHS = {
  picks: join(root, 'src/look/art/picks.json'),
  scratchPicks: join(root, '.cache/lab-scratch/picks.json'),
  images: join(root, '.cache/art'),
  backups: join(root, '.cache/stamp-backups'),
}
const NOTE = 'The artworks David picked for art stamps (added from museum links; newest first). Images are in .cache/art (gitignored); scripts/add-art.mjs re-fetches any that are missing.'

let ck = null
async function canvasKit() {
  if (ck) return ck
  const require = createRequire(import.meta.url)
  const dir = join(root, 'node_modules/canvaskit-wasm/bin/full')
  ck = await require(join(dir, 'canvaskit.js'))({ locateFile: (f) => join(dir, f) })
  return ck
}

/** An image file's pixels (RGBA, unpremultiplied sRGB). */
export async function pixelsOf(file) {
  const CK = await canvasKit()
  const img = CK.MakeImageFromEncoded(new Uint8Array(readFileSync(file)))
  if (!img) throw new Error(`couldn’t decode ${file}`)
  const w = img.width()
  const h = img.height()
  const rgba = img.readPixels(0, 0, { width: w, height: h, colorType: CK.ColorType.RGBA_8888, alphaType: CK.AlphaType.Unpremul, colorSpace: CK.ColorSpace.SRGB })
  img.delete()
  return { rgba, w, h }
}

function sizeOf(file) {
  const out = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file], { encoding: 'utf8' })
  return { w: Number(out.match(/pixelWidth:\s*(\d+)/)[1]), h: Number(out.match(/pixelHeight:\s*(\d+)/)[1]) }
}

// how far its paper is cleaned to the stamp's white: all the way for paper, little for paint
function whitenFor(paper, chroma) {
  const [L] = oklab(...rgbOf(paper))
  if (L > 0.78 && chroma < 0.045) return 0.85
  if (L > 0.7 && chroma < 0.08) return 0.6
  return 0.25
}

export function readPicks(file) {
  if (!existsSync(file)) return { note: NOTE, picks: [] }
  try {
    const d = JSON.parse(readFileSync(file, 'utf8'))
    return { note: NOTE, ...d, picks: Array.isArray(d.picks) ? d.picks : [] }
  } catch {
    return { note: NOTE, picks: [] }
  }
}

export function writePicks(file, doc, { backup = true } = {}) {
  mkdirSync(dirname(file), { recursive: true })
  if (backup && existsSync(file)) {
    mkdirSync(PATHS.backups, { recursive: true })
    writeFileSync(join(PATHS.backups, `picks-${new Date().toISOString().replace(/[:.]/g, '-')}.json`), readFileSync(file))
    const old = readdirSync(PATHS.backups).filter((f) => f.startsWith('picks-')).sort()
    for (const f of old.slice(0, Math.max(0, old.length - 60))) rmSync(join(PATHS.backups, f))
  }
  writeFileSync(file, `${JSON.stringify({ note: NOTE, updatedAt: new Date().toISOString(), picks: doc.picks }, null, 2)}\n`)
}

/** One link: the work it points at, as a pick — or why it can't be one. */
export async function pickFrom(line, images = PATHS.images) {
  const ref = parseLink(line)
  if (!ref) return { line, ok: false, reason: 'no link in it' }
  if (!ref.museum) return { line, ok: false, reason: 'not a page at the Met, the Art Institute of Chicago, Cleveland, the Rijksmuseum or SMK' }
  let w
  try {
    w = await resolve(ref)
  } catch (e) {
    return { line, ok: false, reason: `couldn’t read it: ${e.message}` }
  }
  const rights = rightsOf(w)
  if (!rights.ok) return { line, ok: false, reason: rights.reason, work: { title: w.title, artist: w.artist, date: w.date, museum: w.museum } }
  let files
  try {
    files = await fetchImage(w, images)
  } catch (e) {
    return { line, ok: false, reason: `couldn’t download its image: ${e.message}`, work: { title: w.title, artist: w.artist } }
  }
  const { w: bw, h: bh } = sizeOf(files.big)
  const px = await pixelsOf(files.small)
  const a = analyseArt(px.rgba, px.w, px.h)
  const { imageHeaders, ...meta } = w
  const pick = {
    ...meta,
    rightsNote: rights.note || '',
    addedAt: new Date().toISOString(),
    w: bw,
    h: bh,
    aspect: Math.round((bw / bh) * 1000) / 1000,
    format: formatFor(a.contentAspect || bw / bh),
    whiten: whitenFor(a.paper, a.paperChroma),
    ...a,
  }
  return { line, ok: true, pick }
}

/** Pasted lines → picks added to `file` (each line one link, a note after it kept). */
export async function addLinks(text, { file = PATHS.picks, images = PATHS.images, log = () => {} } = {}) {
  const lines = String(text || '')
    .split(/\n|(?=https?:\/\/)/)
    .map((s) => s.trim())
    .filter((s) => /https?:\/\//.test(s))
  const results = []
  for (const line of lines) {
    const r = await pickFrom(line, images)
    results.push(r)
    log(r)
  }
  const added = results.filter((r) => r.ok).map((r) => r.pick)
  if (added.length) {
    const doc = readPicks(file)
    const ids = new Set(added.map((p) => p.id))
    // newest first; one entry per work (a link pasted again refreshes it)
    doc.picks = [...added, ...doc.picks.filter((p) => !ids.has(p.id))]
    writePicks(file, doc, { backup: file === PATHS.picks })
  }
  return results
}
