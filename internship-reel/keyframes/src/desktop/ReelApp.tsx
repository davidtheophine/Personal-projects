import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { POSTS, SHOTS } from "../private/content"
import { useFramePicks, useFrameRoute } from "../frame/bridge"
import { Library } from "../film/Library"
import { FilmFrame, Player } from "../film/Player"
import { FILMS } from "../film/registry"
import { PRS_DEFAULT } from "../film/reel/Reel"
import { Frame } from "../reel/Frame"
import { clock, DIRS, frameSize, momentT, postLength, RULES, startOf } from "../reel/kit"
import type { Aspect, Audience, Dir, Moment, Shot } from "../reel/types"

/**
 * The keyframes' app (app.html): a shot at a time, its frame scaled to fit above a card that says what happens in it
 * (#/shot/<id>), or the round's canvas: the storyboard in all three directions and every cut as a pair (#/canvas).
 */
export function ReelApp() {
  const [route] = useFrameRoute()
  const picks = useFramePicks()
  const dir = (picks.direction as Dir) || "calendar"
  const moment = (picks.moment as Moment) || "hold"
  const aspect: Aspect = picks.aspect === "4x5" ? "4:5" : "16:9"
  const audience = (picks.audience as Audience) || "public"
  const page = route.split("?")[0]
  if (page === "/canvas") return <Canvas moment={moment} audience={audience} />
  // round 2: the film, to play and scrub, opened on a keyframe (?t=); or one frame of it alone
  const at = Number(new URLSearchParams(route.split("?")[1] ?? "").get("t") ?? 0)
  if (page === "/library") return <Library />
  // a film by its id: /film/1 is round 2's Post 1, /film/reel round 3's film
  // the reel's "35 PRs" pill picks a version: its own film (the default one is the reel itself)
  const filmId = page.split("/")[2] ?? ""
  const version = filmId === "reel" && picks.prs && picks.prs !== PRS_DEFAULT ? `reel-${picks.prs}` : filmId
  const film = FILMS[version] ?? FILMS[filmId] ?? FILMS["1"]
  if (page.startsWith("/film/")) return <Player film={film} start={at} route={route} audience={audience} />
  if (page.startsWith("/filmframe/")) return <FilmFrame film={film} t={at} audience={audience} scale={1} />
  // one frame alone at its own size: for screenshots, and for rendering the video later
  if (page.startsWith("/frame/")) {
    const shot = SHOTS.find((s) => s.id === page.slice(7)) ?? SHOTS[0]
    return <Frame shot={shot} dir={dir} moment={moment} aspect={aspect} audience={audience} scale={1} />
  }
  const id = page.startsWith("/shot/") ? page.slice(6) : SHOTS[0].id
  const shot = SHOTS.find((s) => s.id === id) ?? SHOTS[0]
  return <ShotPage shot={shot} dir={dir} moment={moment} aspect={aspect} audience={audience} />
}

/** The room a box has, kept up to date */
function useRoom<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [room, setRoom] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setRoom({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    setRoom({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])
  return [ref, room] as const
}

function ShotPage({ shot, dir, moment, aspect, audience }: { shot: Shot; dir: Dir; moment: Moment; aspect: Aspect; audience: Audience }) {
  const [stage, room] = useRoom<HTMLDivElement>()
  const { W, H } = frameSize(aspect)
  const scale = room.w ? Math.min((room.w - 48) / W, (room.h - 40) / H) : 0
  const post = POSTS[shot.post - 1]
  const inPost = SHOTS.filter((s) => s.post === shot.post)
  const i = inPost.indexOf(shot)
  const start = startOf(shot)
  const at = start + momentT(shot, moment) * shot.dur
  const veiled = audience === "public" && Object.values(shot.media ?? {}).some((st) => st?.some((s) => s.unreleased))
  useEffect(() => {
    document.title = `${post.n}.${i + 1} ${shot.label} · May to December`
  }, [post.n, i, shot.label])
  return (
    <div className="reel-page" data-dir={dir}>
      <div className="reel-stage" ref={stage}>
        {scale > 0 && <Frame shot={shot} dir={dir} moment={moment} aspect={aspect} audience={audience} scale={scale} style={{ boxShadow: "0 0 0 1px var(--hair)" }} />}
      </div>
      <section className="reel-card" data-part="shot-card">
        <div className="reel-col">
          <div className="reel-time mono">
            {post.n}.{i + 1} · {clock(start)}–{clock(start + shot.dur)} of {clock(postLength(shot.post))} · this frame {clock(at)}
          </div>
          <h1 className="reel-title">{shot.label}</h1>
          <p>{shot.beat}</p>
        </div>
        <div className="reel-col">
          <h2>On screen</h2>
          <p>{shot.picture[dir]}</p>
          <h2>Move</h2>
          <p>{shot.move[dir]}</p>
        </div>
        <div className="reel-col">
          <h2>Cut in</h2>
          <p>
            {shot.cutIn.how} <span className="reel-rule">Rule {shot.cutIn.rule}, {RULES[shot.cutIn.rule]}</span>
          </p>
          <h2>Cut out</h2>
          <p>
            {shot.cutOut.how} <span className="reel-rule">Rule {shot.cutOut.rule}, {RULES[shot.cutOut.rule]}</span>
          </p>
        </div>
        <div className="reel-col">
          <h2>Sound</h2>
          <p>{shot.sound}</p>
          <h2>Facts</h2>
          <p>
            {shot.facts}
            {veiled && " In Public the screens stay out of focus until launch."}
          </p>
        </div>
      </section>
    </div>
  )
}

/* ---------- the round's canvas ---------- */

const TILE = 0.17
const PAIR = 0.105

function Canvas({ moment, audience }: { moment: Moment; audience: Audience }) {
  return (
    <div className="reel-canvas">
      <header className="canvas-head">
        <h1>May to December, round 1</h1>
        <p>
          Every shot of the four posts in the three directions, at the moment picked below ({moment === "in" ? "In" : moment === "hold" ? "Hold" : "Out"}). Under
          each post, its cuts: the frame a shot leaves on beside the frame the next one enters on, so each match reads as two stills.
        </p>
        <div className="canvas-dirs" style={{ gridTemplateColumns: `220px repeat(3, ${1920 * TILE}px)` }}>
          <span />
          {DIRS.map((d) => (
            <span key={d.id}>{d.label}</span>
          ))}
        </div>
      </header>
      {POSTS.map((post) => {
        const shots = SHOTS.filter((s) => s.post === post.n)
        return (
          <section key={post.n} className="canvas-post" data-part={`post-${post.n}`}>
            <h2>
              {post.n} {post.name} <span>{post.idea} {clock(postLength(post.n))}</span>
            </h2>
            {shots.map((s, i) => (
              <div key={s.id} className="canvas-row" style={{ gridTemplateColumns: `220px repeat(3, ${1920 * TILE}px)` }}>
                <div className="canvas-label">
                  <strong>
                    {post.n}.{i + 1} {s.label}
                  </strong>
                  <span className="mono">
                    {clock(startOf(s))} · {s.dur.toFixed(1)} s
                  </span>
                </div>
                {DIRS.map((d) => (
                  <Frame key={d.id} shot={s} dir={d.id} moment={moment} aspect="16:9" audience={audience} scale={TILE} />
                ))}
              </div>
            ))}
            <h3>The cuts</h3>
            {DIRS.map((d) => (
              <div key={d.id} className="canvas-cuts">
                <div className="canvas-cuts-dir">{d.label}</div>
                <div className="canvas-pairs">
                  {shots.slice(0, -1).map((s, i) => (
                    <figure key={s.id} className="canvas-pair">
                      <div className="canvas-pair-frames">
                        <Frame shot={s} dir={d.id} moment="out" aspect="16:9" audience={audience} scale={PAIR} />
                        <Frame shot={shots[i + 1]} dir={d.id} moment="in" aspect="16:9" audience={audience} scale={PAIR} />
                      </div>
                      <figcaption>
                        <strong>
                          {post.n}.{i + 1} → {post.n}.{i + 2}
                        </strong>{" "}
                        {s.cutOut.how}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            ))}
          </section>
        )
      })}
    </div>
  )
}
