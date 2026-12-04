// Artworks from museum links: the page of a work at the Met, the Art Institute of Chicago, the
// Cleveland Museum of Art, the Rijksmuseum or SMK, read from the museum's own open data — what
// it is, who made it and when, whether it's in the public domain, and its image.
//
//   parseLink(text)   which museum and which work a pasted line points at (or null)
//   resolve(ref)      the work, normalised: { id, museum, title, artist, year, died, pd, image … }
//   rightsOf(work)    whether a stamp may use it: the museum calls it public domain, it was made by
//                     1930 (so it's free in the US) and its artist died by 1955 (free in Canada
//                     and Europe) or is unknown — and if not, why not
//   fetchImage(work, dir)  its image, resized with macOS sips into dir: <id>.jpg (1600 px on its
//                     long side, sRGB) and <id>.sm.jpg (360 px)
//
// Requests name a generic client, never anyone's details.

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const LAST_YEAR = 1930 // made by then: public domain in the US
export const LAST_DEATH = 1955 // its artist dead by then: public domain in Canada and Europe

const UA = 'letter-shelf-prototype/1.0 (art stamps from public-domain collections)'
const BROWSER = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36'
const MUSEUM = { met: 'The Met', aic: 'Art Institute of Chicago', cma: 'Cleveland Museum of Art', rijks: 'Rijksmuseum', smk: 'SMK' }

// a request with a time limit, tried again (some image servers stall now and then)
async function get(url, headers = {}, as = 'json', { tries = as === 'bytes' ? 3 : 2, timeout = as === 'bytes' ? 45000 : 20000 } = {}) {
  let last = null
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: as === 'json' ? 'application/json' : '*/*', ...headers }, redirect: 'follow', signal: AbortSignal.timeout(timeout) })
      if (!r.ok) {
        last = new Error(`${new URL(url).host} answered ${r.status}`)
        if (r.status === 404 || r.status === 403) break
        continue
      }
      if (as === 'json') return await r.json()
      if (as === 'text') return await r.text()
      return Buffer.from(await r.arrayBuffer())
    } catch (e) {
      last = e.name === 'TimeoutError' ? new Error(`${new URL(url).host} took too long`) : e
    }
  }
  throw last
}

const year = (v) => {
  if (v === null || v === undefined || v === '') return null
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  const m = String(v).match(/-?\d{3,4}/)
  return m ? Number(m[0]) : null
}
// the last year in a text such as "Japanese, 1797–1858" or "1760-1849" (its death)
const lastYear = (s) => {
  const all = String(s || '').match(/\d{4}/g)
  return all && all.length >= 2 ? Number(all[all.length - 1]) : null
}
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()

/** Which museum and which work a pasted line is, or null. A note after the link is kept. */
export function parseLink(text) {
  const line = clean(text)
  const m = line.match(/https?:\/\/\S+/)
  if (!m) return null
  const url = m[0].replace(/[),.;]+$/, '')
  const note = clean(line.slice(line.indexOf(m[0]) + m[0].length).replace(/^[\s—–:,-]+/, ''))
  let r
  if ((r = url.match(/metmuseum\.org\/art\/collection\/search\/(\d+)/))) return { museum: 'met', key: r[1], url, note }
  if ((r = url.match(/collectionapi\.metmuseum\.org\/.*objects\/(\d+)/))) return { museum: 'met', key: r[1], url, note }
  if ((r = url.match(/artic\.edu\/artworks\/(\d+)/))) return { museum: 'aic', key: r[1], url, note }
  if ((r = url.match(/clevelandart\.org\/art\/([\w.-]+?)(?:[?#/]|$)/))) return { museum: 'cma', key: r[1], url, note }
  if ((r = url.match(/open\.smk\.dk\/(?:[a-z]{2}\/)?artwork\/image\/([^?#/]+)/))) return { museum: 'smk', key: decodeURIComponent(r[1]), url, note }
  if ((r = url.match(/id\.rijksmuseum\.nl\/(\d+)/))) return { museum: 'rijks', key: `id:${r[1]}`, url, note }
  if (/rijksmuseum\.nl\/[a-z]{2}\/collection\/object\//.test(url)) return { museum: 'rijks', key: `page:${url.split(/[?#]/)[0]}`, url, note }
  if ((r = url.match(/rijksmuseum\.nl\/(?:[a-z]{2}\/)?collection\/([A-Z]{1,4}-[A-Z0-9]+(?:-[A-Za-z0-9.]+)*)/))) return { museum: 'rijks', key: `num:${r[1]}`, url, note }
  return { museum: null, key: null, url, note }
}

// --- each museum, normalised ------------------------------------------------------------------

async function met(key) {
  const d = await get(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${key}`)
  if (!d || !d.objectID) throw new Error('the Met has no such object')
  return {
    objectId: String(d.objectID),
    title: clean(d.title),
    artist: clean(d.artistDisplayName) || clean(d.culture) || '',
    artistShort: clean(d.artistAlphaSort ? d.artistDisplayName : d.artistDisplayName),
    born: year(d.artistBeginDate),
    died: d.artistDisplayName ? year(d.artistEndDate) : null,
    year: year(d.objectEndDate) ?? year(d.objectDate),
    date: clean(d.objectDate),
    medium: clean(d.medium),
    kind: clean(d.classification || d.objectName),
    page: d.objectURL || `https://www.metmuseum.org/art/collection/search/${key}`,
    image: d.primaryImage || d.primaryImageSmall || null,
    imageHeaders: {},
    pd: d.isPublicDomain === true,
    licence: d.isPublicDomain ? 'CC0 (The Met Open Access)' : 'not open access',
    credit: clean(d.creditLine),
  }
}

async function aic(key) {
  const fields = 'id,title,artist_title,artist_display,artist_id,date_start,date_end,date_display,image_id,is_public_domain,medium_display,classification_title,credit_line'
  const { data: d } = await get(`https://api.artic.edu/api/v1/artworks/${key}?fields=${fields}`, { 'AIC-User-Agent': UA })
  let died = null
  let born = null
  if (d.artist_id) {
    try {
      const { data: a } = await get(`https://api.artic.edu/api/v1/agents/${d.artist_id}?fields=birth_date,death_date`, { 'AIC-User-Agent': UA })
      died = year(a.death_date)
      born = year(a.birth_date)
    } catch {
      died = lastYear(d.artist_display)
    }
  }
  return {
    objectId: String(d.id),
    title: clean(d.title),
    artist: clean(d.artist_title) || clean(String(d.artist_display || '').split('\n')[0]),
    born,
    died,
    year: year(d.date_end) ?? year(d.date_display),
    date: clean(d.date_display),
    medium: clean(d.medium_display),
    kind: clean(d.classification_title),
    page: `https://www.artic.edu/artworks/${d.id}`,
    image: d.image_id ? `https://www.artic.edu/iiif/2/${d.image_id}/full/1686,/0/default.jpg` : null,
    // the Art Institute turns scripts away from its images without these
    imageHeaders: { 'User-Agent': BROWSER, 'AIC-User-Agent': UA },
    pd: d.is_public_domain === true,
    licence: d.is_public_domain ? 'CC0 (Art Institute of Chicago)' : 'not public domain',
    credit: clean(d.credit_line),
  }
}

async function cma(key) {
  const { data: d } = await get(`https://openaccess-api.clevelandart.org/api/artworks/${encodeURIComponent(key)}`)
  const c = (d.creators || [])[0] || {}
  const img = d.images || {}
  return {
    objectId: String(d.accession_number || key),
    title: clean(d.title),
    artist: clean(String(c.description || '').replace(/\s*\(.*$/, '')) || clean(d.culture && d.culture[0]) || '',
    born: year(c.birth_year),
    died: year(c.death_year) ?? (c.description ? lastYear(c.description) : null),
    year: year(d.creation_date_latest) ?? year(d.creation_date),
    date: clean(d.creation_date),
    medium: clean(d.technique),
    kind: clean(d.type),
    page: d.url || `https://www.clevelandart.org/art/${key}`,
    image: (img.print && img.print.url) || (img.web && img.web.url) || null,
    imageHeaders: {},
    pd: d.share_license_status === 'CC0',
    licence: d.share_license_status === 'CC0' ? 'CC0 (Cleveland Museum of Art Open Access)' : 'not open access',
    credit: clean(d.creditline),
  }
}

async function smk(key) {
  const d = await get(`https://api.smk.dk/api/v1/art/?object_number=${encodeURIComponent(key)}`)
  const it = (d.items || [])[0]
  if (!it) throw new Error('SMK has no such object')
  const titles = it.titles || []
  const title = (titles.find((t) => /engelsk|english/i.test(t.language || '')) || titles[0] || {}).title
  const p = (it.production || [])[0] || {}
  const dates = (it.production_date || [])[0] || {}
  const name = p.creator_forename || p.creator_surname ? clean(`${p.creator_forename || ''} ${p.creator_surname || ''}`) : clean(p.creator)
  return {
    objectId: String(it.object_number || key),
    title: clean(title),
    artist: name,
    born: year(p.creator_date_of_birth),
    died: year(p.creator_date_of_death),
    year: year(dates.end) ?? year(dates.period),
    date: clean(dates.period),
    medium: clean((it.techniques || []).join(', ')),
    kind: clean(((it.object_names || [])[0] || {}).name),
    page: it.frontend_url || `https://open.smk.dk/artwork/image/${key}`,
    image: it.image_iiif_id ? `${it.image_iiif_id}/full/!1800,1800/0/default.jpg` : it.image_native || null,
    imageFallback: it.image_iiif_id ? it.image_native || null : null,
    imageHeaders: {},
    pd: it.public_domain === true,
    licence: it.public_domain ? 'Public Domain Mark (SMK Open)' : 'not public domain',
    credit: clean(it.credit_line && it.credit_line.join ? it.credit_line.join(' ') : it.credit_line),
  }
}

const EN = 'http://vocab.getty.edu/aat/300388277'
async function rijks(key) {
  let id = null
  if (key.startsWith('id:')) id = key.slice(3)
  else if (key.startsWith('num:')) {
    const s = await get(`https://data.rijksmuseum.nl/search/collection?objectNumber=${encodeURIComponent(key.slice(4))}`)
    const first = (s.orderedItems || [])[0]
    id = first && String(first.id).match(/(\d+)$/)?.[1]
  } else {
    // a page on the site: its object's Linked Art id is in it
    const html = await get(key.slice(5), { 'User-Agent': BROWSER }, 'text')
    const ids = [...html.matchAll(/id\.rijksmuseum\.nl\/(2\d{5,})/g)].map((m) => m[1])
    id = ids[0] || null
  }
  if (!id) throw new Error('couldn’t find the Rijksmuseum object behind that link')
  const d = await get(`https://id.rijksmuseum.nl/${id}`, { Accept: 'application/ld+json' })
  const names = (d.identified_by || []).filter((x) => x.type === 'Name')
  const title = (names.find((n) => (n.language || []).some((l) => l.id === EN)) || names[0] || {}).content
  const number = ((d.identified_by || []).find((x) => x.type === 'Identifier') || {}).content
  const pb = d.produced_by || {}
  let personId = null
  let who = ''
  for (const part of pb.part || []) {
    for (const as of part.assigned_by || []) for (const a of as.assigned || []) if (a.type === 'Person' && !personId) personId = String(a.id).match(/(\d+)$/)?.[1]
    for (const c of part.carried_out_by || []) if (!personId) personId = String(c.id).match(/(\d+)$/)?.[1]
    const en = (part.referred_to_by || []).find((x) => (x.language || []).some((l) => l.id === EN))
    if (en && !who) who = String(en.content).replace(/^[^:]*:\s*/, '').replace(/\s*\(.*\)\s*$/, '')
  }
  let died = null
  let born = null
  if (personId) {
    try {
      const p = await get(`https://id.rijksmuseum.nl/${personId}`, { Accept: 'application/ld+json' })
      died = year(((p.died || {}).timespan || {}).end_of_the_end)
      born = year(((p.born || {}).timespan || {}).end_of_the_end)
      const pn = (p.identified_by || []).find((x) => x.type === 'Name')
      if (pn && pn.content) who = pn.content
    } catch {
      /* the work still has its dates */
    }
  }
  let image = null
  let licence = ''
  for (const s of d.subject_of || []) {
    for (const dc of s.digitally_carried_by || []) {
      const ap = (dc.access_point || [])[0]
      if (ap && !image) {
        image = String(ap.id).replace('/full/max/', '/full/1800,/')
        licence = ((dc.referred_to_by || [])[0] || {}).content || ''
      }
    }
  }
  const ts = pb.timespan || {}
  return {
    objectId: String(number || id),
    title: clean(title),
    artist: clean(who),
    born,
    died,
    year: year(ts.end_of_the_end),
    date: clean(((ts.identified_by || [])[0] || {}).content) || String(year(ts.end_of_the_end) || ''),
    medium: '',
    kind: '',
    page: `https://www.rijksmuseum.nl/en/collection/${number || ''}`,
    image,
    imageHeaders: {},
    pd: /publicdomain/.test(licence),
    licence: /zero/.test(licence) ? 'CC0 (Rijksmuseum)' : /publicdomain/.test(licence) ? 'Public Domain Mark (Rijksmuseum)' : 'not public domain',
    credit: 'Rijksmuseum, Amsterdam',
  }
}

const READERS = { met, aic, cma, smk, rijks }

/** A short name for an artist: their surname (or the culture, or "Unknown"). */
export function shortName(artist) {
  const a = clean(artist)
  if (!a) return 'Unknown'
  if (/^(unknown|anonymous)/i.test(a)) return 'Unknown'
  // Japanese and Chinese names are family name first: Katsushika Hokusai → Hokusai, Utagawa
  // Hiroshige → Hiroshige (the art name); elsewhere, the last word (with van/de/von kept)
  const words = a.replace(/\(.*?\)/g, '').trim().split(/\s+/)
  if (words.length === 1) return words[0]
  const last = words[words.length - 1]
  const prev = words[words.length - 2]
  if (/^(van|de|von|der|da|di|le|la|du|ter|ten)$/i.test(prev)) return `${prev[0].toUpperCase()}${prev.slice(1)} ${last}`
  return last
}

/** The work a link points at, normalised (no image fetched yet). */
export async function resolve(ref) {
  if (!ref || !ref.museum) throw new Error('not a link to a work at the Met, the Art Institute, Cleveland, the Rijksmuseum or SMK')
  const w = await READERS[ref.museum](ref.key)
  const id = `${ref.museum}-${String(w.objectId).replace(/[^\w.-]+/g, '-')}`.toLowerCase()
  return { id, museumKey: ref.museum, museum: MUSEUM[ref.museum], link: ref.url, note: ref.note || '', ...w, artistShort: shortName(w.artist) }
}

/** Whether a stamp may print it, and if not, why not. */
export function rightsOf(w) {
  if (!w.pd) return { ok: false, reason: `${w.museum} doesn’t list it as public domain` }
  if (w.year === null || w.year === undefined) return { ok: false, reason: 'no date for it, so it can’t be shown to be old enough' }
  if (w.year > LAST_YEAR) return { ok: false, reason: `made ${w.date || w.year}: after ${LAST_YEAR}, still in copyright in the US` }
  if (w.died && w.died > LAST_DEATH) return { ok: false, reason: `its artist died in ${w.died}: still in copyright in Canada and Europe` }
  if (!w.image) return { ok: false, reason: `${w.museum} has no image of it to download` }
  return { ok: true, note: w.died ? '' : 'its artist’s death date isn’t recorded' }
}

const SRGB = '/System/Library/ColorSync/Profiles/sRGB Profile.icc'

/** Its image, downloaded and resized into `dir`: <id>.jpg (1600 px) and <id>.sm.jpg (360 px). */
export async function fetchImage(w, dir) {
  mkdirSync(dir, { recursive: true })
  const big = join(dir, `${w.id}.jpg`)
  const small = join(dir, `${w.id}.sm.jpg`)
  if (existsSync(big) && existsSync(small)) return { big, small }
  const raw = join(dir, `${w.id}.download`)
  // (a pick read back from picks.json has no headers stored: the Art Institute's again)
  const headers = w.imageHeaders || (w.museumKey === 'aic' ? { 'User-Agent': BROWSER, 'AIC-User-Agent': UA } : {})
  let bytes
  try {
    bytes = await get(w.image, headers, 'bytes')
  } catch (e) {
    if (!w.imageFallback) throw e
    bytes = await get(w.imageFallback, headers, 'bytes', { timeout: 90000 })
  }
  writeFileSync(raw, bytes)
  try {
    const sips = (out, px) => {
      const args = ['-s', 'format', 'jpeg', '-s', 'formatOptions', '88', '-Z', String(px)]
      if (existsSync(SRGB)) args.push('-m', SRGB)
      execFileSync('sips', [...args, raw, '--out', `${out}.part`], { stdio: 'pipe' })
      renameSync(`${out}.part`, out)
    }
    sips(big, 1600)
    sips(small, 360)
  } finally {
    rmSync(raw, { force: true })
  }
  return { big, small }
}
