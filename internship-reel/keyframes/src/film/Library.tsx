import { useEffect, useRef, useState } from "react"
import LIBRARY from "../private/library.json"
import MEDIA from "../private/library-media.json"

/** One catalogued file (src/private/library.json), and the previews scripts/library.mjs made of it */
type Entry = {
  id: string
  file: string
  title: string
  shows: string
  format: string
  dur: number
  windows: { from: number; to: number; what: string }[]
  private: { from: number; to: number; what: string }[]
  post: number | null
  rank: number | null
  personal: boolean
  skip: string | null
}
type Made = { clips?: { src: string; poster: string; w: number; h: number }[]; images?: string[] }

const ENTRIES = (LIBRARY as unknown as Entry[]).filter((e) => !e.personal && !e.skip)
const MADE = MEDIA as unknown as Record<string, Made>
const POSTS = [
  { n: 1, name: "Shipped" },
  { n: 2, name: "Led" },
  { n: 3, name: "Explored" },
  { n: 4, name: "Tools" },
]
const where = (file: string) => file.replace(/^\/Users\/[^/]+\//, "~/")
const s = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1))

/**
 * Every clip I could use, by the post it suits, each playing its best few seconds on a loop. The chips under it are
 * its other good windows; the address keeps the one picked, so a comment on a card says which clip and which seconds.
 */
export function Library() {
  const [pick, setPick] = useState<{ id: string; w: number } | null>(() => {
    const q = new URLSearchParams(location.hash.split("?")[1] ?? "")
    return q.get("clip") ? { id: q.get("clip")!, w: Number(q.get("w") ?? 0) } : null
  })
  useEffect(() => {
    const q = pick ? `?clip=${pick.id}&w=${pick.w}` : ""
    history.replaceState(null, "", `${location.pathname}${location.search}#/library${q}`)
  }, [pick])
  const byRank = (a: Entry, b: Entry) => (a.rank ?? 99) - (b.rank ?? 99)
  return (
    <div className="lib">
      {POSTS.map((p) => {
        const list = ENTRIES.filter((e) => e.post === p.n).sort(byRank)
        if (!list.length) return null
        return (
          <section key={p.n} className="lib-post">
            <h2>
              {p.n} {p.name} <span>{list.length}</span>
            </h2>
            <div className="lib-grid">
              {list.map((e) => (
                <Card key={e.id} e={e} on={pick?.id === e.id ? pick.w : -1} onPick={(w) => setPick({ id: e.id, w })} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function Card({ e, on, onPick }: { e: Entry; on: number; onPick: (w: number) => void }) {
  const made = MADE[e.id] ?? {}
  const [w, setW] = useState(Math.max(0, on))
  useEffect(() => {
    if (on >= 0) setW(on)
  }, [on])
  const clip = made.clips?.[w]
  const video = useRef<HTMLVideoElement>(null)
  // only the cards in view play
  useEffect(() => {
    const v = video.current
    if (!v) return
    const io = new IntersectionObserver(([en]) => (en.isIntersecting ? v.play().catch(() => {}) : v.pause()), { rootMargin: "200px" })
    io.observe(v)
    return () => io.disconnect()
  }, [clip?.src])
  const stills = made.images ?? []
  return (
    <article className="lib-card" data-part="clip" data-clip={e.id} data-on={on >= 0 || undefined} data-wide={stills.length > 1 || undefined}>
      {clip ? (
        <video ref={video} key={clip.src} className="lib-media" src={`media/library/${clip.src}`} poster={`media/library/${clip.poster}`} muted loop playsInline style={{ aspectRatio: `${clip.w} / ${clip.h}` }} onClick={() => onPick(w)} />
      ) : stills.length ? (
        <div className="lib-stills">
          {stills.map((f) => (
            <img key={f} src={`media/library/${f}`} alt="" loading="lazy" />
          ))}
        </div>
      ) : (
        <div className="lib-media lib-missing">Run node scripts/library.mjs</div>
      )}
      <div className="lib-text">
        <h3>
          {e.title}
          {e.rank && <span className="mono">top {e.rank}</span>}
        </h3>
        <p>{e.shows}</p>
        {e.windows.length > 0 && (
          <div className="lib-windows">
            {e.windows.map((x, i) => (
              <button
                key={i}
                type="button"
                data-on={i === w || undefined}
                onClick={() => {
                  setW(i)
                  onPick(i)
                }}
                title={x.what}
              >
                <span className="mono">
                  {s(x.from)}–{s(x.to)}
                </span>{" "}
                {x.what}
              </button>
            ))}
          </div>
        )}
        {e.private.length > 0 && (
          <p className="lib-private">
            To hide: {e.private.map((x) => `${x.what} (${s(x.from)}–${s(x.to)} s)`).join("; ")}
          </p>
        )}
        <p className="lib-file mono">{where(e.file)}</p>
      </div>
    </article>
  )
}
