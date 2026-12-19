// Engine: the app's one WebGL context, its canvas, and its frame loop.
//
// There is exactly one THREE.WebGLRenderer (WebGL2) for the whole app, created on first use. Its
// canvas fills whichever container it is mounted in, and can be moved between containers; every
// view (Schematic, Sand, thumbnails…) renders into a rectangle of that one canvas, or into its
// own render target.
//
//   getRenderer()            the THREE.WebGLRenderer (autoClear is off: each view clears or
//                            covers its own rectangle)
//   getCanvas()              its canvas
//   mount(el)                put the canvas in `el` (absolutely positioned to fill it), follow
//                            its size with a ResizeObserver. Mounting elsewhere moves it.
//   unmount(el?)             take the canvas out (of `el`, if given and it's there)
//   size()                   { width, height, dpr } of the canvas, CSS px
//   rectOf(el)               `el`'s rectangle relative to the canvas, CSS px, origin bottom-left
//                            (what renderer.setViewport and the views' `rect` expect)
//   onFrame(fn)              fn({ time, dt, frame }) every animation frame (seconds); returns an
//                            unsubscribe. Subscribers run in subscription order. A throwing
//                            subscriber is reported in errors() and the loop carries on.
//   setQuality(name)         'low' | 'med' | 'high': caps the device-pixel ratio (1, 1.5, 2) and
//   getQuality()             suggests sizes { dpr, grains, splat, field } for the GPU modules
//   setPerf(on, { queries = true })
//                            perf mode: GPU timer queries around timed() sections (unless
//                            queries: false; ANGLE on Metal inflates them), and a 1-pixel
//                            readPixels at the end of every frame so the synced frame time is real
//                            GPU time (vsync can't hide it)
//   resetPerf()              empty the perf rings (start a clean measuring window)
//   timed(label, fn)         run fn inside a GPU timer query (perf mode, EXT_disjoint_timer_query)
//   perfStats()              { frames, rafMs, syncedMs, cpuMs: {mean,p50,p95}, gpuMs: {label: mean},
//                            gpuFrameMs } over the last ~10 s
//   gpuInfo()                { renderer, vendor, timerQuery, floatLinear, maxTexture }
//   errors()                 messages of errors caught in the frame loop
//   snapshot(draw, opts)     render into a small RGBA8 target and read it back asynchronously
//                            (readRenderTargetPixelsAsync): draw(target, { width, height }) renders,
//                            opts = { width = 256, height = 256, as: 'bitmap' | 'dataURL' | 'imageData' }
//                            → Promise<ImageBitmap | string | ImageData>, rows top-down
//   dispose()                stop, free the context (dispose + forceContextLoss); a later
//                            getRenderer() makes a fresh one. Also runs on Vite HMR dispose.
//
// Helpers for GPU passes (used by Field, Grains, SandShade, Schematic):
//   new Pass({ fragmentShader, uniforms, vertexShader?, blending? })   a fullscreen triangle with a
//       RawShaderMaterial (GLSL3); pass.render(target, rect?) draws into a target (rect in target
//       px) or, with target null, into the canvas (rect in CSS px).
//   rawMaterial({...})       a RawShaderMaterial with glslVersion GLSL3, no depth
//   pointsObject(material, count)   a THREE.Points that draws `count` vertices with no attributes
//                            (the vertex shader reads gl_VertexID)
//   makeTarget(w, h, opts)   a WebGLRenderTarget with no depth, nearest filtering, no mipmaps
//   devicePixels(target, rect)   the rect three will use as the GL viewport, in device px
import * as THREE from 'three'
import { FULLSCREEN_VS } from './shaders/common.glsl.js'

const QUALITY = {
  low: { dpr: 1, grains: 512, splat: 512, field: 256 },
  med: { dpr: 1.5, grains: 768, splat: 1024, field: 512 },
  high: { dpr: 2, grains: 1024, splat: 1024, field: 512 },
}

let renderer = null
let canvas = null
let host = null
let observer = null
let quality = 'high'
const subscribers = []
let rafId = 0
let lastTime = 0
let frameIndex = 0
const caught = []

// perf state
const perf = { on: false, queries: true, ext: null, pending: [], active: false, gpu: new Map(), frameGpu: new Map() }
const RING = 600
const rafRing = []
const syncRing = []
const cpuRing = []
const pixel = new Uint8Array(4)

export function getRenderer() {
  if (renderer) return renderer
  canvas = document.createElement('canvas')
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;'
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    depth: true,
    stencil: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  })
  renderer.autoClear = false
  renderer.setClearColor(0x000000, 1)
  renderer.toneMapping = THREE.NoToneMapping
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.sortObjects = false
  renderer.setPixelRatio(dprFor(quality))
  const gl = renderer.getContext()
  perf.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    caught.push('webglcontextlost')
  })
  return renderer
}

export function getCanvas() {
  getRenderer()
  return canvas
}

function dprFor(name) {
  const cap = (QUALITY[name] || QUALITY.high).dpr
  return Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, cap)
}

function fit() {
  if (!renderer || !host) return
  const w = Math.max(1, host.clientWidth)
  const h = Math.max(1, host.clientHeight)
  renderer.setPixelRatio(dprFor(quality))
  renderer.setSize(w, h, false)
}

export function mount(el) {
  getRenderer()
  if (host === el) return canvas
  unmount()
  host = el
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative'
  el.appendChild(canvas)
  observer = new ResizeObserver(fit)
  observer.observe(el)
  fit()
  start()
  return canvas
}

export function unmount(el) {
  if (!host || (el && el !== host)) return
  observer?.disconnect()
  observer = null
  canvas?.remove()
  host = null
}

export function size() {
  if (!renderer) return { width: 0, height: 0, dpr: 1 }
  const v = renderer.getSize(new THREE.Vector2())
  return { width: v.x, height: v.y, dpr: renderer.getPixelRatio() }
}

export function rectOf(el) {
  const c = canvas.getBoundingClientRect()
  const r = el.getBoundingClientRect()
  return { x: r.left - c.left, y: c.bottom - r.bottom, width: r.width, height: r.height }
}

export function setQuality(name) {
  if (!QUALITY[name]) throw new Error(`quality is low, med or high, not ${name}`)
  quality = name
  fit()
}

export function getQuality() {
  return { name: quality, ...QUALITY[quality], dpr: dprFor(quality) }
}

export function onFrame(fn) {
  subscribers.push(fn)
  start()
  return () => {
    const i = subscribers.indexOf(fn)
    if (i >= 0) subscribers.splice(i, 1)
  }
}

export function errors() {
  return caught.slice()
}

function start() {
  if (rafId || typeof requestAnimationFrame === 'undefined') return
  lastTime = 0
  rafId = requestAnimationFrame(tick)
}

function push(ring, v) {
  ring.push(v)
  if (ring.length > RING) ring.shift()
}

function tick(now) {
  rafId = requestAnimationFrame(tick)
  if (!renderer) return
  const time = now / 1000
  const dt = lastTime ? Math.min(0.1, time - lastTime) : 1 / 60
  if (lastTime) push(rafRing, (time - lastTime) * 1000)
  lastTime = time
  const t0 = performance.now()
  pollQueries()
  const info = { time, dt, frame: frameIndex }
  for (const fn of subscribers.slice()) {
    try {
      fn(info)
    } catch (err) {
      if (caught.length < 50) caught.push(String(err?.stack || err))
      console.error(err)
    }
  }
  push(cpuRing, performance.now() - t0)
  if (perf.on) {
    // A 1-pixel read of the canvas waits for the GPU to finish this frame's work.
    const gl = renderer.getContext()
    renderer.setRenderTarget(null)
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
    push(syncRing, performance.now() - t0)
  }
  frameIndex++
}

export function setPerf(on, { queries = true } = {}) {
  perf.on = !!on
  perf.queries = !!queries
}

export function resetPerf() {
  rafRing.length = 0
  cpuRing.length = 0
  syncRing.length = 0
  perf.gpu.clear()
  perf.frameGpu.clear()
}

export function timed(label, fn) {
  const ext = perf.ext
  if (!perf.on || !perf.queries || !ext || perf.active || !renderer) return fn()
  const gl = renderer.getContext()
  const q = gl.createQuery()
  gl.beginQuery(ext.TIME_ELAPSED_EXT, q)
  perf.active = true
  try {
    return fn()
  } finally {
    gl.endQuery(ext.TIME_ELAPSED_EXT)
    perf.active = false
    perf.pending.push({ q, label, frame: frameIndex })
  }
}

function pollQueries() {
  if (!perf.pending.length || !renderer) return
  const gl = renderer.getContext()
  const disjoint = perf.ext && gl.getParameter(perf.ext.GPU_DISJOINT_EXT)
  const keep = []
  for (const p of perf.pending) {
    if (!gl.getQueryParameter(p.q, gl.QUERY_RESULT_AVAILABLE)) {
      keep.push(p)
      continue
    }
    const ms = gl.getQueryParameter(p.q, gl.QUERY_RESULT) / 1e6
    gl.deleteQuery(p.q)
    if (disjoint) continue
    let ring = perf.gpu.get(p.label)
    if (!ring) perf.gpu.set(p.label, (ring = []))
    push(ring, ms)
    perf.frameGpu.set(p.frame, (perf.frameGpu.get(p.frame) || 0) + ms)
  }
  perf.pending = keep.length > 200 ? keep.slice(-200) : keep
  if (perf.frameGpu.size > RING) {
    const old = [...perf.frameGpu.keys()].sort((a, b) => a - b).slice(0, perf.frameGpu.size - RING)
    for (const k of old) perf.frameGpu.delete(k)
  }
}

function summary(ring) {
  if (!ring.length) return null
  const s = ring.slice().sort((a, b) => a - b)
  const at = (q) => s[Math.min(s.length - 1, Math.floor(q * s.length))]
  const mean = s.reduce((a, b) => a + b, 0) / s.length
  const r = (v) => Math.round(v * 100) / 100
  return { mean: r(mean), p50: r(at(0.5)), p95: r(at(0.95)), n: s.length }
}

export function perfStats() {
  const gpuMs = {}
  for (const [label, ring] of perf.gpu) gpuMs[label] = summary(ring)
  // frames whose queries have all resolved: skip the newest few
  const frames = [...perf.frameGpu.entries()].filter(([f]) => f < frameIndex - 4).map(([, v]) => v)
  return {
    frames: frameIndex,
    rafMs: summary(rafRing),
    cpuMs: summary(cpuRing),
    syncedMs: summary(syncRing),
    gpuMs,
    gpuFrameMs: summary(frames),
  }
}

export function gpuInfo() {
  const r = getRenderer()
  const gl = r.getContext()
  const dbg = gl.getExtension('WEBGL_debug_renderer_info')
  return {
    renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
    webgl2: typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext,
    timerQuery: !!perf.ext,
    floatLinear: !!gl.getExtension('OES_texture_float_linear'),
    maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE),
  }
}

export async function snapshot(draw, { width = 256, height = 256, as = 'bitmap' } = {}) {
  const r = getRenderer()
  const target = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.UnsignedByteType,
    format: THREE.RGBAFormat,
    depthBuffer: false,
    generateMipmaps: false,
  })
  try {
    draw(target, { width, height })
    const buf = new Uint8Array(width * height * 4)
    await r.readRenderTargetPixelsAsync(target, 0, 0, width, height, buf)
    const rows = new Uint8ClampedArray(width * height * 4)
    const stride = width * 4
    for (let y = 0; y < height; y++) rows.set(buf.subarray((height - 1 - y) * stride, (height - y) * stride), y * stride)
    const image = new ImageData(rows, width, height)
    if (as === 'imageData') return image
    if (as === 'bitmap') return await createImageBitmap(image)
    const c = document.createElement('canvas')
    c.width = width
    c.height = height
    c.getContext('2d').putImageData(image, 0, 0)
    return c.toDataURL('image/png')
  } finally {
    target.dispose()
  }
}

export function dispose() {
  if (rafId) cancelAnimationFrame(rafId)
  rafId = 0
  observer?.disconnect()
  observer = null
  if (renderer) {
    const gl = renderer.getContext()
    for (const p of perf.pending) gl.deleteQuery(p.q)
    perf.pending = []
    renderer.dispose()
    renderer.forceContextLoss()
  }
  canvas?.remove()
  renderer = null
  canvas = null
  host = null
  subscribers.length = 0
}

if (import.meta.hot) import.meta.hot.dispose(() => dispose())

// ---------------------------------------------------------------- pass helpers

const triangle = new THREE.BufferGeometry()
triangle.setDrawRange(0, 3)
triangle.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity)
const passCamera = new THREE.Camera()

export function rawMaterial({ vertexShader = FULLSCREEN_VS, fragmentShader, uniforms = {}, blending = 'none' }) {
  const m = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
  })
  if (blending === 'add') {
    m.blending = THREE.CustomBlending
    m.blendEquation = THREE.AddEquation
    m.blendSrc = THREE.OneFactor
    m.blendDst = THREE.OneFactor
    m.blendEquationAlpha = THREE.AddEquation
    m.blendSrcAlpha = THREE.OneFactor
    m.blendDstAlpha = THREE.OneFactor
  } else {
    m.blending = THREE.NoBlending
  }
  return m
}

export function devicePixels(target, rect) {
  if (target) return rect ? { ...rect } : { x: 0, y: 0, width: target.width, height: target.height }
  const dpr = getRenderer().getPixelRatio()
  const s = size()
  const r = rect || { x: 0, y: 0, width: s.width, height: s.height }
  // three rounds viewport * pixelRatio
  return {
    x: Math.round(r.x * dpr),
    y: Math.round(r.y * dpr),
    width: Math.round(r.width * dpr),
    height: Math.round(r.height * dpr),
  }
}

export function renderObject(scene, target, rect) {
  const r = getRenderer()
  if (target) {
    const full = !rect
    const v = rect || { x: 0, y: 0, width: target.width, height: target.height }
    target.viewport.set(v.x, v.y, v.width, v.height)
    target.scissor.set(v.x, v.y, v.width, v.height)
    target.scissorTest = !full
    r.setRenderTarget(target)
    r.render(scene, passCamera)
    target.viewport.set(0, 0, target.width, target.height)
    target.scissor.set(0, 0, target.width, target.height)
    target.scissorTest = false
  } else {
    const s = size()
    const v = rect || { x: 0, y: 0, width: s.width, height: s.height }
    r.setRenderTarget(null)
    r.setViewport(v.x, v.y, v.width, v.height)
    r.setScissor(v.x, v.y, v.width, v.height)
    r.setScissorTest(true)
    r.render(scene, passCamera)
    r.setScissorTest(false)
    r.setViewport(0, 0, s.width, s.height)
  }
}

export class Pass {
  constructor(opts) {
    this.material = rawMaterial(opts)
    this.uniforms = this.material.uniforms
    this.mesh = new THREE.Mesh(triangle, this.material)
    this.mesh.frustumCulled = false
    this.scene = new THREE.Scene()
    this.scene.matrixWorldAutoUpdate = false
    this.scene.add(this.mesh)
  }

  render(target = null, rect = null) {
    renderObject(this.scene, target, rect)
  }

  dispose() {
    this.material.dispose()
  }
}

export function pointsObject(material, count) {
  const g = new THREE.BufferGeometry()
  g.setDrawRange(0, count)
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity)
  const p = new THREE.Points(g, material)
  p.frustumCulled = false
  const scene = new THREE.Scene()
  scene.matrixWorldAutoUpdate = false
  scene.add(p)
  return {
    scene,
    points: p,
    setCount(n) {
      g.setDrawRange(0, n)
    },
    render(target, rect) {
      renderObject(scene, target, rect)
    },
    dispose() {
      g.dispose()
      material.dispose()
    },
  }
}

export function makeTarget(width, height, { count = 1, type = THREE.FloatType, format = THREE.RGBAFormat, filter = THREE.NearestFilter } = {}) {
  return new THREE.WebGLRenderTarget(width, height, {
    count,
    type,
    format,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
    minFilter: filter,
    magFilter: filter,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  })
}

// Clear a whole target (every attachment) to transparent black.
const _prevClear = new THREE.Color()
export function clearTarget(target) {
  const ren = getRenderer()
  ren.getClearColor(_prevClear)
  const prevA = ren.getClearAlpha()
  ren.setRenderTarget(target)
  ren.setClearColor(0x000000, 0)
  ren.clear(true, false, false)
  ren.setClearColor(_prevClear, prevA)
}
