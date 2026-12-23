import { POSTS, SHOTS } from "../../private/content"
import { camera, count, day, entry, lerp, Line, lineOf, monthOf, Picture, stillsAt, Words } from "../kit"
import type { FrameProps } from "../kit"
import { Island } from "../Island"
import { heightAt, Subject, widthAt } from "../Subject"
import type { Shot } from "../types"

/**
 * Direction 1, the calendar: the whole series is one white board laid out May to December, the work on #f2f2f2
 * plates in their months. His site's dark island is the timeline at the foot, one tick per merged PR. The camera
 * trucks left over the board the whole time (the current), pushing into a plate and pulling back for each lockup.
 */
const INK = "#0b0b0b"
const PLATE = "#f2f2f2"
const PAD = 52

/** The ticks and marks a shot lights on the island */
function islandOf(shot: Shot) {
  return { lit: shot.prs ?? [], marks: shot.prs?.length || !shot.date ? [] : [shot.date] }
}

/** Where a shot's plate sits, and its subject inside it, in board pixels */
function plateOf(shot: Shot, wide: boolean, W: number) {
  const gap = shot.kind === "trio" || shot.kind === "pair" ? 28 : 0
  const maxW = wide ? 980 : W - 2 * 72 - 2 * PAD
  const maxH = wide ? 740 : 640
  let h = Math.min(maxH, heightAt(shot, maxW, gap))
  let w = widthAt(shot, h, gap)
  if (w > maxW) {
    w = maxW
    h = heightAt(shot, w, gap)
  }
  const pw = w + 2 * PAD
  const ph = h + 2 * PAD
  const cx = wide ? 1310 : W / 2
  const cy = wide ? 470 : 850
  return { x: cx - pw / 2, y: cy - ph / 2, pw, ph, w, h, gap }
}

export function Calendar(fp: FrameProps) {
  const { shot, post, ts, t, aspect, W, H, audience } = fp
  const wide = aspect === "16:9"
  const M = wide ? 120 : 72
  const cam = camera(shot, t)
  const line = lineOf(shot, audience)
  const isl = islandOf(shot)

  if (shot.kind === "lockup" || shot.kind === "finale") return <Overview {...fp} />

  if (shot.kind === "number") {
    const n = count(shot, ts)
    const grow = lerp(wide ? 1.55 : 1.05, wide ? 2.05 : 1.3, t)
    return (
      <div className="frame" style={{ background: "#fff", width: W, height: H }}>
        <div style={{ position: "absolute", inset: 0, transform: `translateX(${cam.x}px)` }}>
          <div style={{ position: "absolute", left: M - 14, top: wide ? 110 : 170, display: "flex", flexDirection: wide ? "row" : "column", alignItems: wide ? "flex-end" : "flex-start", gap: wide ? 36 : 8 }}>
            <div className="geist tab" style={{ fontSize: wide ? 400 : 330, fontWeight: 500, letterSpacing: "-0.055em", lineHeight: 0.8, color: INK }}>{n}</div>
            <Words text={line} ts={ts} at={shot.enter ?? 0} size={wide ? 64 : 56} width={wide ? 820 : W - 2 * M} color={INK} style={{ paddingBottom: wide ? 4 : 0, paddingLeft: wide ? 0 : 14 }} />
          </div>
        </div>
        <Island
          cx={W / 2}
          cy={wide ? 820 : 1010}
          scale={grow}
          lit={shot.prs}
          shown={n}
          label={shot.date ? day(shot.date) : "Jun 8 – Nov 30"}
          colour={post.soft}
        />
      </div>
    )
  }

  const pl = plateOf(shot, wide, W)
  const nextPl = fp.next && fp.next.media ? plateOf(fp.next, wide, W) : null
  const nextStill = fp.next ? stillsAt(fp.next, "in")[0] : undefined
  return (
    <div className="frame" style={{ background: "#fff", width: W, height: H }}>
      {/* the board: it trucks left the whole time */}
      <div style={{ position: "absolute", inset: 0, transform: `translateX(${cam.x * 2}px)` }}>
        {shot.date && (
          <div className="geist" style={{ position: "absolute", left: M, top: wide ? 92 : 76, fontSize: wide ? 30 : 28, fontWeight: 500, color: INK, letterSpacing: "-0.01em" }}>
            {day(shot.date)}
          </div>
        )}
        <Words text={line} ts={ts} at={shot.enter ?? 0} size={wide ? 76 : 64} width={wide ? 600 : W - 2 * M} tracking="-0.035em" lh={1.04} color={INK} style={{ position: "absolute", left: M, top: wide ? 380 : 150 }} />
        {/* its plate, pushing in */}
        <div
          style={{
            position: "absolute",
            left: pl.x,
            top: pl.y,
            width: pl.pw,
            height: pl.ph,
            background: PLATE,
            borderRadius: 44,
            transform: `scale(${cam.s})`,
            transformOrigin: "50% 50%",
          }}
        >
          <Subject fp={fp} x={PAD} y={PAD} w={pl.w} h={pl.h} gap={pl.gap} r={22} still itemStyle={{ boxShadow: "0 0 0 1px rgb(0 0 0 / 0.05)" }} />
        </div>
        {/* the next plate on the board, coming in from the right */}
        {nextPl && nextStill && (
          <div
            style={{
              position: "absolute",
              left: pl.x + pl.pw + 96,
              top: nextPl.y,
              width: nextPl.pw,
              height: nextPl.ph,
              background: PLATE,
              borderRadius: 44,
            }}
          >
            <Picture still={nextStill} w={(nextPl.w - nextPl.gap * 2) / (fp.next!.kind === "trio" ? 3 : fp.next!.kind === "pair" ? 2 : 1)} h={nextPl.h} radius={22} audience={audience} style={{ position: "absolute", left: PAD, top: PAD }} />
          </div>
        )}
      </div>
      <Island cx={W / 2} cy={H - (wide ? 76 : 84)} lit={isl.lit} marks={isl.marks} label={shot.date ? day(shot.date) : undefined} colour={post.soft} />
    </div>
  )
}

/** The lockup and the finale: pulled back over the whole board, month by month */
function Overview(fp: FrameProps) {
  const { shot, post, ts, t, aspect, W, H } = fp
  const wide = aspect === "16:9"
  const M = wide ? 120 : 72
  const cam = camera(shot, t)
  const finale = shot.kind === "finale"
  const months = [6, 7, 8, 9, 10, 11, 12]
  const names = ["June", "July", "August", "September", "October", "November", "December"]
  const colW = (W - 2 * M) / months.length
  const top = wide ? 150 : 140
  const plateH = wide ? 132 : 104
  // every shot with a picture and a date, in its month: this post's (or, at the finale, every post's) lit
  const placed = SHOTS.filter((s) => s.date && s.media)
  const stacks = new Map<number, number>()
  const lines = (shot.line ?? "").split("|")
  const step = shot.dur / lines.length
  const k = finale ? Math.min(lines.length - 1, Math.floor(ts / step)) : 0
  const p = entry(shot, ts)
  const allLit = SHOTS.filter((s) => (finale ? true : s.post === shot.post)).flatMap((s) => s.prs ?? [])
  const marks = SHOTS.filter((s) => (finale || s.post === shot.post) && s.date && !s.prs?.length).map((s) => s.date!)
  return (
    <div className="frame" style={{ background: "#fff", width: W, height: H }}>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${cam.s})`, transformOrigin: "50% 40%" }}>
        {months.map((m, i) => (
          <div key={m} style={{ position: "absolute", left: M + i * colW, top: top - (wide ? 58 : 50), width: colW, height: wide ? 640 : 760, borderLeft: i ? "1px solid #ececec" : undefined }}>
            <div className="geist" style={{ paddingLeft: i ? 14 : 0, fontSize: wide ? 22 : 17, fontWeight: 500, color: INK }}>{wide ? names[i] : names[i].slice(0, 3)}</div>
          </div>
        ))}
        {placed.map((s) => {
          const m = monthOf(s.date!)
          const i = months.indexOf(m)
          if (i < 0) return null
          const y = stacks.get(m) ?? 0
          const lit = finale || s.post === shot.post
          const still = stillsAt(s, "hold")[0]
          const n = s.kind === "trio" ? 3 : s.kind === "pair" ? 2 : 1
          const pw = Math.min(colW - 28, Math.max(70, plateH * (s.box ?? 1) * n * 0.82))
          stacks.set(m, y + plateH + 14)
          return (
            <div key={s.id} style={{ position: "absolute", left: M + i * colW + (i ? 14 : 0), top: top + y, width: pw, height: plateH, borderRadius: 14, background: lit ? PLATE : undefined, boxShadow: lit ? undefined : "inset 0 0 0 1.5px #e4e4e4", overflow: "hidden" }}>
              {lit && still && <Picture still={still} w={pw - 16} h={plateH - 16} radius={8} audience={fp.audience} style={{ position: "absolute", left: 8, top: 8 }} />}
            </div>
          )
        })}
      </div>
      {/* the words */}
      <div style={{ position: "absolute", left: M, bottom: wide ? 170 : 190, right: M, display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 40 }}>
        {finale ? (
          <Words key={k} text={lines[k]} ts={ts} at={k * step} size={wide ? 104 : 84} width={wide ? 1500 : W - 2 * M} tracking="-0.045em" lh={0.98} color={INK} />
        ) : (
          <Line p={p}>
            <div className="geist" style={{ fontSize: wide ? 150 : 120, fontWeight: 500, letterSpacing: "-0.045em", lineHeight: 0.95, color: INK }}>{shot.line}</div>
          </Line>
        )}
        {!finale && (
          <div className="geist" style={{ fontSize: wide ? 30 : 26, fontWeight: 400, color: INK, textAlign: "right", lineHeight: 1.3, paddingBottom: 10 }}>
            May to December
            <br />
            <span style={{ opacity: 0.5 }}>{post.n} of {POSTS.length}</span>
          </div>
        )}
      </div>
      <Island cx={W / 2} cy={H - (wide ? 76 : 84)} lit={allLit} marks={marks} label={finale ? "35 PRs" : post.name} colour={post.soft} />
    </div>
  )
}
