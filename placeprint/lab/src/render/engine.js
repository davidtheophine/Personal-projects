// The WebGL2 engine: one canvas, one program per treatment, the place's fields as float textures.
// It draws a print into its canvas at any size and zoom; thumbnails copy out of a shared one.
import { STRANDS, VERT } from './shaders.js'
import { paramsFor } from './params.js'

const SOURCES = { strands: STRANDS }

export class Engine {
  constructor(canvas, { preserve = true } = {}) {
    this.canvas = canvas
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: preserve })
    if (!gl) throw new Error('This browser has no WebGL2')
    this.gl = gl
    this.programs = {}
    this.textures = {}
    this.made = {} // name → the key of the field uploaded there
    this.sceneKey = null
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    this.buf = buf
    this.lost = false
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      this.lost = true
    })
  }

  program(kind) {
    if (this.programs[kind]) return this.programs[kind]
    const gl = this.gl
    const make = (type, src) => {
      const s = gl.createShader(type)
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s)
        const lines = src.split('\n')
        const m = /ERROR: \d+:(\d+)/.exec(log || '')
        const at = m ? `\n  at: ${lines[Number(m[1]) - 1]}` : ''
        throw new Error(`${kind} shader: ${log}${at}`)
      }
      return s
    }
    const p = gl.createProgram()
    gl.attachShader(p, make(gl.VERTEX_SHADER, VERT))
    gl.attachShader(p, make(gl.FRAGMENT_SHADER, SOURCES[kind]))
    gl.bindAttribLocation(p, 0, 'aPos')
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${kind} program: ${gl.getProgramInfoLog(p)}`)
    const uniforms = {}
    const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS)
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(p, i)
      const name = info.name.replace(/\[0\]$/, '')
      uniforms[name] = { loc: gl.getUniformLocation(p, info.name), type: info.type, size: info.size }
    }
    this.programs[kind] = { p, uniforms }
    return this.programs[kind]
  }

  texture(name, w, h, data, channels) {
    const gl = this.gl
    let t = this.textures[name]
    if (!t) {
      t = gl.createTexture()
      this.textures[name] = t
    }
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (channels === 1) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, w, h, 0, gl.RED, gl.FLOAT, data)
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, data)
  }

  /** scene: { key, terrain, fields } — uploaded once per key */
  use(scene) {
    if (this.sceneKey === scene.key) return
    const { terrain, fields } = scene
    this.texture('uH', terrain.n, terrain.m, terrain.data, 1)
    this.texture('uWind', fields.n, fields.n, fields.wind, 4)
    this.texture('uSky', fields.n, fields.n, fields.sky, 4)
    this.texture('uWater', fields.n, fields.n, fields.water, 4)
    this.sceneKey = scene.key
  }

  /**
   * Draw a design. opts: { width, height (device px), view: { x, y, zoom }, tilt: [x, y], dpr }
   * → the params used (intervals, light…), for the words.
   */
  draw(design, scene, opts) {
    const gl = this.gl
    const kind = SOURCES[design.kind] ? design.kind : 'strands'
    const { width, height } = opts
    if (this.canvas.width !== width) this.canvas.width = width
    if (this.canvas.height !== height) this.canvas.height = height
    this.use(scene)
    const prog = this.program(kind)
    gl.viewport(0, 0, width, height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.useProgram(prog.p)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    const P = paramsFor(design, scene, opts)
    // fields made for this print alone (the strands'), uploaded when they change
    if (P.textures)
      for (const [name, t] of Object.entries(P.textures)) {
        if (this.made[name] === t.key) continue
        this.texture(name, t.w || t.n, t.h || t.n, t.data, 4)
        this.made[name] = t.key
      }
    const U = prog.uniforms
    const set = (name, v) => {
      const u = U[name]
      if (!u) return
      if (u.type === gl.SAMPLER_2D) return
      if (u.type === gl.INT) gl.uniform1i(u.loc, v)
      else if (u.type === gl.FLOAT) Array.isArray(v) || ArrayBuffer.isView(v) ? gl.uniform1fv(u.loc, v) : gl.uniform1f(u.loc, v)
      else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.loc, v)
      else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.loc, v.flat ? v.flat() : v)
      else if (u.type === gl.FLOAT_VEC4) gl.uniform4fv(u.loc, v)
    }
    let unit = 0
    for (const name of Object.keys(this.textures)) {
      if (!U[name]) continue
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, this.textures[name])
      gl.uniform1i(U[name].loc, unit)
      unit++
    }
    for (const [name, v] of Object.entries(P.uniforms)) set(name, v)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    return P
  }

  /** the average colour (0..1 rgb) of what was just drawn over a rect in art coords (y up) */
  average(rect) {
    const gl = this.gl
    const { width: W, height: H } = this.canvas
    const [x0, y0, x1, y1] = rect
    const px = new Uint8Array(4)
    const acc = [0, 0, 0]
    let n = 0
    for (let j = 0; j < 6; j++)
      for (let i = 0; i < 10; i++) {
        const x = Math.round((x0 + ((i + 0.5) / 10) * (x1 - x0)) * W)
        const y = Math.round((y0 + ((j + 0.5) / 6) * (y1 - y0)) * H)
        if (x < 0 || y < 0 || x >= W || y >= H) continue
        gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
        const a = px[3] / 255 || 1
        acc[0] += px[0] / 255 / a
        acc[1] += px[1] / 255 / a
        acc[2] += px[2] / 255 / a
        n++
      }
    return n ? acc.map((v) => v / n) : [0.5, 0.5, 0.5]
  }
}
