import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import type { Audience } from "../reel/types"
import { piecesOf } from "./film"
import type { Film, Lane, Piece } from "./film"
import type { Mix } from "./sound/mix"
import { SoundPlayer } from "./sound/player"

/** The film at a time, scaled to `scale` */
export function FilmFrame({ film, t, audience, scale }: { film: Film; t: number; audience: Audience; scale: number }) {
  return (
    <div className="frame-box" style={{ width: 1920 * scale, height: 1080 * scale }}>
      <div style={{ width: 1920, height: 1080, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        {film.render(t, audience)}
      </div>
    </div>
  )
}

type Sel = { kind: "piece"; id: string } | { kind: "stretch"; from: number; to: number } | null

/** The film's frames every half second, made by `node scripts/film-frames.mjs --strip <film>` (public/media/strip/<film>/) */
const stripOf = (film: Film) => Array.from({ length: Math.round(film.length * 2) }, (_, i) => ({ t: i * 0.5 + 0.25, src: `media/strip/${film.id}/${String(i).padStart(2, "0")}.jpg` }))

const r2 = (v: number) => Math.round(v * 100) / 100
const fmt = (v: number) => v.toFixed(2)

// --- the sound: each film's mix made once a page, played by one player ---
const MIXES = new Map<string, Promise<Mix>>()
const PLAYER = new SoundPlayer()
// for the live clock check (the film's time as heard, read once a frame by a headless page)
;(window as unknown as { __reelClock?: () => number | null }).__reelClock = () => PLAYER.time()
type MixState = { mix: Mix | null; done: number; of: number; error?: string }
function useMix(film: Film, track: string | null): MixState {
  const [state, setState] = useState<MixState>({ mix: null, done: 0, of: 0 })
  useEffect(() => {
    setState({ mix: null, done: 0, of: 0 })
    if (!film.sound) return
    let live = true
    const id = `${film.id}|${track ?? ""}`
    let p = MIXES.get(id)
    if (!p) {
      p = film.sound.mix((done, of) => live && setState((s) => ({ ...s, done, of })), track ?? undefined)
      MIXES.set(id, p)
      p.catch(() => MIXES.delete(id))
    }
    p.then(
      (mix) => live && setState({ mix, done: 1, of: 1 }),
      (e: Error) => live && setState({ mix: null, done: 0, of: 0, error: e.message }),
    )
    return () => {
      live = false
    }
  }, [film, track])
  return state
}

/** Each stem's level over time, 200 a second, as 0 … 1 over the 60 dB under full scale (so tails show) */
const ENV_RATE = 200
function envelopes(mix: Mix) {
  const out: Record<string, Float32Array> = {}
  for (const [bus, [l, r]] of Object.entries(mix.stems)) {
    const step = Math.round(l.length / (l.length / 48000) / ENV_RATE)
    const n = Math.ceil(l.length / step)
    const e = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      let m = 0
      for (let k = i * step, end = Math.min(l.length, k + step); k < end; k++) m = Math.max(m, Math.abs(l[k]), Math.abs(r[k]))
      e[i] = Math.max(0, Math.min(1, (20 * Math.log10(m + 1e-9) + 60) / 60))
    }
    out[bus] = e
  }
  return out
}
/** A clip's waveform: its stretch of the stem, mirrored about the middle, in a 0 … n by 0 … 1 box */
function wavePath(env: Float32Array, from: number, to: number) {
  const a = Math.max(0, Math.floor(from * ENV_RATE))
  const b = Math.min(env.length, Math.ceil(to * ENV_RATE))
  if (b - a < 2) return { d: "", n: 1 }
  let top = ""
  let bottom = ""
  for (let i = a; i < b; i++) {
    const h = Math.max(0.03, env[i]) / 2
    top += `${i === a ? "M" : "L"}${i - a} ${(0.5 - h).toFixed(3)}`
    bottom = `L${i - a} ${(0.5 + h).toFixed(3)}` + bottom
  }
  return { d: `${top}${bottom}Z`, n: b - a - 1 }
}

/** Overlapping pieces in rows: each goes in the first row it fits */
function pack(pieces: Piece[]) {
  const rows: Piece[][] = []
  for (const p of [...pieces].sort((a, b) => a.from - b.from)) {
    const row = rows.find((r) => r[r.length - 1].to <= p.from + 0.001)
    if (row) row.push(p)
    else rows.push([p])
  }
  return rows
}

/** The track the address names (music=<key>, or off), else the first */
function trackIn(route: string, film: Film): string | null {
  const keys = film.sound?.tracks.map((k) => k.key) ?? []
  const m = new URLSearchParams(route.split("?")[1] ?? "").get("music")
  if (m === "off") return null
  return m && keys.includes(m) ? m : (keys[0] ?? null)
}
/** A track's lanes: its sections (each a clip his notes pin to), and a stem each, its waveform */
function musicLanes(film: Film, track: string | null): Lane[] {
  const tr = film.sound?.tracks.find((k) => k.key === track)
  if (!tr) return []
  return [
    { id: "music", label: "Music", pieces: tr.sections },
    ...tr.buses.map(([bus, label]) => ({ id: `music-${bus}`, label, pieces: [{ id: `m-${tr.key}-${bus}`, from: tr.span[0], to: tr.span[1], label: `${tr.name}: ${label}`, detail: tr.mood }] })),
  ]
}

/** What the address says about the playhead and the selection, so a comment left now records them (its href) */
function readRoute(route: string, pieces: Map<string, unknown>): { t?: number; sel: Sel } {
  const q = new URLSearchParams(route.split("?")[1] ?? "")
  const t = q.has("t") ? Number(q.get("t")) : undefined
  if (q.get("sel") && pieces.has(q.get("sel")!)) return { t, sel: { kind: "piece", id: q.get("sel")! } }
  if (q.has("from") && q.has("to")) return { t, sel: { kind: "stretch", from: Number(q.get("from")), to: Number(q.get("to")) } }
  return { t, sel: null }
}

/**
 * The film's review rig: the frame scaled to the room, and under it a timeline of lanes (its frames, scenes, camera
 * moves, words and footage), each piece with its times. Click a piece to pick it, Shift-drag for a stretch; Space plays
 * (a pick plays on a loop), Esc lets go. The address keeps the playhead and the pick, so a comment pinned anywhere
 * here records exactly what it's about.
 */
export function Player({ film, start, route, audience }: { film: Film; start: number; route: string; audience: Audience }) {
  const LENGTH = film.length
  const BEATS = film.beats
  // the music: which track (the Music switch, in the address so a comment records it), its lanes after the film's
  const [music, setMusic] = useState<string | null>(() => trackIn(route, film))
  const TRACK = film.sound?.tracks.find((k) => k.key === music) ?? null
  const LANES = useMemo(() => [...film.lanes, ...musicLanes(film, music)], [film, music])
  const PIECES = useMemo(() => piecesOf({ ...film, lanes: LANES }), [film, LANES])
  const STRIP = useMemo(() => stripOf(film), [film])
  const clampT = (v: number) => Math.min(LENGTH - 0.01, Math.max(0, v))
  const [t, setT] = useState(start)
  const [playing, setPlaying] = useState(false)
  const [sel, setSel] = useState<Sel>(() => readRoute(route, PIECES).sel)
  // the sound: its mix, on or off, and which buses are heard (a lane's name mutes it, Alt solos it)
  const mixing = useMix(film, music)
  const mix = mixing.mix
  const [soundOn, setSoundOn] = useState(true)
  // the lanes: every one, or folded to the frames for a bigger picture (his pick, remembered; an address that picks a
  // piece opens them, so the pick shows)
  const [open, setOpen] = useState(() => localStorage.getItem("reel-rig-lanes") !== "folded")
  useEffect(() => localStorage.setItem("reel-rig-lanes", open ? "open" : "folded"), [open])
  useEffect(() => {
    if (sel?.kind === "piece") setOpen(true)
  }, [sel])
  const [heard, setHeard] = useState<Partial<Record<string, boolean>>>({})
  const SOUND_LANES = useMemo(
    () => new Map<string, string>([...(film.sound?.lanes ?? []).map((l) => [l.lane, l.bus] as [string, string]), ...(TRACK?.buses ?? []).map(([bus]) => [`music-${bus}`, `music-${bus}`] as [string, string])]),
    [film, TRACK],
  )
  const ENV = useMemo(() => (mix ? envelopes(mix) : null), [mix])
  const tNow = useRef(start)
  tNow.current = t
  const stage = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const r = readRoute(route, PIECES)
    setT(r.t ?? start)
    setSel(r.sel)
    setPlaying(false)
  }, [start, route, PIECES])
  useEffect(() => setMusic(trackIn(route, film)), [route, film])
  useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const ro = new ResizeObserver(() => setRoom({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const span = useMemo(() => {
    if (sel?.kind === "piece") {
      const p = PIECES.get(sel.id)!
      return { from: p.from, to: p.to }
    }
    if (sel?.kind === "stretch") return { from: sel.from, to: sel.to }
    return null
  }, [sel, PIECES])
  // playing: with sound, the picture follows what's heard (the audio clock); without, the frames' own clock
  useEffect(() => {
    for (const bus of SOUND_LANES.values()) PLAYER.hear(bus, heard[bus] !== false)
  }, [heard, SOUND_LANES])
  const loaded = useRef<Mix | null>(null)
  useEffect(() => {
    if (!playing) return
    // a pick loops; a short one (a tap) in a second and a bit around it, so it's heard in its place
    let a = span?.from ?? 0
    let b = span?.to ?? LENGTH
    if (b - a < 1.2) {
      a = Math.max(0, a - 0.4)
      b = Math.min(LENGTH, a + 1.2)
    }
    const audio = soundOn && mix ? mix : null
    let raf = 0
    let last = performance.now()
    if (audio) {
      if (loaded.current !== audio) {
        PLAYER.load(audio)
        loaded.current = audio
      }
      const from = tNow.current
      void PLAYER.play(from >= b || from < a ? a : from)
    }
    const tick = (now: number) => {
      const dt = (now - last) / 1000
      last = now
      if (audio) {
        const v = PLAYER.time()
        if (v !== null) {
          if (v >= b) {
            void PLAYER.play(a)
            setT(a)
          } else setT(v)
        }
      } else
        setT((v) => {
          const next = v + dt
          return next >= b || next < a ? a : next
        })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      if (audio) PLAYER.stop()
    }
  }, [playing, span, LENGTH, soundOn, mix])
  useEffect(() => () => PLAYER.stop(), [])
  // the address, quietly (the frame isn't told, so the sidebar stays on its keyframe), whenever the film rests
  useEffect(() => {
    if (playing) return
    const q = new URLSearchParams({ t: fmt(t) })
    if (film.sound?.tracks.length) q.set("music", music ?? "off")
    if (sel?.kind === "piece") q.set("sel", sel.id)
    if (sel?.kind === "stretch") {
      q.set("from", fmt(sel.from))
      q.set("to", fmt(sel.to))
    }
    const path = route.split("?")[0]
    history.replaceState(null, "", `${location.pathname}${location.search}#${path}?${q}`)
  }, [t, sel, playing, route, music, film])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, [contenteditable]")) return
      if (e.code === "Space") {
        e.preventDefault()
        setPlaying((p) => !p)
      } else if (e.code === "Escape") setSel(null)
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [])

  const scale = room.w ? Math.min((room.w - 48) / 1920, (room.h - 24) / 1080) : 0
  const beat = [...BEATS].reverse().find((b) => b.t <= t + 0.05) ?? BEATS[0]
  const picked = sel?.kind === "piece" ? PIECES.get(sel.id)! : null

  // the track: scrub by dragging anywhere that isn't a piece; Shift-drag marks a stretch
  const track = useRef<HTMLDivElement>(null)
  const measure = useRef<HTMLDivElement>(null)
  const drag = useRef<{ from: number; stretch: boolean } | null>(null)
  const timeAt = (x: number) => {
    const r = measure.current!.getBoundingClientRect()
    return clampT(((x - r.left) / r.width) * LENGTH)
  }
  const down = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest(".rig-piece")) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setPlaying(false)
    const at = timeAt(e.clientX)
    drag.current = { from: at, stretch: e.shiftKey }
    if (!e.shiftKey) setT(at)
  }
  const move = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    const at = timeAt(e.clientX)
    if (d.stretch) {
      if (Math.abs(at - d.from) > 0.05) setSel({ kind: "stretch", from: r2(Math.min(d.from, at)), to: r2(Math.max(d.from, at)) })
      setT(Math.min(d.from, at))
    } else setT(at)
  }
  const up = () => (drag.current = null)
  const pick = (p: Piece) => {
    setPlaying(false)
    setSel((s) => (s?.kind === "piece" && s.id === p.id ? null : { kind: "piece", id: p.id }))
    setT(p.from)
  }
  const pct = (v: number) => `${(v / LENGTH) * 100}%`
  const buses = [...SOUND_LANES.values()]
  const isHeard = (b: string) => heard[b] !== false
  const toggle = (b: string, solo: boolean) =>
    setHeard((h) => {
      if (!solo) return { ...h, [b]: h[b] === false }
      // Alt: this one alone, or everything back if it already was
      const alone = buses.every((x) => (x === b) === (h[x] !== false))
      return Object.fromEntries(buses.map((x) => [x, alone || x === b]))
    })

  return (
    <div className="reel-page">
      <div className="reel-stage" ref={stage}>
        {scale > 0 && <FilmFrame film={film} t={t} audience={audience} scale={scale} />}
      </div>
      <section className="rig" data-part="rig">
        <div className="rig-top">
          <button type="button" className="film-play" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause" : "Play"} title={span ? "Play the pick on a loop (Space)" : "Play (Space)"}>
            {playing ? (
              <svg width="14" height="14" viewBox="0 0 14 14"><rect x="2" y="1" width="3.5" height="12" rx="1" fill="currentColor" /><rect x="8.5" y="1" width="3.5" height="12" rx="1" fill="currentColor" /></svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 14 14"><path d="M3.5 1.6v10.8c0 .5.5.8.9.5l8.4-5.4a.6.6 0 0 0 0-1L4.4 1.1c-.4-.3-.9 0-.9.5Z" fill="currentColor" /></svg>
            )}
          </button>
          <span className="rig-time mono">
            {fmt(t)} <span>/ {fmt(LENGTH)} s</span>
          </span>
          {film.sound && (
            <div className="rig-sound" title={mixing.error ? `No sound yet: ${mixing.error}` : mix ? `Sound effects: ${mix.placed.length} hits, true peak ${mix.peak.toFixed(1)} dBTP` : `Mixing the sound… ${mixing.done} of ${mixing.of || "…"} recordings`}>
              <span className="rig-sound-name">Sound</span>
              <div className="rig-toggle" role="radiogroup" aria-label="Sound">
                {[false, true].map((on) => (
                  <button key={String(on)} type="button" role="radio" aria-checked={soundOn === on} data-on={soundOn === on || undefined} disabled={on && !mix} onClick={() => setSoundOn(on)}>
                    {on ? (mix ? "On" : mixing.error ? "None" : "…") : "Off"}
                  </button>
                ))}
              </div>
            </div>
          )}
          {!!film.sound?.tracks.length && (
            <div className="rig-sound" title={TRACK ? `${TRACK.name}: ${TRACK.mood}${!mix && !mixing.error ? ` (playing it… ${mixing.done} of ${mixing.of || "…"} recordings)` : ""}` : "The effects alone"}>
              <span className="rig-sound-name">Music</span>
              <div className="rig-toggle" role="radiogroup" aria-label="Music">
                {[null, ...film.sound.tracks].map((k) => (
                  <button
                    key={k?.key ?? "off"}
                    type="button"
                    role="radio"
                    aria-checked={music === (k?.key ?? null)}
                    data-on={music === (k?.key ?? null) || undefined}
                    title={k ? k.mood : "The effects alone"}
                    onClick={() => {
                      setPlaying(false)
                      setMusic(k?.key ?? null)
                    }}
                  >
                    {k ? (music === k.key && !mix && !mixing.error ? "…" : k.name) : "Off"}
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="rig-note">
            {picked ? (
              <>
                <strong>
                  {picked.lane} · {picked.label}
                </strong>
                <span className="mono">
                  {fmt(picked.from)}–{fmt(picked.to)} s
                </span>{" "}
                {picked.detail}
              </>
            ) : sel?.kind === "stretch" ? (
              <>
                <strong>Stretch</strong>
                <span className="mono">
                  {fmt(sel.from)}–{fmt(sel.to)} s
                </span>{" "}
                Plays on a loop. Leave a comment on it, or Esc to let go.
              </>
            ) : (
              <>
                <strong>{beat.label}</strong> {beat.note}
              </>
            )}
          </p>
          <button type="button" className="rig-fold" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? "Fold the lanes" : "Show every lane"} title={open ? "Fold the lanes away: just the frames, and a bigger picture" : "Show every lane"}>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M3.5 5.25 7 8.75l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
        <div className="rig-lanes" ref={track} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} title="Drag to scrub · Shift-drag to mark a stretch">
          <div className="rig-measure" ref={measure} />
          <div className="rig-ruler">
            {Array.from({ length: Math.floor(LENGTH) + 1 }, (_, s) => (
              <span key={s} className="mono" style={{ left: pct(s) }}>
                {s}
              </span>
            ))}
            {BEATS.map((b) => (
              <i key={b.id} className="rig-beat" data-on={b === beat || undefined} style={{ left: pct(b.t) }} title={b.label} />
            ))}
          </div>
          <div className="rig-lane rig-strip" data-lane="frames">
            <span className="rig-label">Frames</span>
            <div className="rig-row">
              {STRIP.map((f) => (
                <img key={f.src} src={f.src} alt="" draggable={false} onError={(e) => (e.currentTarget.style.visibility = "hidden")} style={{ left: pct(f.t - 0.25), width: pct(0.5) }} />
              ))}
            </div>
          </div>
          <div className="rig-more" data-folded={!open || undefined}>
          <div className="rig-more-in" inert={!open || undefined}>
          {LANES.filter((lane) => !SOUND_LANES.has(lane.id)).map((lane) => (
            <div key={lane.id} className="rig-lane" data-lane={lane.id}>
              <span className="rig-label">{lane.label}</span>
              <div className="rig-rows">
                {pack(lane.pieces).map((row, i) => (
                  <div key={i} className="rig-row">
                    {row.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="rig-piece"
                        data-on={(sel?.kind === "piece" && sel.id === p.id) || undefined}
                        data-now={(t >= p.from && t < p.to) || undefined}
                        style={{ left: pct(p.from), width: pct(p.to - p.from) }}
                        title={`${p.label} · ${fmt(p.from)}–${fmt(p.to)} s${p.detail ? `\n${p.detail}` : ""}`}
                        onClick={() => pick(p)}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ))}
          {SOUND_LANES.size > 0 && (
          <div className="rig-buses">
          {LANES.map((lane) => {
            const bus = SOUND_LANES.get(lane.id)
            if (!bus) return null
            const env = ENV?.[bus]
            return (
              <div key={lane.id} className="rig-lane rig-bus" data-lane={lane.id} data-muted={!isHeard(bus) || undefined}>
                <button type="button" className="rig-label rig-mute" onClick={(e) => toggle(bus, e.altKey)} title={`${lane.label}: ${isHeard(bus) ? "mute it" : "hear it"} · Alt-click to hear it alone`}>
                  {lane.label}
                </button>
                <div className="rig-rows">
                  <div className="rig-row">
                    {[...lane.pieces]
                      .sort((p, q) => q.to - q.from - (p.to - p.from))
                      .map((p) => {
                        const w = env ? wavePath(env, p.from, p.to) : null
                        return (
                          <button
                            key={p.id}
                            type="button"
                            className="rig-piece rig-clip"
                            data-on={(sel?.kind === "piece" && sel.id === p.id) || undefined}
                            data-now={(t >= p.from && t < p.to) || undefined}
                            style={{ left: pct(p.from), width: pct(p.to - p.from) }}
                            title={`${p.label} · ${fmt(p.from)}–${fmt(p.to)} s${p.detail ? `\n${p.detail}` : ""}`}
                            onClick={() => pick(p)}
                          >
                            {w?.d && (
                              <svg viewBox={`0 0 ${w.n} 1`} preserveAspectRatio="none" aria-hidden="true">
                                <path d={w.d} />
                              </svg>
                            )}
                          </button>
                        )
                      })}
                  </div>
                </div>
              </div>
            )
          })}
          </div>
          )}
          </div>
          </div>
          {sel?.kind === "stretch" && <div className="rig-stretch" style={{ left: `calc(var(--label) + (100% - var(--label)) * ${sel.from / LENGTH})`, width: `calc((100% - var(--label)) * ${(sel.to - sel.from) / LENGTH})` }}>
            <span className="mono">{fmt(sel.from)}–{fmt(sel.to)} s</span>
          </div>}
          <div className="rig-head" style={{ left: `calc(var(--label) + (100% - var(--label)) * ${t / LENGTH})` }} />
        </div>
      </section>
    </div>
  )
}
