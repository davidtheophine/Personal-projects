// The artworks a stamp can print (David's picks: picks.json), by id. The studio registers his
// picks as it reads them and the app registers the ones its stamps use; the artwork motif
// (posterArtworks.js) looks each up here, and its image in lib.art[id].

const LIB = new Map()
let version = 0

/** Register artworks (picks.json entries); a later one with the same id replaces the earlier. */
export function addArtworks(list) {
  for (const a of list || []) if (a && a.id) LIB.set(a.id, a)
  version++
}

/** An artwork by id, or null. */
export const artwork = (id) => (id ? LIB.get(id) || null : null)

/** Every registered artwork, in the order registered. */
export const artworks = () => [...LIB.values()]

/** Bumped whenever the library changes (for caches keyed on what's in it). */
export const libraryVersion = () => version

// who made it, as a stamp's small print names them: a surname, a workshop's own name (Medici, not
// Manufactory), a people or a place (Cypriot, China) — or nobody, for the anonymous
function maker(a) {
  const raw = String(a.artist || '').trim()
  if (!raw || /^(anonymous|unknown)/i.test(raw)) return ''
  if (/\b(manufactory|factory|workshop|company|families|family|studio)\b/i.test(raw))
    return raw.replace(/\b(porcelain|manufactory|factory|workshop|company|families|family|studio)\b/gi, '').replace(/\s+and\s+/i, ' & ').replace(/\s+/g, ' ').trim()
  // a people or a place, perhaps with more after a comma: its first part
  if (raw.includes(',') && !/\s/.test(raw.split(',')[0].trim())) return raw.split(',')[0].trim()
  // a vase painter is known by the whole name ("Policoro Painter")
  if (/\bpainter$/i.test(raw)) return raw
  // a surname, its particle kept (Van Hoytema), without "the Elder" (Cranach); a Japanese art
  // name is already the last word (Utagawa Hiroshige → Hiroshige)
  const words = raw.replace(/\(.*?\)/g, '').replace(/\s+the\s+(elder|younger)\b/i, '').trim().split(/\s+/)
  if (words.length === 1) return words[0]
  const last = words[words.length - 1]
  const prev = words[words.length - 2]
  if (/^(van|de|von|der|da|di|le|la|du|ter|ten)$/i.test(prev)) return `${prev[0].toUpperCase()}${prev.slice(1)} ${last}`
  return last
}

// when, as its small print has it: the year it was begun ("ca. 1775–80" → 1775), a century
// ("19th c."), or before the common era ("725 BCE")
function when(a) {
  const t = String(a.date || '')
  const m = t.match(/\d{3,4}/)
  if (/B\.?C\.?E?|BCE/i.test(t) && m) return `${m[0]} BCE`
  if (m) return m[0]
  const c = t.match(/(\d{1,2})(st|nd|rd|th)\s+century/i)
  if (c) return `${c[1]}${c[2]} c.`
  if (typeof a.year === 'number') return a.year < 0 ? `${-a.year} BCE` : String(a.year)
  return ''
}

/** Its words for a stamp: "Hiroshige · 1857" (who made it and when). */
export function creditLine(a) {
  if (!a) return ''
  return [maker(a), when(a)].filter(Boolean).join(' · ')
}

/** Its title, short enough for a stamp or a label: before any series, alternative title or
 *  "Folio from…" (Krishna and the Gopis on the Bank of the Yamuna River → the whole of it; Arai,
 *  from the series "Fifty-three Stations…" → Arai). */
export function titleOf(a) {
  if (!a) return ''
  let t = String(a.title || 'Untitled')
  t = t.split(/,\s*from (the )?(series|playing cards)|\s+from\s+["“(]|,\s*(also|or)? ?known as|\s*\(|,\s*Folio from|\s+Folio from|:\s/i)[0]
  t = t.replace(/,\s*\d{4}\s*$/, '').replace(/^["“'‘\s]+|["”'’\s,]+$/g, '').replace(/^Hab\.t de la /, 'Habit de la ')
  // a long one, as a stamp would title it: up to where it starts saying where (Krishna and the
  // Gopis on the Bank of the Yamuna River → Krishna and the Gopis)
  const words = t.trim().split(/\s+/)
  if (words.length > 7) {
    const at = words.findIndex((w, i) => i >= 2 && /^(on|at|in|near|with|along|by|beside|under)$/i.test(w))
    if (at > 0) t = words.slice(0, at).join(' ')
  }
  return t.trim()
}

/** Its full credit: "Utagawa Hiroshige, Flowering Plum Tree, ca. 1843–47 · The Met · public domain". */
export function fullCredit(a) {
  if (!a) return ''
  return `${[a.artist, a.title, a.date].filter(Boolean).join(', ')} · ${a.museum} · public domain`
}
