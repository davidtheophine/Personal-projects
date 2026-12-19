// Small WebGL2 helpers that behave the same on a browser context and on expo-gl.
//
// expo-gl differences handled here (checked against expo-gl's C++):
// - `null` uniform locations become location 0 natively, so setters skip them.
// - getUniformLocation is a blocking round trip natively, so locations are looked up once.
// - getParameter(FRAMEBUFFER_BINDING) and friends aren't implemented; state is tracked in JS
//   and set explicitly by `pass()` every time.

export class Program {
  constructor(gl, name, vsSrc, fsSrc, uniforms, errors) {
    this.gl = gl
    this.name = name
    this.ok = false
    this.locs = {}
    this.cache = {}
    const vs = compile(gl, gl.VERTEX_SHADER, vsSrc, name + '.vs', errors)
    const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc, name + '.fs', errors)
    if (!vs || !fs) return
    const prog = gl.createProgram()
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      errors.push(`${name}: link failed\n${gl.getProgramInfoLog(prog) || ''}`)
      return
    }
    this.prog = prog
    this.ok = true
    for (const u of uniforms) {
      const l = gl.getUniformLocation(prog, u)
      if (l != null) this.locs[u] = l
    }
  }

  use() {
    this.gl.useProgram(this.prog)
    return this
  }

  // floats and vectors; values are numbers or arrays of 2-4 numbers, or a longer (Float32)array
  // for a vec4 array uniform (`uniform vec4 u_x[N]`). Unchanged values are skipped.
  set(values) {
    const gl = this.gl
    for (const key in values) {
      const l = this.locs[key]
      if (l === undefined) continue
      const v = values[key]
      const prev = this.cache[key]
      if (typeof v === 'number') {
        if (prev === v) continue
        this.cache[key] = v
        gl.uniform1f(l, v)
      } else {
        if (prev && prev.length === v.length && prev.every((x, i) => x === v[i])) continue
        this.cache[key] = v.slice()
        if (v.length === 2) gl.uniform2f(l, v[0], v[1])
        else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2])
        else if (v.length === 4) gl.uniform4f(l, v[0], v[1], v[2], v[3])
        else gl.uniform4fv(l, v)
      }
    }
    return this
  }

  // bind textures to units and point the samplers at them
  textures(map) {
    const gl = this.gl
    let unit = 0
    for (const key in map) {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, map[key])
      const l = this.locs[key]
      if (l !== undefined && this.cache[key] !== unit) {
        this.cache[key] = unit
        gl.uniform1i(l, unit)
      }
      unit++
    }
    return this
  }
}

function compile(gl, type, src, name, errors) {
  const sh = gl.createShader(type)
  gl.shaderSource(sh, src)
  gl.compileShader(sh)
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    errors.push(`${name}: compile failed\n${gl.getShaderInfoLog(sh) || ''}`)
    return null
  }
  return sh
}

// uniform names a shader declares, so Program can look them all up once
export function uniformNames(...sources) {
  const names = new Set()
  const re = /uniform\s+\w+\s+(\w+)\s*(?:\[[^\]]*\])?\s*;/g
  for (const src of sources) {
    let m
    while ((m = re.exec(src))) names.add(m[1])
  }
  return [...names]
}

export function makeTexture(gl, w, h, { internal, format, type, filter }) {
  const t = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, t)
  gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, null)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  return t
}

export function makeTarget(gl, w, h, fmt) {
  const tex = makeTexture(gl, w, h, fmt)
  const fbo = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  return { tex, fbo, w, h, ok: status === gl.FRAMEBUFFER_COMPLETE, status }
}

export function deleteTarget(gl, t) {
  if (!t) return
  gl.deleteFramebuffer(t.fbo)
  gl.deleteTexture(t.tex)
}

export const formats = (gl) => ({
  f16: { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, filter: gl.LINEAR },
  rgba8: { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, filter: gl.LINEAR },
})

// Set every piece of state a pass depends on, every time, so nothing leaks between passes.
// blend: null | 'stamp' (MIN on rgb, ADD on alpha).
export function pass(gl, target, w, h, { blend = null, mask = null } = {}) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null)
  gl.viewport(0, 0, w, h)
  if (blend === 'stamp') {
    gl.enable(gl.BLEND)
    gl.blendEquationSeparate(gl.MIN, gl.FUNC_ADD)
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE)
  } else {
    gl.disable(gl.BLEND)
  }
  if (mask) gl.colorMask(mask[0], mask[1], mask[2], mask[3])
  else gl.colorMask(true, true, true, true)
}
