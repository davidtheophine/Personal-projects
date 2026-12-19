// Owns the GL resources and runs the passes each frame. Plain JS over a WebGL2 context: the
// browser's on web, expo-gl's on the phone. No React in here.
//
// Frame: (sim) -> stamps -> (collapse) -> (bake) -> (derive) -> render -> present
// Bracketed passes only run when something changed.

import { Program, uniformNames, makeTarget, deleteTarget, formats, pass } from './gl.js'
import { FULLSCREEN_VS } from './shaders/common.glsl.js'
import {
  STAMP_VS, STAMP_FS, INIT_FS, COLLAPSE_FS, BAKE_FS, SIM_FS,
  DERIVE_A_FS, DERIVE_B_FS, PRESENT_FS, SOLID_FS, ENCODE_FS, DEBUG_STATE_FS, EDGE_FS,
} from './shaders/passes.glsl.js'
import { RENDER_FS } from './shaders/render.glsl.js'
import { StrokeBuilder, MODE_SEGMENT, MODE_MOUND, PILE, strokeFromPoints } from './strokes.js'
import { Sea, SEA_COLS } from './wave.js'
import { Stick, STICK, waterOver } from './stick.js'
import { SEA } from '../config.js'

const SIM_SCALE = 1 // state texels per pt
const MAX_SIM = 1600
const FLOATS_PER_VERTEX = 10

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const WIND = [0.958, 0.287] // the direction cloud shadows drift (normalised)

// The brush for drawing with the stick: its tip is thin and hard, so the line is narrow, crisp
// and barely changes width with pressure; it pushes the sand aside a little more than a finger.
export const stickBrush = (p) => ({
  ...p,
  brushSize: p.stickWidth,
  depth: Math.min(p.depth, 16) * 0.72,
  pressSize: p.pressSize * 0.22,
  berm: Math.min(1, p.berm * 1.25),
  pressDeepen: p.pressDeepen * 0.7,
})
const mix = (a, b, t) => a + (b - a) * t
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
const toLinear = (c) => c.map((v) => Math.pow(v, 2.2))

function hsv(h, s, v) {
  const i = Math.floor(h * 6)
  const f = h * 6 - i
  const p = v * (1 - s)
  const q = v * (1 - f * s)
  const t = v * (1 - (1 - f) * s)
  switch (((i % 6) + 6) % 6) {
    case 0: return [v, t, p]
    case 1: return [q, v, p]
    case 2: return [p, v, t]
    case 3: return [p, q, v]
    case 4: return [t, p, v]
    default: return [v, p, q]
  }
}

export class SandEngine {
  constructor(gl, { pixelRatio = 1, native = false, params, onStats, log = console.log } = {}) {
    this.gl = gl
    this.native = native
    this.params = params
    this.pixelRatio = pixelRatio
    this.onStats = onStats
    this.log = log
    this.errors = []
    this.strokes = new StrokeBuilder()
    this.wave = new Sea({ seaY: 100, height: 800, width: 400 })
    this.stick = new Stick({ width: params.values.stickWidth })
    this.stickStroke = false // the current stroke is drawn with the stick
    this.stickEvents = [] // 'lifted' / 'landed', drained by the view for haptics
    this.extraPrims = [] // stamps that aren't a finger stroke: the stick's dent and track
    this.cloudOff = [0, 0]
    // the grain layers (cracks, domes, colours, glints): always all on in the app; the learn
    // page switches them one at a time. Must always be sent: an unset uniform reads as 0.
    this.learn = [1, 1, 1, 1]
    this.tilt = { x: 0, y: 0 }
    this.insetTop = 0
    this.time = 0
    this.last = 0
    this.ageAcc = 0
    this.world = null
    this.dirtyBake = true
    this.dirtyDerive = true
    this.deriveVersion = -1
    this.collapsePending = false
    this.captureRequest = null
    this.statsT = 0
    this.frameCount = 0
    this.frameTimes = []
    this.pendingDemo = null
    this.pendingFreeze = null
    this.slowmo = 1 // dev: slows the sea down (dev link ?slowmo=0.25) to film it frame by frame
    this.disposed = false

    // Web: RGBA16F only becomes renderable once this is enabled. GLES3 on iOS supports
    // half-float targets natively (expo-gl returns null here; the FBO check decides).
    this.extColorFloat = !!gl.getExtension('EXT_color_buffer_float')
    gl.getExtension('EXT_color_buffer_half_float')
    this.fmt = formats(gl)
    this.vao = gl.createVertexArray()
    this.buildPrograms()
    this.probeInfo = this.probe()
  }

  // ---------------------------------------------------------------------------------------------
  buildPrograms() {
    const gl = this.gl
    const P = (name, vs, fs) => new Program(gl, name, vs, fs, uniformNames(vs, fs), this.errors)
    this.prog = {
      stamp: P('stamp', STAMP_VS, STAMP_FS),
      init: P('init', FULLSCREEN_VS, INIT_FS),
      collapse: P('collapse', FULLSCREEN_VS, COLLAPSE_FS),
      bake: P('bake', FULLSCREEN_VS, BAKE_FS),
      sim: P('sim', FULLSCREEN_VS, SIM_FS),
      deriveA: P('deriveA', FULLSCREEN_VS, DERIVE_A_FS),
      deriveB: P('deriveB', FULLSCREEN_VS, DERIVE_B_FS),
      render: P('render', FULLSCREEN_VS, RENDER_FS),
      present: P('present', FULLSCREEN_VS, PRESENT_FS),
      solid: P('solid', FULLSCREEN_VS, SOLID_FS),
      encode: P('encode', FULLSCREEN_VS, ENCODE_FS),
      debugState: P('debugState', FULLSCREEN_VS, DEBUG_STATE_FS),
    }
    this.stampBuf = gl.createBuffer()
    this.stampVao = gl.createVertexArray()
    gl.bindVertexArray(this.stampVao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.stampBuf)
    const prog = this.prog.stamp.prog
    if (prog) {
      const stride = FLOATS_PER_VERTEX * 4
      const attr = (name, size, offset) => {
        const loc = gl.getAttribLocation(prog, name)
        if (loc >= 0) {
          gl.enableVertexAttribArray(loc)
          gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset)
        }
      }
      attr('a_pos', 2, 0)
      attr('a_seg', 4, 8)
      attr('a_prm', 4, 24)
    }
    gl.bindVertexArray(null)
  }

  // A self-test at startup: what the GPU is, whether 16F targets work, and whether MIN/ADD
  // blending into them does what the stamps need. Logged to Metro and shown on screen.
  probe() {
    const gl = this.gl
    const info = { native: this.native, extColorFloat: this.extColorFloat, programs: this.errors.length === 0 }
    const safe = (fn, fallback = '?') => {
      try {
        return fn()
      } catch (e) {
        return fallback
      }
    }
    info.version = safe(() => gl.getParameter(gl.VERSION))
    info.renderer = safe(() => gl.getParameter(gl.RENDERER))
    info.highp = safe(() => gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT).precision)
    info.mediump = safe(() => gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.MEDIUM_FLOAT).precision)
    const t = makeTarget(gl, 4, 4, this.fmt.f16)
    info.f16 = t.ok
    if (t.ok && this.prog.solid.ok && this.prog.encode.ok) {
      gl.bindVertexArray(this.vao)
      pass(gl, t, 4, 4)
      this.prog.solid.use().set({ u_color: [0.5, 0.25, 0, 0.25] })
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      pass(gl, t, 4, 4, { blend: 'stamp' })
      this.prog.solid.set({ u_color: [0.2, 0.9, 0, 0.5] })
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      const out = makeTarget(gl, 4, 4, this.fmt.rgba8)
      pass(gl, out, 4, 4)
      this.prog.encode.use().textures({ u_src: t.tex }).set({ u_texel: [0.25, 0.25], u_scale: [1, 1, 1, 1] })
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      const px = new Uint8Array(64)
      gl.readPixels(0, 0, 4, 4, gl.RGBA, gl.UNSIGNED_BYTE, px)
      // expect r = min(0.5, 0.2), g = min(0.25, 0.9), a = 0.25 + 0.5
      info.blend = [px[0], px[1], px[2], px[3]]
      info.blendOk = Math.abs(px[0] - 51) <= 3 && Math.abs(px[1] - 64) <= 3 && Math.abs(px[3] - 191) <= 3
      deleteTarget(gl, out)
    }
    deleteTarget(gl, t)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    if (!info.f16) this.errors.push('This GPU cannot render to half-float (RGBA16F) textures, which the sand needs.')
    else if (info.blendOk === false) this.errors.push(`MIN/ADD blending check failed: ${JSON.stringify(info.blend)}`)
    this.log('[probe] ' + JSON.stringify(info))
    // the GPU's own words, so a phone-only compile failure is readable from the Metro terminal
    for (const e of this.errors) this.log('[sand] GL error: ' + String(e).slice(0, 1200))
    return info
  }

  // ---------------------------------------------------------------------------------------------
  setLayout({ insetTop = 0 } = {}) {
    this.insetTop = insetTop
    if (this.world) this.configureSea()
  }

  configureSea() {
    const { W, H } = this.world
    this.seaY = this.insetTop + SEA.shoreOffset
    this.wave.configure({ seaY: this.seaY, height: H, width: W })
    if (!this.stick.bounds) {
      this.stick.place(W, H, this.seaY)
      if (this.params.values.stick > 0) this.stampFootprint()
      if (this.pendingPickUp) this.stick.pickUp()
      this.pendingPickUp = false
    } else this.stick.resize(W, H, this.seaY)
  }

  get seaBand() {
    return { top: this.insetTop, bottom: this.insetTop + SEA.bandHeight }
  }

  ensureSize() {
    const gl = this.gl
    const bw = gl.drawingBufferWidth
    const bh = gl.drawingBufferHeight
    if (!bw || !bh) return false
    if (this.world && this.world.bw === bw && this.world.bh === bh) return true
    this.freeTargets()
    const W = bw / this.pixelRatio
    const H = bh / this.pixelRatio
    const sw = Math.min(MAX_SIM, Math.max(8, Math.round(W * SIM_SCALE)))
    const sh = Math.min(MAX_SIM, Math.max(8, Math.round(H * SIM_SCALE)))
    this.world = { W, H, bw, bh, sw, sh }
    const f16 = this.fmt.f16
    this.state = [makeTarget(gl, sw, sh, f16), makeTarget(gl, sw, sh, f16)]
    this.cur = 0
    this.base = makeTarget(gl, sw, sh, f16)
    this.d1 = makeTarget(gl, sw, sh, f16)
    this.d2 = makeTarget(gl, sw, sh, f16)
    for (const t of [...this.state, this.base, this.d1, this.d2]) {
      if (!t.ok) this.errors.push(`framebuffer incomplete (status ${t.status}) for a ${sw}x${sh} RGBA16F target`)
    }
    this.rt = null
    this.configureSea()
    gl.bindVertexArray(this.vao)
    this.clearState()
    this.dirtyBake = true
    return true
  }

  ensureRenderTarget(scale) {
    const { bw, bh } = this.world
    const rw = Math.max(1, Math.round(bw * scale))
    const rh = Math.max(1, Math.round(bh * scale))
    if (this.rt && this.rt.w === rw && this.rt.h === rh) return
    deleteTarget(this.gl, this.rt)
    this.rt = makeTarget(this.gl, rw, rh, this.fmt.rgba8)
  }

  freeTargets() {
    const gl = this.gl
    for (const t of [...(this.state || []), this.base, this.d1, this.d2, this.rt]) deleteTarget(gl, t)
    this.state = null
    this.rt = null
  }

  clearState() {
    const gl = this.gl
    for (const t of this.state) {
      pass(gl, t, t.w, t.h)
      this.prog.init.use()
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    this.dirtyDerive = true
  }

  // ---------------------------------------------------------------------------------------------
  // input (pt, seconds)

  // a drawing touch landed (its stroke starts after the hold): a held stick flies to it
  touchDown(x, y) {
    if (this.stick.held) this.stick.aim(x, y)
  }
  touchRelease() {
    if (this.stick.held && !this.stickStroke) this.stick.release()
  }
  // with the stick in hand, the stroke follows its tip rather than the finger
  strokeBegin(x, y, t) {
    this.stickStroke = this.stick.held
    if (this.stickStroke) {
      this.stick.aim(x, y)
      this.stick.lock()
      ;({ x, y } = this.stick.tip)
    }
    this.strokes.begin(x, y, t ?? this.time, this.brush())
  }
  strokeMove(x, y, t) {
    if (this.stickStroke) ({ x, y } = this.stick.follow(x, y))
    this.strokes.move(x, y, t ?? this.time, this.brush())
  }
  strokeEnd(t) {
    this.strokes.end(t ?? this.time, this.brush())
    if (this.stickStroke) this.stick.release()
    this.stickStroke = false
  }
  brush(p = this.params.values) {
    return this.stickStroke ? stickBrush(p) : p
  }
  // where the line being drawn is now (the stick's tip, with the stick): for the haptics
  get drawPoint() {
    const s = this.strokes.active
    if (!s) return null
    return { x: s.curX ?? s.lastX, y: s.curY ?? s.lastY }
  }

  // the stick lying on the sand: tap to pick it up, drag to slide it
  stickHit(x, y) {
    return this.params.values.stick > 0 && this.stick.hit(x, y)
  }
  stickPickUp() {
    if (this.params.values.stick <= 0) return false
    // before the first frame the stick isn't on the beach yet (the ?stick=held dev link)
    if (!this.stick.bounds) return (this.pendingPickUp = true)
    return this.stick.pickUp()
  }
  stickPutDown() {
    if (this.stickStroke) this.strokeEnd()
    return this.stick.putDown()
  }
  stickDragStart(x, y) {
    return this.stick.dragStart(x, y)
  }
  stickDragMove(x, y) {
    this.stick.dragMove(x, y)
  }
  stickDragEnd() {
    this.stick.dragEnd()
    this.collapsePending = true
  }
  get stickHeld() {
    return this.stick.held
  }
  drainStickEvents() {
    const out = this.stickEvents
    this.stickEvents = []
    return out
  }
  // the faint dent the stick leaves where it lies
  stampFootprint() {
    for (const g of this.stick.footprint()) {
      this.extraPrims.push({ mode: MODE_SEGMENT, ...g, depth: 0.8, berm: 0.25 })
    }
    this.collapsePending = true
  }
  // a finger holding the sea at (x, y)
  pullStart(x, y) {
    this.wave.lastParams = this.params.values
    this.wave.pullStart(x, y)
  }
  pullMove(x, y) {
    this.wave.pullMove(x, y)
  }
  pullEnd(vy) {
    this.wave.lastParams = this.params.values
    this.wave.pullEnd(vy)
  }
  triggerWave() {
    this.wave.lastParams = this.params.values
    this.wave.trigger()
  }
  clear() {
    if (this.state) {
      this.gl.bindVertexArray(this.vao)
      this.clearState()
      if (this.stick.lying && this.params.values.stick > 0) this.stampFootprint()
    }
  }
  // draw polylines (in pt) as if a finger traced them; `overrides` tweak the brush for these only
  drawStrokes(lines, overrides = null) {
    if (!this.world) {
      this.pendingDemo = { lines, overrides }
      return
    }
    const p = overrides ? { ...this.params.values, ...overrides } : this.params.values
    for (const pts of lines) strokeFromPoints(this.strokes, pts, p)
  }
  freezeWave(frac) {
    if (!this.world) {
      this.pendingFreeze = frac
      return
    }
    this.wave.freezeAt(frac, this.params.values)
  }
  unfreezeWave() {
    this.wave.frozen = false
  }
  setTilt(x, y) {
    this.tilt.x = x
    this.tilt.y = y
  }
  // grab the next frame: a 1px-per-pt overview plus a full-resolution crop from the middle
  capture() {
    return new Promise((resolve) => {
      this.captureRequest = resolve
    })
  }

  // ---------------------------------------------------------------------------------------------
  frame(nowMs) {
    if (this.disposed) return
    const gl = this.gl
    const t0 = Date.now()
    // native backpressure: block until the GL thread has drained the previous frame, otherwise
    // expo-gl's command backlog (and so the drawing latency) grows without bound
    if (this.native && gl.flushEXP) gl.flushEXP()
    // one clock for everything: performance.now(), the same timebase the gesture router uses
    const now = nowMs / 1000
    const dt = this.last ? clamp(now - this.last, 0, 1 / 20) : 1 / 60
    this.last = now
    this.time = now

    if (!this.ensureSize() || this.errors.length) {
      this.drawFallback()
      gl.endFrameEXP && gl.endFrameEXP()
      this.reportStats(dt, t0)
      return
    }
    if (this.pendingDemo) {
      const { lines, overrides } = this.pendingDemo
      this.pendingDemo = null
      this.drawStrokes(lines, overrides)
    }
    if (this.pendingFreeze !== null) {
      this.wave.freezeAt(this.pendingFreeze, this.params.values)
      this.pendingFreeze = null
    }

    const p = this.params.values
    gl.bindVertexArray(this.vao)

    if (this.params.deriveVersion !== this.deriveVersion) {
      this.deriveVersion = this.params.deriveVersion
      this.dirtyBake = true
    }
    if (this.dirtyBake) {
      this.runBake(p)
      this.dirtyBake = false
      this.dirtyDerive = true
    }

    this.strokes.tick(this.time, dt, this.brush(p))
    const sdt = dt * this.slowmo
    const ws = this.wave.update(sdt, p)

    // the stick: its animations, the water floating it, the dent it leaves when put down and
    // the track it scuffs when dragged
    if (p.stick <= 0 && this.stick.held) this.stickPutDown()
    this.stick.width = p.stickWidth
    this.stick.update(sdt, waterOver(this.stick, this.wave), p.dryTime)
    for (const ev of this.stick.drainEvents()) {
      if (ev === 'landed') this.stampFootprint()
      this.stickEvents.push(ev)
    }
    for (const g of this.stick.drainTrail()) {
      this.extraPrims.push({ mode: MODE_SEGMENT, ...g, depth: 1.3, berm: 0.5 })
    }
    // cloud shadows drift with the wind
    this.cloudOff[0] += WIND[0] * p.cloudSpeed * sdt
    this.cloudOff[1] += WIND[1] * p.cloudSpeed * sdt

    // the sim runs every frame while there's moving water, and on 4 Hz ticks for drying
    this.ageAcc += sdt
    const ageStep = this.ageAcc >= 0.25 ? this.ageAcc : 0
    if (ageStep) this.ageAcc = 0
    const eroding = ws.active && !this.wave.frozen
    if (eroding || ageStep) {
      this.runSim(sdt, ageStep, ws, p, eroding)
      if (eroding) this.dirtyDerive = true
    }

    const drained = this.strokes.drain()
    const ended = drained.ended
    const prims = this.extraPrims.length ? drained.prims.concat(this.extraPrims) : drained.prims
    this.extraPrims = []
    if (prims.length) {
      this.runStamps(prims, p)
      this.dirtyDerive = true
    }
    if (ended) this.collapsePending = true
    if (this.collapsePending && !this.strokes.drawing) {
      this.runCollapse()
      this.collapsePending = false
    }

    if (this.dirtyDerive) {
      this.runDerive(p)
      this.dirtyDerive = false
    }

    this.ensureRenderTarget(clamp(p.renderScale, 0.25, 1))
    this.runRender(ws, p)
    this.runPresent()
    if (this.frameCount === 0) this.log(`[sand] first frame: ${this.world.bw}x${this.world.bh} px, render ${this.rt.w}x${this.rt.h}`)
    if (this.captureRequest) this.doCapture()
    gl.endFrameEXP && gl.endFrameEXP()
    this.reportStats(dt, t0)
  }

  // the sea's edge as a row of points across the shore (position, speed, freshness, shift); the
  // shader draws the edge through them (see shaders/swash.glsl.js)
  swashUniforms(ws, p) {
    return {
      u_shore: ws.shore,
      u_shoreB: ws.shoreB,
      u_shoreDx: this.world.W / (SEA_COLS - 1),
      u_seaY: this.seaY,
      u_clock: ws.clock,
      u_lobeClock: ws.lobeClock,
      u_waveP: [16 + 56 * p.ragged, 150 - 60 * p.ragged, 34 * p.waterDepth, p.rimWidth],
      u_foamP: [p.foam, p.laceScale, p.bubbles, 0],
    }
  }

  runBake(p) {
    const gl = this.gl
    const { W, H } = this.world
    const t = this.base
    pass(gl, t, t.w, t.h)
    this.prog.bake.use().set({
      u_world: [W, H],
      u_texel: [1 / t.w, 1 / t.h],
      u_ripple: [p.rippleHeight, p.rippleScale, (p.rippleAngle * Math.PI) / 180],
    })
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  runSim(dt, ageStep, ws, p, eroding) {
    const gl = this.gl
    const { W, H } = this.world
    const src = this.state[this.cur]
    const dst = this.state[1 - this.cur]
    pass(gl, dst, dst.w, dst.h)
    this.prog.sim
      .use()
      .textures({ u_src: src.tex, u_base: this.base.tex })
      .set({
        u_world: [W, H],
        u_texel: [1 / dst.w, 1 / dst.h],
        u_dt: dt,
        u_ageStep: ageStep,
        u_dryTime: p.dryTime,
        u_erase: p.erase,
        u_linger: p.linger,
        u_active: eroding ? 1 : 0,
        ...this.swashUniforms(ws, p),
      })
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    this.cur = 1 - this.cur
  }

  runStamps(prims, p) {
    const gl = this.gl
    const { W, H } = this.world
    const verts = new Float32Array(prims.length * 6 * FLOATS_PER_VERTEX)
    let o = 0
    const corners = [[0, 0], [0, 0], [0, 0], [0, 0]]
    for (const s of prims) {
      if (s.mode === MODE_SEGMENT) {
        const dx = s.x1 - s.x0
        const dy = s.y1 - s.y0
        const L = Math.hypot(dx, dy) || 1e-4
        const ux = dx / L
        const uy = dy / L
        const nx = -uy
        const ny = ux
        const e = s.r * 2.1
        corners[0] = [s.x0 - ux * e + nx * e, s.y0 - uy * e + ny * e]
        corners[1] = [s.x0 - ux * e - nx * e, s.y0 - uy * e - ny * e]
        corners[2] = [s.x1 + ux * e - nx * e, s.y1 + uy * e - ny * e]
        corners[3] = [s.x1 + ux * e + nx * e, s.y1 + uy * e + ny * e]
      } else {
        const e = s.r * (s.mode === MODE_MOUND ? 1.7 : 2.1)
        corners[0] = [s.x0 - e, s.y0 - e]
        corners[1] = [s.x0 + e, s.y0 - e]
        corners[2] = [s.x0 + e, s.y0 + e]
        corners[3] = [s.x0 - e, s.y0 + e]
      }
      for (const i of [0, 1, 2, 0, 2, 3]) {
        verts[o++] = corners[i][0]
        verts[o++] = corners[i][1]
        verts[o++] = s.x0
        verts[o++] = s.y0
        verts[o++] = s.x1
        verts[o++] = s.y1
        verts[o++] = s.r
        verts[o++] = s.depth
        verts[o++] = s.berm
        verts[o++] = s.mode
      }
    }
    const tgt = this.state[this.cur]
    pass(gl, tgt, tgt.w, tgt.h, { blend: 'stamp', mask: [true, false, false, true] })
    gl.bindVertexArray(this.stampVao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.stampBuf)
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW)
    this.prog.stamp.use().set({ u_world: [W, H], u_wetP: [p.wetness, p.seaGradient, this.seaY, H] })
    gl.drawArrays(gl.TRIANGLES, 0, prims.length * 6)
    gl.bindVertexArray(this.vao)
    pass(gl, null, 1, 1) // leave blending and the colour mask off for whoever draws next
  }

  runCollapse() {
    const gl = this.gl
    const src = this.state[this.cur]
    const dst = this.state[1 - this.cur]
    pass(gl, dst, dst.w, dst.h)
    this.prog.collapse.use().textures({ u_src: src.tex }).set({ u_texel: [1 / dst.w, 1 / dst.h] })
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    this.cur = 1 - this.cur
    this.dirtyDerive = true
  }

  sunDir(p) {
    const el = (p.sunHeight * Math.PI) / 180
    const az = (p.sunDirection * Math.PI) / 180
    return [Math.cos(az) * Math.cos(el), Math.sin(az) * Math.cos(el), Math.sin(el)]
  }

  runDerive(p) {
    const gl = this.gl
    const { W, H } = this.world
    const st = this.state[this.cur]
    const common = { u_world: [W, H], u_texel: [1 / st.w, 1 / st.h] }
    pass(gl, this.d1, this.d1.w, this.d1.h)
    this.prog.deriveA.use().textures({ u_state: st.tex, u_base: this.base.tex }).set(common)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    pass(gl, this.d2, this.d2.w, this.d2.h)
    this.prog.deriveB
      .use()
      .textures({ u_state: st.tex, u_base: this.base.tex })
      .set({ ...common, u_sunDir: this.sunDir(p), u_soft: p.shadowSoftness, u_depthRef: p.depth })
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  lighting(p) {
    const el = p.sunHeight
    const w = p.warmth
    const low = clamp((22 - el) / 17, 0, 1)
    let sun = mix3([1.0, 0.97, 0.94], [1.0, 0.79, 0.54], w)
    sun = mix3(sun, [1.0, 0.64, 0.38], low * 0.35 * w)
    const intensity = 3.0
    // the sky fills the shadows; at golden hour it's paler and warmer near the horizon
    const zen = mix3([0.3, 0.48, 0.86], [0.5, 0.52, 0.62], w * 0.6).map((v) => v * 0.9)
    const hor = mix3([0.76, 0.8, 0.9], [1.0, 0.8, 0.62], w).map((v) => v * 0.9)
    return { sun: sun.map((v) => v * intensity), zen, hor }
  }

  runRender(ws, p) {
    const gl = this.gl
    const { W, H } = this.world
    const rt = this.rt
    const st = this.state[this.cur]
    const light = this.lighting(p)
    const sand = toLinear(hsv(p.sandHue, p.sandSat, p.sandBright))
    const tint = toLinear(hsv(p.waterHue, 0.45, 0.85))
    // the virtual camera drifts a little (and follows the phone's tilt) so glints twinkle
    const drift = [Math.sin(this.time * 0.13) * 0.03, Math.cos(this.time * 0.11) * 0.03]
    const tx = (p.tiltGlints ? this.tilt.x : 0) + drift[0]
    const ty = (p.tiltGlints ? this.tilt.y : 0) + drift[1]
    pass(gl, rt, rt.w, rt.h)
    this.prog.render
      .use()
      .textures({ u_state: st.tex, u_d1: this.d1.tex, u_d2: this.d2.tex })
      .set({
        u_world: [W, H],
        u_pxPt: W / rt.w,
        u_sunDir: this.sunDir(p),
        u_sunCol: light.sun,
        u_skyZen: light.zen,
        u_skyHor: light.hor,
        u_skyAmt: p.sky,
        u_sandCol: sand,
        u_grain: [p.grainSize, p.speckle, p.sparkle, p.clumps],
        u_wet: [p.wetness, p.seaGradient, p.sheen, p.puddles],
        u_draw: [p.depth, Math.max(0.5, p.berm * p.depth * PILE), p.crumbs],
        u_water: [p.clarity, p.turbidity, p.refraction, p.caustics],
        u_waterTint: tint,
        u_glitter: p.glitter,
        u_cam: [W * 0.5 + tx * W * 0.5, H * 0.5 + ty * H * 0.35, p.cameraHeight],
        u_exposure: p.exposure,
        u_dryTime: p.dryTime,
        u_shadowSoft: p.shadowSoftness,
        u_cloud: [p.clouds, p.cloudSize, this.cloudOff[0], this.cloudOff[1]],
        u_learn: this.learn,
        ...this.stickUniforms(p),
        ...this.swashUniforms(ws, p),
      })
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  stickUniforms(p) {
    const a = this.stick.axis
    return {
      u_stickA: [a.tip.x, a.tip.y, a.end.x, a.end.y],
      u_stickB: [a.h0, a.h1, a.r0, a.r1],
      u_stickC: [p.stick > 0 ? 1 : 0, this.stick.wet, this.stick.seed, STICK.length],
    }
  }

  runPresent() {
    const gl = this.gl
    const { bw, bh } = this.world
    pass(gl, null, bw, bh)
    this.prog.present.use().textures({ u_img: this.rt.tex }).set({ u_screen: [bw, bh] })
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  drawFallback() {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
    gl.disable(gl.BLEND)
    gl.colorMask(true, true, true, true)
    gl.clearColor(0.42, 0.33, 0.22, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  doCapture() {
    const gl = this.gl
    const resolve = this.captureRequest
    this.captureRequest = null
    const rt = this.rt
    const { W, H } = this.world
    // overview at 1 px per pt, through the encode pass (bilinear downsample)
    const ow = Math.round(W)
    const oh = Math.round(H)
    const small = makeTarget(gl, ow, oh, this.fmt.rgba8)
    pass(gl, small, ow, oh)
    this.prog.encode.use().textures({ u_src: rt.tex }).set({ u_texel: [1 / ow, 1 / oh], u_scale: [1, 1, 1, 1] })
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    const overview = new Uint8Array(ow * oh * 4)
    gl.readPixels(0, 0, ow, oh, gl.RGBA, gl.UNSIGNED_BYTE, overview)
    deleteTarget(gl, small)
    // a full-resolution crop from the middle
    const cw = Math.min(600, rt.w)
    const ch = Math.min(600, rt.h)
    const cx = Math.round((rt.w - cw) / 2)
    const cy = Math.round((rt.h - ch) / 2)
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fbo)
    const crop = new Uint8Array(cw * ch * 4)
    gl.readPixels(cx, cy, cw, ch, gl.RGBA, gl.UNSIGNED_BYTE, crop)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    resolve({ overview: { w: ow, h: oh, data: overview }, crop: { w: cw, h: ch, data: crop }, probe: this.probeInfo })
  }

  // The last frame as RGBA bytes, rows top first, at render resolution (Save to Photos on web).
  // The render target keeps the frame until the next one is drawn, so this works between frames.
  readImage() {
    const gl = this.gl
    const rt = this.rt
    if (!rt) return null
    const data = new Uint8Array(rt.w * rt.h * 4)
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fbo)
    gl.readPixels(0, 0, rt.w, rt.h, gl.RGBA, gl.UNSIGNED_BYTE, data)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return { w: rt.w, h: rt.h, data }
  }

  // What expo-gl's native snapshot needs to read the last frame (Save to Photos on the phone).
  // Rows are top first, so the native side must flip it.
  get frameTarget() {
    return this.rt ? { framebuffer: this.rt.fbo, width: this.rt.w, height: this.rt.h } : null
  }

  // dev: step the sea by hand (dt each) and read where the water's outer edge is along the shore
  // after every step: `cols` columns across the screen, edge y in pt. Deterministic, and it's the
  // real shader, so scripts/edge-trace.mjs can measure jumps and snaps. `script(wave, step)` runs
  // before each step (to trigger a wash, pull...). Stops the live sea while it runs.
  traceEdges({ steps = 600, dt = 1 / 60, cols = 134, script = null } = {}) {
    const gl = this.gl
    const p = this.params.values
    if (!this.prog.edge) {
      this.prog.edge = new Program(gl, 'edge', FULLSCREEN_VS, EDGE_FS, uniformNames(FULLSCREEN_VS, EDGE_FS), this.errors)
    }
    const t = makeTarget(gl, cols, 1, this.fmt.rgba8)
    const px = new Uint8Array(cols * 4)
    const edges = new Float32Array(steps * cols)
    const phases = []
    const frozen = this.wave.frozen
    this.wave.frozen = false
    this.wave.lastParams = p
    gl.bindVertexArray(this.vao)
    for (let i = 0; i < steps; i++) {
      if (script) script(this.wave, i)
      const ws = this.wave.update(dt, p)
      phases.push(ws.phase)
      pass(gl, t, cols, 1)
      this.prog.edge.use().set({ u_colPt: this.world.W / cols, ...this.swashUniforms(ws, p) })
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.readPixels(0, 0, cols, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
      for (let c = 0; c < cols; c++) edges[i * cols + c] = (px[c * 4] * 256 + px[c * 4 + 1]) / 16 - 1024
    }
    deleteTarget(gl, t)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    this.wave.frozen = frozen
    return { edges, cols, steps, dt, seaY: this.seaY, phases }
  }

  // dev: the state texture read back as numbers: height (pt), wet age, foam residue
  readState() {
    const gl = this.gl
    const st = this.state[this.cur]
    const t = makeTarget(gl, st.w, st.h, this.fmt.rgba8)
    gl.bindVertexArray(this.vao)
    pass(gl, t, st.w, st.h)
    this.prog.debugState.use().textures({ u_src: st.tex }).set({ u_texel: [1 / st.w, 1 / st.h] })
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    const px = new Uint8Array(st.w * st.h * 4)
    gl.readPixels(0, 0, st.w, st.h, gl.RGBA, gl.UNSIGNED_BYTE, px)
    deleteTarget(gl, t)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return { w: st.w, h: st.h, px }
  }

  reportStats(dt, t0) {
    this.frameCount++
    const wall = Date.now()
    if (this.lastWall) this.frameTimes.push((wall - this.lastWall) / 1000)
    this.lastWall = wall
    if (this.frameTimes.length > 60) this.frameTimes.shift()
    if (wall - (this.statsWall || 0) < 500 || !this.onStats) return
    this.statsWall = wall
    const avg = this.frameTimes.length ? this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length : 0
    this.onStats({
      fps: avg > 0 ? 1 / avg : 0,
      cpuMs: Date.now() - t0,
      errors: this.errors,
      probe: this.probeInfo,
      world: this.world,
      rt: this.rt ? [this.rt.w, this.rt.h] : null,
      phase: this.wave.phase,
      frames: this.frameCount,
    })
  }

  dispose() {
    this.disposed = true
    const gl = this.gl
    this.freeTargets()
    for (const k in this.prog) if (this.prog[k].prog) gl.deleteProgram(this.prog[k].prog)
    gl.deleteBuffer(this.stampBuf)
    gl.deleteVertexArray(this.stampVao)
    gl.deleteVertexArray(this.vao)
  }
}
