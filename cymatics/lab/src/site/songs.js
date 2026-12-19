// The songs: Apple's iTunes previews, 30 s each with their covers, free and keyless. Search, lookup,
// the previews and the covers all allow cross-origin use (*), so a preview decodes straight into Web
// Audio. The shelf is baked (songs.generated.js, from site/songs.txt); one lookup soon after load
// freshens its preview links, and visitors can search for any song. Every song links back to Apple
// Music (song.link), as Apple's terms ask.
//
//   shelf                      the baked songs [{ id, title, artist, album, art, preview, link, ms }]
//   coverOf(song, px)          its cover at px × px (Apple scales them: 100, 600, 1200…)
//   freshen()                  fresh preview links for the shelf (one lookup; keeps the baked ones on failure)
//   search(term, { signal })   songs for a search
//   fetchSong(song, { signal }) its preview as a File, for session.play('file', …)
import { PLACEHOLDER, SHELF } from './songs.generated.js'

const API = 'https://itunes.apple.com'

export { PLACEHOLDER }
export const shelf = SHELF.map((s) => ({ ...s }))

export const coverOf = (song, px = 600) => (song?.art ? song.art.replace(/\/\d+x\d+bb\./, `/${px}x${px}bb.`) : null)

export const songOf = (r) =>
  r?.previewUrl && r.trackId
    ? { id: r.trackId, title: r.trackName, artist: r.artistName, album: r.collectionName, art: r.artworkUrl100, preview: r.previewUrl, link: r.trackViewUrl, ms: r.trackTimeMillis }
    : null

/** the visitor's storefront, from their language's region (en-GB → gb), else the US one */
const country = () => {
  const region = (typeof navigator !== 'undefined' && navigator.language?.split('-')[1]) || 'us'
  return /^[a-z]{2}$/i.test(region) ? region.toLowerCase() : 'us'
}

let fresh = null
export function freshen() {
  fresh ??= (async () => {
    const r = await fetch(`${API}/lookup?id=${shelf.map((s) => s.id).join(',')}&entity=song`)
    if (!r.ok) throw new Error(`Apple Music said ${r.status}`)
    const byId = new Map((await r.json()).results.map((x) => [x.trackId, x]))
    for (const s of shelf) {
      const x = byId.get(s.id)
      if (x?.previewUrl) s.preview = x.previewUrl
      if (x?.artworkUrl100) s.art = x.artworkUrl100
    }
    return shelf
  })()
  fresh.catch(() => (fresh = null)) // a later call may try again
  return fresh
}

export async function search(term, { signal } = {}) {
  const q = term.trim()
  if (!q) return []
  const r = await fetch(`${API}/search?term=${encodeURIComponent(q)}&entity=song&limit=24&country=${country()}`, { signal })
  if (!r.ok) throw new Error(`Apple Music said ${r.status}`)
  return (await r.json()).results.map(songOf).filter(Boolean)
}

export async function fetchSong(song, { signal } = {}) {
  const r = await fetch(song.preview, { signal })
  if (!r.ok) throw Object.assign(new Error(`the preview said ${r.status}`), { status: r.status })
  const blob = await r.blob()
  return new File([blob], `${song.artist} – ${song.title}.m4a`, { type: blob.type || 'audio/mp4' })
}
