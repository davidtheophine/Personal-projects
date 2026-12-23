import { POSTS, SHOTS } from "../../private/content"
import { camera, count, easeOut, ENTER, entry, lerp, Line, lineOf, Picture, stillsAt, Words } from "../kit"
import type { FrameProps } from "../kit"
import { heightAt, Subject, widthAt } from "../Subject"

/**
 * Direction 2, colour fields: each post is one flat field of its colour, a poster in every frame. The UI is cropped
 * tight and big, often bleeding off an edge, lifted off the field by a contact shadow. One display word a shot in
 * Faculty Glyphic, the line under it in Geist, both in the field's own deep ink. Cuts are shape matches and wipes of
 * the next field coming in from the right.
 */
const lift = (ink: string) => `0 2px 3px color-mix(in oklch, ${ink} 30%, transparent), 0 40px 90px -30px color-mix(in oklch, ${ink} 45%, transparent)`

export function Fields(fp: FrameProps) {
  const { shot, post, ts, t, aspect, W, H, audience } = fp
  const wide = aspect === "16:9"
  const M = wide ? 112 : 72
  const ink = post.ink
  const cam = camera(shot, t)
  const p = entry(shot, ts)
  const line = lineOf(shot, audience)

  if (shot.kind === "lockup") {
    return (
      <div className="frame" style={{ background: post.field, width: W, height: H, color: ink }}>
        <div style={{ position: "absolute", left: M, top: wide ? 250 : 380, transform: `scale(${cam.s})`, transformOrigin: "0 50%" }}>
          <Line p={p}>
            <div className="glyphic" style={{ fontSize: wide ? 380 : 260, lineHeight: 0.92, letterSpacing: "-0.03em" }}>{shot.line}</div>
          </Line>
        </div>
        <div className="geist" style={{ position: "absolute", left: M + 8, bottom: wide ? 96 : 110, fontSize: wide ? 40 : 36, fontWeight: 500, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
          May to December
          <div style={{ fontWeight: 400, opacity: 0.6 }}>{post.n} of {POSTS.length}</div>
        </div>
      </div>
    )
  }

  if (shot.kind === "finale") return <Finale {...fp} />

  if (shot.kind === "number") {
    const n = count(shot, ts)
    const slide = lerp(120, 0, easeOut(ts / (shot.dur * 0.5)))
    return (
      <div className="frame" style={{ background: post.field, width: W, height: H, color: ink }}>
        <div style={{ position: "absolute", left: M - 20 + slide, bottom: wide ? 110 : 150, display: "flex", flexDirection: wide ? "row" : "column", alignItems: wide ? "flex-end" : "flex-start", gap: wide ? 48 : 0 }}>
          <div className="glyphic tab" style={{ fontSize: wide ? 900 : 700, lineHeight: 0.74, letterSpacing: "-0.04em" }}>{n}</div>
          <Words text={line} ts={ts} at={shot.enter ?? 0} size={wide ? 60 : 56} width={wide ? 560 : W - 2 * M} style={{ paddingBottom: wide ? 10 : 0, paddingLeft: wide ? 0 : 20, marginTop: wide ? 0 : 40 }} />
        </div>
      </div>
    )
  }

  // the subject: big, to the right (16:9) or below (4:5), bleeding where it's tall
  const multi = shot.kind === "trio" || shot.kind === "pair"
  const gap = multi ? 40 : 0
  const tall = (shot.box ?? 1) < 0.7
  let box: { x: number; y: number; w: number; h: number }
  if (wide) {
    if (tall && !multi) {
      const h = 1200
      const w = widthAt(shot, h, gap)
      box = { x: 1810 - w, y: 150, w, h }
    } else if (multi) {
      const h = shot.kind === "trio" ? 900 : 1000
      const w = widthAt(shot, h, gap)
      box = { x: Math.max(700, 1840 - w), y: 130, w, h }
    } else {
      const w = shot.kind === "doc" ? 1100 : 1000
      const h = heightAt(shot, w, gap)
      box = { x: 1840 - w, y: Math.max(90, (H - h) / 2 + 20), w, h }
    }
  } else {
    if (tall && !multi) {
      const h = 1100
      const w = widthAt(shot, h, gap)
      box = { x: W - M - w + 30, y: 470, w, h }
    } else {
      const w = W - (multi ? 60 : 2 * M)
      const h = heightAt(shot, w, gap)
      box = { x: (W - w) / 2, y: Math.max(560, H - h - 150), w, h }
    }
  }
  const stagger = shot.kind === "trio" ? [0, 80, 160] : shot.kind === "pair" ? [0, 90] : []
  // the cold opens: the post's line as the display, alone
  const opener = !shot.display
  return (
    <div className="frame" style={{ background: post.field, width: W, height: H, color: ink }}>
      <Subject fp={fp} x={box.x} y={box.y} w={box.w} h={box.h} gap={gap} r={36} stagger={stagger} itemStyle={{ boxShadow: lift(ink) }} />
      <div style={{ position: "absolute", left: M, top: wide ? (opener ? 330 : 260) : 96, width: wide ? (multi ? 560 : 640) : W - 2 * M }}>
        {opener ? (
          <Words text={line} ts={ts} at={shot.enter ?? 0} size={wide ? 120 : 104} width={wide ? 640 : W - 2 * M} className="glyphic" weight={400} tracking="-0.02em" lh={1} charW={0.5} />
        ) : (
          <>
            <Line p={easeOut((ts - (shot.enter ?? 0)) / ENTER)}>
              <div className="glyphic" style={{ fontSize: Math.min(wide ? 230 : 200, ((wide ? (multi ? 520 : 600) : W - 2 * M) / (shot.display!.length * 0.6)) | 0), lineHeight: 0.95, letterSpacing: "-0.03em", whiteSpace: "nowrap" }}>{shot.display}</div>
            </Line>
            <Words text={line} ts={ts} at={(shot.enter ?? 0) + 0.1} size={wide ? 44 : 40} width={wide ? (multi ? 560 : 640) : W - 2 * M} tracking="-0.02em" lh={1.12} style={{ marginTop: wide ? 36 : 24 }} />
          </>
        )}
      </div>
    </div>
  )
}

/** The four fields side by side, each with its post's work, over a white foot that carries the three lines */
function Finale(fp: FrameProps) {
  const { shot, ts, t, aspect, W, H, audience } = fp
  const wide = aspect === "16:9"
  const cam = camera(shot, t)
  const lines = (shot.line ?? "").split("|")
  const step = shot.dur / lines.length
  const k = Math.min(lines.length - 1, Math.floor(ts / step))
  const bandH = wide ? 700 : 860
  const colW = W / 4
  return (
    <div className="frame" style={{ background: "#fff", width: W, height: H }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: bandH, transform: `scale(${cam.s})`, transformOrigin: "50% 100%" }}>
        {POSTS.map((po, i) => {
          const pick = SHOTS.find((s) => s.post === po.n && s.media && s.kind !== "trio" && s.kind !== "pair" && s.kind !== "morph")
          const still = pick ? stillsAt(pick, "hold")[0] : undefined
          return (
            <div key={po.n} style={{ position: "absolute", left: i * colW, top: 0, width: colW, height: bandH, background: po.field }}>
              {still && <Picture still={still} w={colW - (wide ? 120 : 60)} h={bandH - (wide ? 200 : 160)} radius={wide ? 28 : 16} audience={audience} style={{ position: "absolute", left: wide ? 60 : 30, top: wide ? 100 : 80, boxShadow: lift(po.ink) }} />}
            </div>
          )
        })}
      </div>
      <Words key={k} text={lines[k]} ts={ts} at={k * step} size={wide ? 150 : 104} width={W - 160} className="glyphic" weight={400} tracking="-0.02em" lh={1} charW={0.5} color="#0b0b0b" style={{ position: "absolute", left: wide ? 112 : 64, top: bandH + (wide ? 96 : 120) }} />
    </div>
  )
}
