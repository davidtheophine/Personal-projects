import { PROJECTS, PROTOTYPES, PRS, TOOLS } from "../../private/content"
import { camera, count, day2, easeOut, entry, Line, lineOf, Picture, publicTitle, stillsAt, Words } from "../kit"
import type { FrameProps } from "../kit"
import { Subject, widthAt } from "../Subject"
import type { Audience, Shot } from "../types"

/**
 * Direction 3, the changelog: a dark ground and a ledger in Geist Mono, the way a git log reads. Each clip is cut
 * from its own line (a PR, a project, a prototype), lit in white with its reference in the post's colour. Big figures
 * count once in mono; split screens put two to four phones in step. The densest of the three: it shows the volume.
 */
const BG = "#0c0c0c"
const WHITE = "rgb(255 255 255 / 0.94)"
const DIM = "rgb(255 255 255 / 0.26)"

type Row = { key: string; ref: string; date: string; title: string; on: boolean }

/** The post's ledger, with the rows this shot is cut from lit */
function rowsOf(shot: Shot, audience: Audience): Row[] {
  const lit = new Set(shot.prs ?? [])
  if (shot.post === 1)
    return PRS.map((p) => ({
      key: String(p.n),
      ref: `#${p.n}`,
      date: day2(p.date),
      title: audience === "public" && p.titlePublic ? p.titlePublic : p.title,
      on: lit.has(p.n),
    }))
  const list = shot.post === 2 ? PROJECTS : shot.post === 3 ? PROTOTYPES : TOOLS
  const ref = shot.post === 2 ? "led" : shot.post === 3 ? "proto" : "tool"
  return list.map((r) => ({ key: r.id + r.title, ref, date: day2(r.date), title: publicTitle(r.title, audience), on: r.id === shot.id || (shot.kind === "lockup" ? true : false) }))
}

function Ledger({ rows, x, y, w, size, lh, colour, max }: { rows: Row[]; x: number; y: number; w: number; size: number; lh: number; colour: string; max: number }) {
  // a window of rows, the first lit one a third of the way down
  const first = Math.max(0, rows.findIndex((r) => r.on))
  const start = Math.max(0, Math.min(rows.length - max, first - Math.floor(max / 3)))
  const shown = rows.slice(start, start + max)
  const refW = size * 5.2
  const dateW = size * 4.7
  return (
    <div className="mono" style={{ position: "absolute", left: x, top: y, width: w, fontSize: size, lineHeight: `${lh}px` }}>
      {shown.map((r) => (
        <div key={r.key} style={{ display: "flex", whiteSpace: "nowrap", color: r.on ? WHITE : DIM }}>
          <span style={{ width: refW, flex: "none", color: r.on ? colour : DIM }}>{r.ref}</span>
          <span style={{ width: dateW, flex: "none" }}>{r.date}</span>
          <span>{r.title}</span>
        </div>
      ))}
    </div>
  )
}

const CAPTIONS: Record<string, string[]> = {
  "p2-benefits": ["DRI · Oct 28", "Design Runway · Nov 10", "Handoff · Nov 17"],
  "p2-mobile": ["Discover", "The lists menu", "The switcher"],
  "p1-margin": ["Buying power", "Rates"],
}

export function Changelog(fp: FrameProps) {
  const { shot, post, ts, t, aspect, W, H, audience } = fp
  const wide = aspect === "16:9"
  const M = wide ? 112 : 72
  const cam = camera(shot, t)
  const p = entry(shot, ts)
  const line = lineOf(shot, audience)
  const rows = rowsOf(shot, audience)
  const marker = (
    <div className="mono" style={{ position: "absolute", left: M, top: wide ? 72 : 60, fontSize: wide ? 20 : 18, color: "rgb(255 255 255 / 0.55)" }}>
      {String(post.n).padStart(2, "0")}/04 <span style={{ color: WHITE, marginLeft: 12 }}>{post.name}</span>
    </div>
  )
  const lineEl = (top: number, size = wide ? 54 : 50, width = wide ? 720 : W - 2 * M) => (
    <Words text={line} ts={ts} at={shot.enter ?? 0} size={size} width={width} lh={1.08} color={WHITE} style={{ position: "absolute", left: M, top }} />
  )

  if (shot.kind === "lockup" || shot.kind === "finale") {
    const finale = shot.kind === "finale"
    const lines = (shot.line ?? "").split("|")
    const step = shot.dur / lines.length
    const k = finale ? Math.min(lines.length - 1, Math.floor(ts / step)) : 0
    const all: Row[] = finale
      ? [...PRS.map((r) => ({ key: String(r.n), ref: `#${r.n}`, date: day2(r.date), title: audience === "public" && r.titlePublic ? r.titlePublic : r.title, on: true }))]
      : rows.map((r) => ({ ...r, on: true }))
    const size = all.length > 20 ? (wide ? 15 : 12) : wide ? 22 : 18
    const lh = all.length > 20 ? (wide ? 24 : 20) : wide ? 44 : 36
    return (
      <div className="frame" style={{ background: BG, width: W, height: H }}>
        {!finale && marker}
        <div style={{ position: "absolute", inset: 0, transform: `scale(${cam.s})`, transformOrigin: "75% 50%" }}>
          <Ledger rows={all} x={wide ? 1000 : M} y={wide ? Math.max(96, (H - all.length * lh) / 2) : 140} w={wide ? 820 : W - 2 * M} size={size} lh={lh} colour={finale ? WHITE : post.soft} max={40} />
        </div>
        {finale ? (
          <Words key={k} text={lines[k]} ts={ts} at={k * step} size={wide ? 96 : 80} width={wide ? 860 : W - 2 * M} tracking="-0.045em" lh={0.98} color={WHITE} style={{ position: "absolute", left: M, bottom: wide ? 110 : 120 }} />
        ) : (
          <Line p={p} style={{ position: "absolute", left: M, bottom: wide ? 110 : 120 }}>
            <div className="geist" style={{ fontSize: wide ? 170 : 140, fontWeight: 500, letterSpacing: "-0.045em", lineHeight: 0.98, color: WHITE }}>{shot.line}</div>
          </Line>
        )}
        {!finale && (
          <div className="mono" style={{ position: "absolute", left: M, bottom: wide ? 300 : 300, fontSize: wide ? 20 : 18, color: "rgb(255 255 255 / 0.55)" }}>May to December</div>
        )}
      </div>
    )
  }

  if (shot.kind === "number") {
    const n = count(shot, ts)
    // the rows it counts, lit as the figure passes them
    const counted: Row[] =
      shot.id === "p4-versions"
        ? Array.from({ length: 17 }, (_, i) => ({ key: `v${i}`, ref: `v${i + 1}`, date: i === 16 ? "Dec 09" : "", title: i === 16 ? "To every prototype" : i === 0 ? "The first demo" : "", on: i < n }))
        : PRS.filter((r) => (shot.prs ?? []).includes(r.n)).map((r, i) => ({ key: String(r.n), ref: `#${r.n}`, date: day2(r.date), title: r.titlePublic && audience === "public" ? r.titlePublic : r.title, on: i < n }))
    const dense = counted.length > 20
    const size = dense ? (wide ? 15 : 12) : wide ? 24 : 18
    const lh = dense ? (wide ? 24 : 18) : wide ? 50 : 38
    return (
      <div className="frame" style={{ background: BG, width: W, height: H }}>
        {marker}
        <div className="mono tab" style={{ position: "absolute", left: M - 24, top: wide ? 120 : 120, fontSize: wide ? 440 : 340, lineHeight: 1, letterSpacing: "-0.06em", color: WHITE }}>{n}</div>
        {lineEl(wide ? 620 : 500, wide ? 56 : 50, wide ? 760 : W - 2 * M)}
        <div style={{ position: "absolute", inset: 0, transform: `translateX(${cam.x}px)` }}>
          <Ledger
            rows={counted.map((r) => ({ ...r, on: r.on }))}
            x={wide ? 1000 : M}
            y={wide ? Math.max(96, (H - counted.length * lh) / 2) : 700}
            w={wide ? 820 : W - 2 * M}
            size={size}
            lh={lh}
            colour={post.soft}
            max={40}
          />
        </div>
      </div>
    )
  }

  // the screen at the right (16:9) or in the middle (4:5); the ledger it's cut from at the left (or on top)
  const multi = shot.kind === "trio" || shot.kind === "pair"
  const area = wide ? { x: 900, y: 96, w: 908, h: 888 } : { x: M, y: 380, w: W - 2 * M, h: 700 }
  let subject
  if (multi) {
    // a split screen across the frame
    const n = shot.kind === "trio" ? 3 : 2
    const g = 16
    const sx = M
    const sw = W - 2 * M
    const sh = wide ? 680 : 760
    const pw = (sw - g * (n - 1)) / n
    const stills = stillsAt(shot, fp.moment)
    subject = (
      <div style={{ position: "absolute", left: sx, top: wide ? 130 : 130, transform: `translateX(${cam.x}px)` }}>
        {stills.slice(0, n).map((st, i) => (
          <div key={i} style={{ position: "absolute", left: i * (pw + g), top: 0 }}>
            <Picture still={{ ...st, crop: st.crop ?? [0, 0.04, 1, 0.6] }} w={pw} h={sh} radius={18} audience={audience} />
            {CAPTIONS[shot.id] && (
              <div className="mono" style={{ marginTop: 18, fontSize: wide ? 19 : 16, color: "rgb(255 255 255 / 0.62)" }}>{CAPTIONS[shot.id][i]}</div>
            )}
          </div>
        ))}
      </div>
    )
    return (
      <div className="frame" style={{ background: BG, width: W, height: H }}>
        {marker}
        {subject}
        {lineEl(wide ? 900 : 1030, wide ? 54 : 50, wide ? 1500 : W - 2 * M)}
      </div>
    )
  }
  if (shot.kind === "doc") {
    const today = { src: "statement-today", crop: [0, 0, 1, 0.5] as [number, number, number, number] }
    const is07 = shot.id === "p2-07"
    const pw = wide ? 820 : (W - 2 * M - 16) / 2
    const ph = wide ? 640 : 520
    // the wipe: a reading line sweeping down the page, 07 above it
    const wipe = is07 ? easeOut(ts / (shot.dur * 0.6)) : 0
    const st07 = stillsAt(shot, fp.moment)[0]
    return (
      <div className="frame" style={{ background: BG, width: W, height: H }}>
        {marker}
        <div style={{ position: "absolute", left: M, top: wide ? 130 : 160 }}>
          <Picture still={today} w={pw} h={ph} radius={14} audience={audience} />
          <div className="mono" style={{ marginTop: 18, fontSize: wide ? 22 : 18, color: "rgb(255 255 255 / 0.62)" }}>2004</div>
        </div>
        <div style={{ position: "absolute", left: M + pw + 16, top: wide ? 130 : 160, width: pw }}>
          {is07 ? (
            <div style={{ position: "relative", width: pw, height: ph }}>
              <Picture still={today} w={pw} h={ph} radius={14} audience={audience} style={{ position: "absolute", inset: 0 }} />
              <div style={{ position: "absolute", left: 0, top: 0, width: pw, height: ph * wipe, overflow: "hidden", borderRadius: "14px 14px 0 0" }}>
                <Picture still={st07} w={pw} h={ph} radius={14} audience={audience} />
              </div>
              <div style={{ position: "absolute", left: 0, top: ph * wipe - 1, width: pw, height: 2, background: post.soft, opacity: wipe < 1 ? 1 : 0 }} />
            </div>
          ) : (
            <div className="mono tab" style={{ fontSize: wide ? 300 : 200, lineHeight: 1, letterSpacing: "-0.06em", color: WHITE, marginTop: wide ? 120 : 60 }}>2004</div>
          )}
          {is07 && <div className="mono" style={{ marginTop: 18, fontSize: wide ? 22 : 18, color: WHITE }}>Exploration 07 · 38/38 passages</div>}
        </div>
        {lineEl(wide ? 900 : 1080, wide ? 54 : 50, wide ? 1500 : W - 2 * M)}
      </div>
    )
  }
  if (shot.kind === "relay") {
    // four materials, the moment's one lit; at the out, one fills the right
    const cells = [
      { src: "relay-holo", crop: [0.405, 0.2, 0.19, 0.2] as [number, number, number, number] },
      { src: "relay-ascii", crop: [0.405, 0.2, 0.19, 0.2] as [number, number, number, number] },
      { src: "relay-parts", crop: [0.405, 0.2, 0.19, 0.2] as [number, number, number, number] },
      { src: "relay-dec8", crop: [0.34, 0.34, 0.32, 0.31] as [number, number, number, number] },
    ]
    const on = fp.moment === "in" ? 0 : fp.moment === "hold" ? 1 : 2
    const g = 16
    const cw = (area.w - g) / 2
    const ch = cw / 1.58
    const gy = area.y + (area.h - (ch * 2 + g)) / 2
    return (
      <div className="frame" style={{ background: BG, width: W, height: H }}>
        {marker}
        <Ledger rows={rows} x={M} y={wide ? 150 : 110} w={wide ? 720 : W - 2 * M} size={wide ? 19 : 17} lh={wide ? 40 : 34} colour={post.soft} max={wide ? 14 : 6} />
        {fp.moment === "out" ? (
          <Subject fp={fp} x={area.x} y={area.y + (area.h - area.w / 1.58) / 2} w={area.w} h={area.w / 1.58} r={20} />
        ) : (
          cells.map((c, i) => (
            <Picture
              key={c.src}
              still={c}
              w={cw}
              h={ch}
              radius={16}
              audience={audience}
              style={{ position: "absolute", left: area.x + (i % 2) * (cw + g), top: gy + Math.floor(i / 2) * (ch + g), boxShadow: i === on ? `0 0 0 2px ${WHITE}` : undefined }}
            />
          ))
        )}
        {lineEl(wide ? 820 : 1130)}
      </div>
    )
  }

  // one screen
  const fitH = Math.min(area.h, area.w / (shot.box ?? 1))
  const fitW = widthAt(shot, fitH, 0)
  const sx = wide ? area.x + area.w - fitW : area.x + (area.w - fitW) / 2
  const sy = area.y + (area.h - fitH) / 2
  return (
    <div className="frame" style={{ background: BG, width: W, height: H }}>
      {marker}
      <Ledger rows={rows} x={M} y={wide ? 150 : 110} w={wide ? 720 : W - 2 * M} size={wide ? 19 : 17} lh={wide ? 40 : 34} colour={post.soft} max={wide ? 15 : 6} />
      <Subject fp={fp} x={sx} y={sy} w={fitW} h={fitH} r={20} itemStyle={{ boxShadow: "0 0 0 1px rgb(255 255 255 / 0.1)" }} />
      {lineEl(wide ? 830 : 1130)}
    </div>
  )
}

