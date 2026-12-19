// The film's timeline, under its stage: the scenes as clips as long as they last (script.js's SCENES and
// LOOP, read as they are), each with its frames along it; the white playhead with its scene and time
// over it; and under the pointer a faint line with the time a click lands on. Press anywhere on it and
// drag to scrub: the playhead stays under the pointer, and the frame follows it.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { FPS, LOOP, SCENES, sceneAt } from './script.js'

const LANE = 18 // the times, over the clips
const NAME = 22 // a clip's name
const STRIP = 40 // its frames
const TILE = Math.round((STRIP * 16) / 9)
const GAP = 2 // between clips
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const cls = (...xs) => xs.filter(Boolean).join(' ')
const lastFrame = () => Math.max(0, Math.ceil(LOOP * FPS - 1e-6) - 1)
const say = (time) => `${sceneAt(time).name} · ${time.toFixed(2)} s`

/** each scene as a clip on a timeline this wide (px), and the frames along it (one a tile) */
function clipsOf(width) {
  return SCENES.map((s, i) => {
    const x0 = clamp(s.from / LOOP, 0, 1) * width
    const x1 = clamp(s.to / LOOP, 0, 1) * width
    const left = x0 + GAP / 2
    const w = Math.max(0, x1 - x0 - GAP)
    // (its own frames only, so a tile never shows the scene next to it)
    const f0 = Math.min(lastFrame(), Math.ceil(s.from * FPS - 1e-6))
    const f1 = Math.max(f0, Math.min(lastFrame(), Math.ceil(s.to * FPS - 1e-6) - 1))
    const n = w > 0 ? Math.ceil(w / TILE) : 0
    const tiles = Array.from({ length: n }, (_, k) => ({ x: k * TILE, f: clamp(Math.round(((left + (k + 0.5) * TILE) / width) * LOOP * FPS), f0, f1) }))
    return { s, key: s.key ?? i, left, w, tiles }
  })
}

/**
 * t: the time shown (s). width: the timeline's (px, the stage's). playing: whether the film is.
 * onScrub(phase, time): 'start' as it's pressed, 'move' as it's dragged, 'end' as it's let go (times on
 * the film's frames). shoot(times, w, h): the film's frames at those times, w × h px each (data URLs),
 * or null till the film's made. look: what the frames look like (when it changes, they're shot again).
 */
export function Timeline({ t, width, playing, onScrub, shoot, look }) {
  const box = useRef(null)
  const head = useRef(null)
  const ghost = useRef(null)
  const held = useRef(null) // the pointer that's scrubbing
  const last = useRef(0) // and where it was last (px)
  const [hold, setHold] = useState(null) // where it is while held (px)
  const [over, setOver] = useState(null) // where it is while it's only over it
  const clips = useMemo(() => clipsOf(width), [width])
  const timeAt = (x) => clamp(Math.round((x / width) * LOOP * FPS), 0, lastFrame()) / FPS
  const xOf = (e) => clamp(e.clientX - box.current.getBoundingClientRect().left, 0, width)
  const scene = sceneAt(t)
  const x = hold ?? (t / LOOP) * width

  const down = (e) => {
    if (e.button !== 0 || held.current != null) return
    // (the press focuses it as a pointer does, so its keyboard ring stays off)
    box.current.setPointerCapture(e.pointerId)
    held.current = e.pointerId
    const at = xOf(e)
    last.current = at
    setHold(at)
    setOver(null)
    onScrub('start', timeAt(at))
  }
  const move = (e) => {
    const at = xOf(e)
    if (held.current === e.pointerId) {
      last.current = at
      setHold(at)
      onScrub('move', timeAt(at))
    } else if (held.current == null && e.pointerType !== 'touch') setOver(at)
  }
  // let go where it was last (a cancelled pointer, or one the page lost, may not say where it is)
  const end = (e, inside) => {
    if (held.current !== e.pointerId) return
    held.current = null
    const at = last.current
    setHold(null)
    setOver(inside && e.pointerType !== 'touch' ? at : null)
    onScrub('end', timeAt(at))
  }
  const up = (e) => {
    const r = box.current.getBoundingClientRect()
    last.current = xOf(e)
    end(e, e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom)
  }

  // the times over the lines, kept on the timeline; the playhead's gives way to the pointer's
  useLayoutEffect(() => {
    const place = (el, at) => {
      if (!el) return null
      const w = el.offsetWidth
      const l = clamp(at - w / 2, 0, Math.max(0, width - w))
      el.style.transform = `translateX(${l}px)`
      return [l, l + w]
    }
    const a = place(head.current, x)
    const b = hold == null && over != null ? place(ghost.current, over) : null
    if (head.current) head.current.classList.toggle('hid', !!(a && b && a[0] < b[1] + 10 && b[0] < a[1] + 10))
  })

  // the frames along the clips (each tile keeps its old frame till its new one's made; never mid-scrub)
  const [shots, setShots] = useState(() => new Map()) // frame → [its picture, the look it's in]
  const frames = useMemo(() => [...new Set(clips.flatMap((c) => c.tiles.map((x) => x.f)))], [clips])
  const want = useCallback(() => frames.filter((f) => (shots.get(f) || [])[1] !== look), [frames, shots, look])
  const pass = (fs) => {
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const urls = shoot(
      fs.map((f) => f / FPS),
      Math.round(TILE * dpr),
      Math.round(STRIP * dpr),
    )
    if (urls)
      setShots((m) => {
        const map = new Map(m)
        fs.forEach((f, i) => urls[i] && map.set(f, [urls[i], look]))
        return map
      })
  }
  // the first, all of them as the film's made: before it's first shown, and before it plays, so it never
  // stops for them
  useLayoutEffect(() => {
    if (shoot && !shots.size) pass(want())
  }, [shoot]) // eslint-disable-line react-hooks/exhaustive-deps
  // then the tiles a new width needs, and all of them again for a new look: still, in one go; playing,
  // a few at a time
  useEffect(() => {
    if (!shoot || !want().length) return undefined
    let id = 0
    const go = () => {
      if (held.current != null) id = setTimeout(go, 250)
      else pass(want().slice(0, playing ? 3 : Infinity))
    }
    // (after a look's picked, once its switch has moved)
    const begun = frames.some((f) => (shots.get(f) || [])[1] === look)
    id = setTimeout(go, begun ? 30 : 300)
    return () => clearTimeout(id)
  }, [shoot, want, playing]) // eslint-disable-line react-hooks/exhaustive-deps

  const ghostAt = hold == null ? over : null
  return (
    <div
      ref={box}
      className={cls('film-time', hold != null && 'held')}
      style={{ width, '--lane': `${LANE}px`, '--name': `${NAME}px`, '--strip': `${STRIP}px` }}
      role="slider"
      tabIndex={0}
      aria-label="Time"
      aria-valuemin={0}
      aria-valuemax={Number((lastFrame() / FPS).toFixed(2))}
      aria-valuenow={Number(t.toFixed(2))}
      aria-valuetext={say(t)}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={(e) => end(e, false)}
      onLostPointerCapture={(e) => end(e, false)}
      onPointerLeave={() => held.current == null && setOver(null)}
    >
      {clips.map((c) => (
        <div key={c.key} className={cls('film-clip', c.s.key === scene.key && 'on')} style={{ left: c.left, width: c.w }}>
          <span className="film-clip-name">{c.s.name}</span>
          <div className="film-strip" aria-hidden="true">
            {c.tiles.map((tile) => {
              const shot = shots.get(tile.f)
              return shot ? <img key={tile.x} src={shot[0]} alt="" draggable={false} style={{ left: tile.x, width: TILE }} /> : null
            })}
          </div>
        </div>
      ))}
      {ghostAt != null ? (
        <>
          <i className="film-line ghost" style={{ transform: `translateX(${ghostAt}px)` }} />
          <span className="film-stamp ghost" ref={ghost}>
            {say(timeAt(ghostAt))}
          </span>
        </>
      ) : null}
      <i className="film-line" style={{ transform: `translateX(${x}px)` }} />
      <span className="film-stamp" ref={head}>
        {say(t)}
      </span>
    </div>
  )
}

// --- a frame of the stage, small, as the page shows it ---

const SKIP = '.film-guides, .film-wait' // (the page's, not the film's)
const alphaOf = (el, stage) => {
  let a = 1
  for (let e = el; e && e !== stage; e = e.parentElement) a *= Number(getComputedStyle(e).opacity)
  return a
}
const shadowsOf = (s) =>
  s
    .split(/,(?![^(]*\))/)
    .filter((p) => !/inset/.test(p))
    .map((p) => {
      const colour = (p.match(/(?:rgba?|hsla?|color)\([^)]*\)|#[0-9a-f]+/i) || ['rgba(0, 0, 0, 0)'])[0]
      const [ox = 0, oy = 0, blur = 0, spread = 0] = p.replace(colour, '').trim().split(/\s+/).map(parseFloat)
      return { colour, ox, oy, blur, spread }
    })
// a canvas drawn small: halved a step at a time till it's near its size (in one big step the fine
// lines fall between its samples and break up), each step averaging four pixels into one
const scratch = new Map()
function drawDown(ctx, src, x, y, w, h) {
  let s = src
  let sw = src.width
  let sh = src.height
  while (sw / 2 >= w * 1.5 && sh / 2 >= h * 1.5) {
    const nw = Math.ceil(sw / 2)
    const nh = Math.ceil(sh / 2)
    let c = scratch.get(`${nw}x${nh}`)
    if (!c) {
      c = document.createElement('canvas')
      c.width = nw
      c.height = nh
      scratch.set(`${nw}x${nh}`, c)
    }
    const cx = c.getContext('2d')
    cx.globalCompositeOperation = 'copy'
    cx.imageSmoothingEnabled = true
    cx.imageSmoothingQuality = 'low'
    cx.drawImage(s, 0, 0, sw, sh, 0, 0, nw, nh)
    s = c
    sw = nw
    sh = nh
  }
  ctx.drawImage(s, 0, 0, sw, sh, x, y, w, h)
}

/**
 * The stage as it is now, w × h px: its canvases, its words and its shadows, each where the page has
 * it, as opaque and as visible as the page has it, in the order the page paints them. Call it right
 * after the film draws: its WebGL canvases keep no picture once the page is painted. → a data URL
 */
export function snapStage(stage, w, h, into = document.createElement('canvas')) {
  into.width = w
  into.height = h
  const ctx = into.getContext('2d')
  const S = stage.getBoundingClientRect()
  const k = w / S.width // its px a screen px
  const kk = w / stage.offsetWidth // its px a stage px
  const at = (r) => [(r.left - S.left) * k, (r.top - S.top) * k, r.width * k, r.height * k]
  ctx.globalAlpha = 1
  ctx.fillStyle = getComputedStyle(stage).backgroundColor
  ctx.fillRect(0, 0, w, h)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  const range = document.createRange()
  const words = (node) => {
    const p = node.parentElement
    if (!p || !/\S/.test(node.data)) return
    const cs = getComputedStyle(p)
    const a = cs.visibility === 'visible' ? alphaOf(p, stage) : 0
    if (a < 0.004) return
    ctx.globalAlpha = a
    ctx.fillStyle = cs.color
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize) * kk}px ${cs.fontFamily}`
    ctx.letterSpacing = `${(parseFloat(cs.letterSpacing) || 0) * kk}px`
    ctx.textBaseline = 'alphabetic'
    const m = ctx.measureText('Hg')
    const up = m.fontBoundingBoxAscent / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent || 1)
    for (const word of node.data.matchAll(/\S+/g)) {
      range.setStart(node, word.index)
      range.setEnd(node, word.index + word[0].length)
      const r = range.getClientRects()[0]
      if (!r) continue
      const [x, y, , hh] = at(r)
      ctx.fillText(word[0], x, y + hh * up)
    }
  }
  const element = (el) => {
    const cs = getComputedStyle(el)
    if (cs.visibility !== 'visible' || !el.getClientRects().length) return
    const r = el.getBoundingClientRect()
    if (r.width <= 0 || r.height <= 0) return
    const a = alphaOf(el, stage)
    if (a < 0.004) return
    const [x, y, bw, bh] = at(r)
    if (cs.boxShadow && cs.boxShadow !== 'none') {
      // its outer shadows, only outside its box (as the page draws them), scaled as it's scaled
      const f = kk * (r.width / (el.offsetWidth || r.width))
      for (const s of shadowsOf(cs.boxShadow)) {
        ctx.save()
        ctx.beginPath()
        ctx.rect(0, 0, w, h)
        ctx.rect(x, y, bw, bh)
        ctx.clip('evenodd')
        ctx.globalAlpha = a
        ctx.shadowColor = s.colour
        ctx.shadowBlur = s.blur * f
        ctx.shadowOffsetX = s.ox * f + 4 * w // (the box itself is drawn off the canvas: only its shadow lands)
        ctx.shadowOffsetY = s.oy * f
        ctx.fillStyle = '#000'
        ctx.fillRect(x - s.spread * f - 4 * w, y - s.spread * f, bw + 2 * s.spread * f, bh + 2 * s.spread * f)
        ctx.restore()
      }
    }
    if (el instanceof HTMLCanvasElement && el.width && el.height) {
      ctx.globalAlpha = a
      drawDown(ctx, el, x, y, bw, bh)
    }
  }
  // the stage's layers in the order it paints them (by z-index, then as they come), each one's tree in order
  const layers = [...stage.children]
    .filter((el) => !el.matches(SKIP))
    .map((el, i) => [Number.parseInt(getComputedStyle(el).zIndex, 10) || 0, i, el])
    .sort((p, q) => p[0] - q[0] || p[1] - q[1])
  for (const [, , layer] of layers) {
    const walk = document.createTreeWalker(layer, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
    for (let n = layer; n; n = walk.nextNode()) {
      if (n.nodeType === Node.TEXT_NODE) words(n)
      else element(n)
    }
  }
  ctx.globalAlpha = 1
  return into.toDataURL('image/png')
}
