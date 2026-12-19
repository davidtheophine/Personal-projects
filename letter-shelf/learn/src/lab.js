// Small helpers the figures share: start when near the screen, the kit's controls, code panels
// whose lines light up, and the springs and tweens the app's own motion uses (rebuilt here
// for a plain page, since Reanimated only runs in React Native).
/* global Kit */

/** Run fn once, when el comes within about a screen of the viewport. */
export function whenNear(el, fn, margin = '120% 0px') {
  if (!('IntersectionObserver' in window)) return void fn()
  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) {
      io.disconnect()
      fn()
    }
  }, { rootMargin: margin })
  io.observe(el)
}

/** Whether el is on screen (for pausing work). */
export function onScreen(el, cb) {
  const io = new IntersectionObserver((es) => cb(es[es.length - 1].isIntersecting), { rootMargin: '20% 0px' })
  io.observe(el)
  return io
}

/** A .seg of <button value>: calls fn(value) on a click, and marks the current one. */
export function seg(el, fn) {
  const buttons = [...el.querySelectorAll('button')]
  const set = (v, quiet) => {
    for (const b of buttons) b.classList.toggle('on', b.value === String(v))
    if (!quiet) fn(v)
  }
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button')
    if (b && !b.disabled) set(b.value)
  })
  return { set, get: () => (buttons.find((b) => b.classList.contains('on')) || buttons[0]).value }
}

/** A .tog chip: fn(on, event) on a click (Option/Alt-click: fn(on, event) with event.altKey). */
export function tog(el, fn) {
  el.addEventListener('click', (e) => {
    el.classList.toggle('on')
    fn(el.classList.contains('on'), e)
  })
  return { set: (on) => el.classList.toggle('on', !!on), get: () => el.classList.contains('on') }
}

/** A .ctl slider: fn(value) as it moves; its readout formatted by fmt. */
// A slider row, as DialKit draws one: the whole row is the track, filled up to a short handle,
// its label inside on the left and its value on the right. The native range input stays on top,
// invisible, so pointer, keyboard and screen readers work as they always do. A range that runs
// through zero (min < 0 < max) fills from the middle.
export function slider(el, fn, fmt = (v) => v.toFixed(2)) {
  const input = el.querySelector('input')
  const out = el.querySelector('b')
  const min = Number(input.min || 0)
  const max = Number(input.max || 1)
  if (!el.querySelector('.ctl-fill')) {
    const fill = document.createElement('i')
    fill.className = 'ctl-fill'
    const handle = document.createElement('i')
    handle.className = 'ctl-handle'
    const marks = document.createElement('i')
    marks.className = 'ctl-marks'
    for (let k = 1; k < 10; k++) marks.appendChild(document.createElement('i')).style.left = `${k * 10}%`
    el.prepend(fill, marks, handle)
    if (min < 0 && max > 0) el.dataset.origin = String((0 - min) / (max - min))
  }
  const show = () => {
    const v = Number(input.value)
    if (out) out.textContent = fmt(v)
    el.style.setProperty('--t', String((v - min) / Math.max(1e-9, max - min)))
    return v
  }
  input.addEventListener('input', () => fn(show()))
  show()
  return { input, get: () => Number(input.value), set: (v) => ((input.value = v), show()) }
}

/**
 * A code panel showing a real excerpt (virtual:excerpts). `tags` is [[tag, RegExp], …]: a line
 * matching gets that tag (the source shown is untouched; tags are only marks on lines), so a
 * control can light up the lines it drives with light(tags).
 */
export function codePanel(pre, ex, tags = []) {
  if (!pre) return { light() {}, flash() {} }
  const lines = ex.code.split('\n').map((l) => {
    const t = tags.filter(([, re]) => re.test(l)).map(([k]) => ` @${k}`)
    // a line that already ends in a comment keeps it; the tags are stripped again for display
    return t.length ? `${l}${/\/\/.*$/.test(l) ? '' : ' //'}${t.join('')}` : l
  })
  Kit.renderCode(pre, lines.join('\n'))
  const file = pre.closest('.code')?.querySelector('.file span')
  if (file && !file.textContent) file.textContent = `${ex.file}:${ex.line}`
  let timer = 0
  return {
    light(on) {
      clearTimeout(timer)
      Kit.highlight(pre, on)
    },
    flash(on, ms = 1400) {
      Kit.highlight(pre, on)
      clearTimeout(timer)
      timer = setTimeout(() => Kit.highlight(pre, []), ms)
    },
  }
}

/** Light a control's lines while it's hovered, focused or moved. */
export function linkLines(el, panel, tags) {
  if (!el) return
  const on = () => panel.light(tags)
  const off = () => panel.light([])
  el.addEventListener('pointerenter', on)
  el.addEventListener('pointerleave', off)
  el.addEventListener('focusin', on)
  el.addEventListener('focusout', off)
  el.addEventListener('input', on)
}

// --- motion ------------------------------------------------------------------------------------
const now = () => performance.now()

/**
 * A value that springs toward its target, as Reanimated's withSpring({ duration, dampingRatio })
 * does: the natural frequency set so it settles in about `duration` ms. step(dt) advances it.
 */
export function springValue(x = 0) {
  const s = { x, v: 0, target: x, w: 0, z: 1, moving: false }
  s.to = (target, { duration = 400, dampingRatio = 1, velocity } = {}) => {
    s.target = target
    s.z = dampingRatio
    s.w = 4.6 / (Math.max(0.3, dampingRatio) * (duration / 1000))
    if (velocity !== undefined) s.v = velocity
    s.moving = true
  }
  s.jump = (x) => {
    s.x = s.target = x
    s.v = 0
    s.moving = false
  }
  s.step = (dt) => {
    if (!s.moving) return false
    const n = Math.max(1, Math.ceil(dt / 0.004))
    const h = dt / n
    for (let i = 0; i < n; i++) {
      const a = s.w * s.w * (s.target - s.x) - 2 * s.z * s.w * s.v
      s.v += a * h
      s.x += s.v * h
    }
    if (Math.abs(s.target - s.x) < 1e-4 && Math.abs(s.v) < 1e-3) {
      s.x = s.target
      s.v = 0
      s.moving = false
    }
    return true
  }
  return s
}

/** A timed tween (withTiming): from → to over ms with an easing; value(t) while running. */
export function tween(from, to, ms, ease = (t) => t) {
  const t0 = now()
  return {
    get done() {
      return now() - t0 >= ms
    },
    value() {
      const t = Math.min(1, (now() - t0) / Math.max(1, ms))
      return from + (to - from) * ease(t)
    },
  }
}

/** A cubic-bezier easing, as CSS and Reanimated's Easing.bezier. */
export function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const X = (t) => ((ax * t + bx) * t + cx) * t
  const Y = (t) => ((ay * t + by) * t + cy) * t
  const dX = (t) => (3 * ax * t + 2 * bx) * t + cx
  return (x) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let t = x
    for (let i = 0; i < 6; i++) {
      const d = dX(t)
      if (Math.abs(d) < 1e-6) break
      t -= (X(t) - x) / d
    }
    return Y(Math.min(1, Math.max(0, t)))
  }
}

/** A frame loop that runs only while tick() returns true; wake() starts it again. */
export function loop(tick) {
  let raf = 0
  let last = 0
  const frame = (t) => {
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60
    last = t
    if (tick(dt)) raf = requestAnimationFrame(frame)
    else {
      raf = 0
      last = 0
    }
  }
  return {
    wake() {
      if (!raf) raf = requestAnimationFrame(frame)
    },
  }
}

/** The page's own colour tokens (the plate behind a canvas), as rgba 0…1. */
export function cssColour(name, el = document.body) {
  const v = getComputedStyle(el).getPropertyValue(name).trim() || '#e4e4e4'
  const c = document.createElement('canvas').getContext('2d')
  c.fillStyle = v
  const hex = c.fillStyle
  if (hex.startsWith('#')) return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).concat([1])
  const m = hex.match(/[\d.]+/g).map(Number)
  return [m[0] / 255, m[1] / 255, m[2] / 255, m[3] ?? 1]
}

/** Swap a figure's poster still for its live canvas once the first frame is drawn. */
export function live(view) {
  view.classList.add('is-live')
}
