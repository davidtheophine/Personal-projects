// The real app's open and close, frame by frame (a recording of its demo=flip loop), against the
// app's own phase timings (src/lib/sheetMotion.js). Each group of phases is placed where the
// recording shows its first move begin (read off learn/scripts/motion.py's profile of the clip);
// within a group, every start and length is the app's.
import { TURN_MS, sheetCloseTimes, sheetOutTimes } from '@app/src/lib/sheetMotion.js'
import { slider } from '../lab.js'

const NS = 'http://www.w3.org/2000/svg'
// seconds into the recording where each move begins
const AT = { turn: 0.67, lift: 1.7, out: 2.12, close: 5.23 }
const LIFT_MS = 420 // the demo's finger: the flap lifted half way over 420 ms (MailShelf.jsx demo=flip)
const LIFTED = 0.5 // … to half way, which sets how quickly it opens the rest of the way

function phases() {
  const out = sheetOutTimes(LIFTED)
  const close = sheetCloseTimes()
  const s = (ms) => ms / 1000
  const rows = [
    { group: 'Open' },
    { name: 'Turns over', at: AT.turn, len: s(TURN_MS) },
    { name: 'Flap lifted by a finger', at: AT.lift, len: s(LIFT_MS), finger: true },
    { name: 'Flap opens the rest', at: AT.out + s(out.flap.at), len: s(out.flap.ms) },
    { name: 'Envelope drops', at: AT.out + s(out.drop.at), len: s(out.drop.ms) },
    { name: 'Letter lifts', at: AT.out + s(out.lift.at), len: s(out.lift.ms) },
    { name: 'Unfolds', at: AT.out + s(out.unfold.at), len: s(out.unfold.ms) },
    { name: 'Read', at: AT.out + s(out.total), len: AT.close - (AT.out + s(out.total)), finger: true },
    { group: 'Close' },
    { name: 'Folds', at: AT.close + s(close.fold.at), len: s(close.fold.ms) },
    { name: 'Envelope rises', at: AT.close + s(close.rise.at), len: s(close.rise.ms) },
    { name: 'Takes the letter', at: AT.close + s(close.take.at), len: s(close.take.ms) },
    { name: 'Flap shuts', at: AT.close + s(close.flap.at), len: s(close.flap.ms) },
    { name: 'Turns back', at: AT.close + s(close.turn.at), len: s(close.turn.ms) },
  ]
  return { rows, openMs: TURN_MS, outMs: out.total, closeMs: close.total }
}

export function mountTimeline(fig) {
  const video = fig.querySelector('video')
  const svg = fig.querySelector('svg.tl')
  const readout = fig.querySelector('[data-readout]')
  const play = fig.querySelector('[data-play]')
  const { rows, outMs, closeMs } = phases()
  const T = 6.9
  const X0 = 170
  const X1 = 550
  const x = (t) => X0 + ((X1 - X0) * t) / T
  const el = (tag, a, p = svg) => {
    const e = document.createElementNS(NS, tag)
    for (const [k, v] of Object.entries(a)) e.setAttribute(k, v)
    p.appendChild(e)
    return e
  }
  let y = 18
  for (const r of rows) {
    if (r.group) {
      el('text', { x: 0, y: y + 10, class: 'tl-grp' }).textContent = r.group
      y += 22
      continue
    }
    el('text', { x: 0, y: y + 11, class: 'tl-name' }).textContent = r.name
    el('rect', { x: x(r.at).toFixed(1), y, width: Math.max(2, x(r.at + r.len) - x(r.at)).toFixed(1), height: 14, rx: 3, class: `tl-bar${r.finger ? ' finger' : ''}` })
    y += 20
  }
  el('line', { x1: X0, y1: y + 6, x2: X1, y2: y + 6, class: 'tl-axis' })
  for (let t = 0; t <= 6; t++) el('text', { x: x(t), y: y + 22, class: 'tl-tick', 'text-anchor': 'middle' }).textContent = `${t} s`
  const head = el('line', { x1: x(0), y1: 8, x2: x(0), y2: y + 6, class: 'tl-head' })
  svg.setAttribute('viewBox', `0 0 560 ${y + 30}`)

  const where = (t) => {
    const on = rows.filter((r) => !r.group && t >= r.at && t <= r.at + r.len).map((r) => r.name.toLowerCase())
    return on.length ? on.join(', ') : t < AT.turn ? 'on its shelf' : 'still'
  }
  const show = (t) => {
    head.setAttribute('x1', x(t))
    head.setAttribute('x2', x(t))
    readout.textContent = `${t.toFixed(2)} s · ${where(t)}`
  }
  const time = slider(fig.querySelector('[data-k=t]'), (t) => {
    video.pause()
    play.textContent = 'Play'
    video.currentTime = t
    show(t)
  }, () => '')
  let raf = 0
  const follow = () => {
    const t = video.currentTime
    time.set(t)
    show(t)
    if (!video.paused) raf = requestAnimationFrame(follow)
  }
  play.addEventListener('click', () => {
    if (video.paused) {
      video.loop = true
      video.play()
      play.textContent = 'Pause'
      raf = requestAnimationFrame(follow)
    } else {
      video.pause()
      play.textContent = 'Play'
      cancelAnimationFrame(raf)
    }
  })
  show(0)
  fig.dataset.phases = JSON.stringify({ outMs, closeMs })
}
