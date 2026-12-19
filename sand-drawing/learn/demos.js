// How the sand works: the page itself (code colouring, the hero's annotations, the island at the
// bottom) and Experiment 1, a tiny teaching shader in plain WebGL2 you can read top to bottom.
// Experiments 2 to 5, and step 4 of this one, run the app's real engine: see real.js.
;(function () {
  'use strict'

  const $ = (s, el = document) => el.querySelector(s)
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s))
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
  const rad = (d) => (d * Math.PI) / 180
  const DPR = Math.min(window.devicePixelRatio || 1, 2)
  const sunVec = (azDeg, elDeg) => {
    const az = rad(azDeg)
    const el = rad(elDeg)
    return [Math.cos(az) * Math.cos(el), Math.sin(az) * Math.cos(el), Math.sin(el)]
  }

  // ---- code highlighting ------------------------------------------------------------------
  const KEY = new Set('uniform in out const return if else for struct export function let var new using namespace true false stitchable include'.split(' '))
  const TYPE = new Set('float int uint vec2 vec3 vec4 ivec2 uvec3 bool void half half3 half4 float2 float3 float4 mat2 sampler2D Cell'.split(' '))
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  function highlight(el) {
    const src = el.textContent
    const re = /(\/\/[^\n]*)|("[^"\n]*"|'[^'\n]*')|\b(\d+\.?\d*(?:[eE][-+]?\d+)?u?)\b|\b([A-Za-z_]\w*)\b/g
    let out = ''
    let last = 0
    let m
    while ((m = re.exec(src))) {
      out += esc(src.slice(last, m.index))
      if (m[1]) out += `<span class="tok-c">${esc(m[1])}</span>`
      else if (m[2] || m[3]) out += `<span class="tok-n">${esc(m[2] || m[3])}</span>`
      else {
        const w = m[4]
        out += KEY.has(w) ? `<span class="tok-k">${w}</span>` : TYPE.has(w) ? `<span class="tok-t">${w}</span>` : esc(w)
      }
      last = re.lastIndex
    }
    el.innerHTML = out + esc(src.slice(last))
  }
  $$('pre code').forEach(highlight)

  // ---- annotations on the hero asset ------------------------------------------------------
  function placeAnnotations() {
    const frame = $('#hero')
    if (!frame) return
    const W = frame.clientWidth
    const H = frame.clientHeight
    for (const a of $$('.ann', frame)) {
      let dot = $('.dot', a)
      let leader = $('.leader', a)
      if (!dot) {
        dot = document.createElement('div')
        dot.className = 'dot'
        leader = document.createElement('div')
        leader.className = 'leader'
        a.prepend(leader)
        a.prepend(dot)
      }
      const label = $('.label', a)
      const x = (+a.dataset.x / 100) * W
      const y = (+a.dataset.y / 100) * H
      const lx = (+a.dataset.lx / 100) * W
      const ly = (+a.dataset.ly / 100) * H
      const lw = label.offsetWidth
      const lh = label.offsetHeight
      const toLeft = a.dataset.side === 'l'
      label.style.left = (toLeft ? lx - lw : lx) + 'px'
      label.style.top = ly - lh / 2 + 'px'
      dot.style.left = x + 'px'
      dot.style.top = y + 'px'
      const dx = lx - x
      const dy = ly - y
      leader.style.left = x + 'px'
      leader.style.top = y + 'px'
      leader.style.width = Math.hypot(dx, dy) + 'px'
      leader.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`
    }
  }
  const heroImg = $('#hero img')
  if (heroImg) {
    if (heroImg.complete) placeAnnotations()
    heroImg.addEventListener('load', placeAnnotations)
    window.addEventListener('resize', placeAnnotations)
  }

  // ---- the island: reading progress, rebuilt from the one on davidtheophine.com -------------
  // A dark pill at the bottom with 38 ticks spread evenly through the page. The first tick of
  // each section stands taller, and ticks you've read past turn white. Point at the track to aim
  // at a tick and see which section it's in; click, or drag and let go, to jump there. The button
  // beside it opens the list of sections. Reading downward shrinks it out of the way; scrolling
  // back up brings it back.
  function island() {
    const root = $('.island')
    if (!root) return
    const doc = document.documentElement
    const bar = $('.island-bar', root)
    const track = $('.island-track', root)
    const tip = $('.island-track__tip', root)
    const panel = $('.island-panel', root)
    const list = $('.island-list', root)
    const expand = $('.island-expand', root)
    const finePointer = matchMedia('(hover: hover) and (pointer: fine)')
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
    const N = 38
    let sections = [] // { name, y }
    let marks = [] // per tick: { k: its section, lead, y: where it jumps to }
    let ticks = []
    let rows = []
    let aimed = -1
    let scrubbing = false
    let swallow = false // a touch that only woke the shrunken island up
    let open = false
    let jumping = false // the page is scrolling itself to a jump: don't shrink for that
    let jumpTimer = 0
    let lastY = scrollY
    let dir = 0
    let anchor = scrollY

    const maxScroll = () => Math.max(1, doc.scrollHeight - innerHeight)
    const mini = (v) => {
      const s = String(!!v && !open)
      if (root.dataset.mini !== s) root.dataset.mini = s
      doc.dataset.islandMini = s
    }

    function build() {
      const max = maxScroll()
      const heads = $$('main section').filter((s) => $('.eyebrow', s))
      sections = [{ name: 'Overview', y: 0 }].concat(
        heads.map((s) => ({ name: $('.eyebrow', s).textContent.trim(), y: clamp(s.getBoundingClientRect().top + scrollY - 24, 0, max) })),
      )
      const gap = max / (N - 1)
      marks = []
      for (let i = 0; i < N; i++) {
        const y = i * gap
        let k = 0
        while (k + 1 < sections.length && sections[k + 1].y <= y + gap / 2) k++
        const lead = i === 0 || k !== marks[i - 1].k
        marks.push({ k, lead, y: lead ? sections[k].y : y })
      }
      for (const t of ticks) t.remove()
      ticks = marks.map((m, i) => {
        const b = document.createElement('button')
        b.type = 'button'
        b.className = 'island-track__tick'
        b.dataset.lead = String(m.lead)
        b.dataset.on = 'false'
        b.dataset.aimed = 'false'
        const name = sections[m.k].name
        b.setAttribute('aria-label', m.lead ? `Skip to ${name}` : `Skip to ${Math.round((m.y / max) * 100)}% through ${name}`)
        // the track handles the mouse and touch; these are for the keyboard
        b.addEventListener('click', () => go(m.y))
        b.addEventListener('focus', () => aim(i))
        b.addEventListener('blur', () => aim(-1))
        track.insertBefore(b, tip)
        return b
      })
      aimed = -1
      list.textContent = ''
      rows = sections.map((s) => {
        const b = document.createElement('button')
        b.type = 'button'
        b.className = 'island-row'
        b.dataset.active = 'false'
        const label = document.createElement('span')
        label.className = 'island-row__label'
        label.textContent = s.name
        b.appendChild(label)
        b.addEventListener('click', () => {
          setOpen(false)
          go(s.y)
        })
        list.appendChild(b)
        return b
      })
      size()
      sync()
    }

    // which ticks are read, which section the menu marks
    function sync() {
      const y = scrollY
      ticks.forEach((t, i) => {
        const on = String(marks[i].y <= y + 2)
        if (t.dataset.on !== on) t.dataset.on = on
      })
      let cur = 0
      sections.forEach((s, k) => {
        if (s.y <= y + innerHeight * 0.3) cur = k
      })
      rows.forEach((r, k) => {
        const a = String(k === cur)
        if (r.dataset.active !== a) r.dataset.active = a
      })
    }

    // the dark shape morphs between the bar and the menu: give it both sizes
    function size() {
      const el = open ? panel : bar
      root.style.setProperty('--bg-w', el.offsetWidth + 'px')
      root.style.setProperty('--bg-h', el.offsetHeight + 'px')
    }

    function go(y) {
      mini(false)
      if (Math.abs(y - scrollY) < 1) return
      jumping = true
      // a smooth scroll across the whole page takes a while: wait for it to end
      clearTimeout(jumpTimer)
      jumpTimer = setTimeout(landed, 3000)
      scrollTo({ top: y, behavior: reduceMotion.matches ? 'auto' : 'smooth' })
    }
    function landed() {
      clearTimeout(jumpTimer)
      jumping = false
      lastY = anchor = scrollY
    }

    function aim(i) {
      if (i !== aimed) {
        if (ticks[aimed]) ticks[aimed].dataset.aimed = 'false'
        aimed = i
        if (ticks[i]) ticks[i].dataset.aimed = 'true'
      }
      if (i < 0 || !ticks[i]) {
        tip.dataset.show = 'false'
        return
      }
      tip.textContent = sections[marks[i].k].name
      tip.style.setProperty('--tip-x', `${ticks[i].offsetLeft + ticks[i].offsetWidth / 2}px`)
      tip.dataset.show = 'true'
    }
    function aimAt(clientX) {
      let best = 0
      let bd = Infinity
      ticks.forEach((t, i) => {
        const r = t.getBoundingClientRect()
        const d = Math.abs(r.left + r.width / 2 - clientX)
        if (d < bd) {
          bd = d
          best = i
        }
      })
      aim(best)
    }

    function setOpen(v, fromKeyboard = false) {
      if (open === v) return
      open = v
      root.dataset.open = String(v)
      expand.setAttribute('aria-expanded', String(v))
      panel.inert = !v
      bar.inert = v
      if (v) {
        mini(false)
        aim(-1)
        sync()
        const a = rows.find((r) => r.dataset.active === 'true')
        if (a) {
          list.scrollTop = a.offsetTop - list.clientHeight / 2 + a.offsetHeight / 2
          if (fromKeyboard) a.focus({ preventScroll: true })
        }
        fades()
      }
      size()
    }
    // the list scrolls when there are more sections than fit: fade the edge that has more
    function fades() {
      list.style.setProperty('--fade-t', list.scrollTop > 2 ? '28px' : '0px')
      list.style.setProperty('--fade-b', list.scrollTop + list.clientHeight < list.scrollHeight - 2 ? '28px' : '0px')
    }
    list.addEventListener('scroll', fades, { passive: true })

    // ---- pointer: aim on hover, scrub with a press, jump on release (like the site) ----------
    root.addEventListener('pointerenter', (e) => {
      if (root.dataset.mini !== 'true') return
      if (e.pointerType !== 'mouse') swallow = true
      mini(false)
    })
    track.addEventListener('pointermove', (e) => {
      if (scrubbing || (e.pointerType === 'mouse' && finePointer.matches)) aimAt(e.clientX)
    })
    track.addEventListener('pointerleave', () => {
      if (!scrubbing) aim(-1)
    })
    track.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return
      e.preventDefault()
      if (swallow) {
        swallow = false
        return
      }
      scrubbing = true
      track.setPointerCapture(e.pointerId)
      aimAt(e.clientX)
    })
    const release = (e, jump) => {
      if (!scrubbing) return
      scrubbing = false
      if (jump && marks[aimed]) go(marks[aimed].y)
      if (e.pointerType !== 'mouse') aim(-1)
    }
    track.addEventListener('pointerup', (e) => release(e, true))
    track.addEventListener('pointercancel', (e) => release(e, false))

    // detail is 0 when Enter or Space pressed it: then the keyboard follows into the menu
    expand.addEventListener('click', (e) => setOpen(!open, e.detail === 0))
    document.addEventListener('pointerdown', (e) => {
      if (open && !root.contains(e.target)) setOpen(false)
    })
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && open) {
        setOpen(false)
        expand.focus()
      }
    })

    // ---- scrolling: progress, and shrink while reading down -------------------------------------
    addEventListener(
      'scroll',
      () => {
        const y = scrollY
        const dy = y - lastY
        if (dy) {
          if (Math.sign(dy) !== dir) {
            dir = Math.sign(dy)
            anchor = lastY
          }
          if (Math.abs(y - anchor) > 12 && !scrubbing && !jumping) mini(dir > 0)
        }
        if (y < 80) mini(false)
        lastY = y
        sync()
      },
      { passive: true },
    )
    addEventListener('scrollend', () => jumping && landed())
    // the footer gets the bottom of the screen to itself: no scrim over it
    const foot = $('footer')
    if (foot) new IntersectionObserver(([e]) => (doc.dataset.footerVisible = String(e.isIntersecting))).observe(foot)

    panel.inert = true
    let timer = 0
    const rebuild = () => {
      clearTimeout(timer)
      timer = setTimeout(build, 120)
    }
    addEventListener('resize', rebuild)
    addEventListener('load', rebuild)
    if (document.fonts) document.fonts.ready.then(rebuild)
    for (const img of $$('img')) if (!img.complete) img.addEventListener('load', rebuild, { once: true })
    build()
  }
  island()

  // ---- the smoothstep figure ----------------------------------------------------------------
  const ss = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)
  }
  const path = (f) => {
    let d = ''
    for (let i = 0; i <= 120; i++) {
      const x = i / 120
      d += (i ? 'L' : 'M') + (36 + x * 300).toFixed(1) + ' ' + (164 - f(x) * 128).toFixed(1)
    }
    return d
  }
  const up = $('#ss-up')
  const down = $('#ss-down')
  if (up) up.setAttribute('d', path((x) => ss(0.2, 0.8, x)))
  if (down) down.setAttribute('d', path((x) => ss(0.8, 0.2, x)))

  // ---- WebGL plumbing -----------------------------------------------------------------------
  const VS = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`
  const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
out vec4 o;
`
  // the same building blocks as src/engine/shaders/common.glsl.js
  const COMMON = `
uvec3 pcg3(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
vec3 hash3(ivec2 c, uint salt) { return vec3(pcg3(uvec3(uint(c.x + 65536), uint(c.y + 65536), salt))) * (1.0 / 4294967296.0); }
float hash1(ivec2 c, uint salt) { return hash3(c, salt).x; }
vec2 ngrad(ivec2 c, uint salt) { float a = hash1(c, salt) * 6.2831853; return vec2(cos(a), sin(a)); }
vec3 noised(vec2 p, uint salt) {
  vec2 fl = floor(p); ivec2 i = ivec2(fl); vec2 f = p - fl;
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  vec2 ga = ngrad(i, salt), gb = ngrad(i + ivec2(1, 0), salt), gc = ngrad(i + ivec2(0, 1), salt), gd = ngrad(i + ivec2(1, 1), salt);
  float va = dot(ga, f), vb = dot(gb, f - vec2(1, 0)), vc = dot(gc, f - vec2(0, 1)), vd = dot(gd, f - vec2(1, 1));
  float v = va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * (va - vb - vc + vd);
  vec2 d = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd) + du * (u.yx * (va - vb - vc + vd) + vec2(vb, vc) - va);
  return vec3(v, d);
}
float noise(vec2 p, uint salt) { return noised(p, salt).x; }
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int k = 0; k < 4; k++) { s += a * noise(p, 7u + uint(k) * 31u); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
  return s;
}
struct Cell { float f1; float f2; vec2 to; vec3 rnd; };
Cell voronoi(vec2 p, uint salt, float jitter) {
  vec2 fl = floor(p); ivec2 c = ivec2(fl); vec2 f = p - fl;
  float f1 = 9.0, f2 = 9.0; vec2 to = vec2(0.0); ivec2 best = c;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    ivec2 o2 = ivec2(i, j);
    vec3 h = hash3(c + o2, salt);
    vec2 d = vec2(o2) + 0.5 + (h.xy - 0.5) * jitter - f;
    float dd = dot(d, d);
    if (dd < f1) { f2 = f1; f1 = dd; to = d; best = c + o2; } else if (dd < f2) { f2 = dd; }
  }
  Cell r; r.f1 = sqrt(f1); r.f2 = sqrt(f2); r.to = to; r.rnd = hash3(best, salt ^ 0x9E3779B9u);
  return r;
}
float smoothfall(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }
`

  function unsupported(canvas, why) {
    const d = document.createElement('div')
    d.className = 'unsupported'
    d.textContent = why
    canvas.replaceWith(d)
  }
  function getGL(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: false })
    if (!gl) unsupported(canvas, 'This experiment needs WebGL2, which this browser doesn’t have.')
    return gl
  }
  function program(gl, body) {
    const sh = (type, src) => {
      const s = gl.createShader(type)
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src)
      return s
    }
    const p = gl.createProgram()
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS))
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, HEAD + COMMON + body))
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
    const locs = {}
    return {
      p,
      use() {
        gl.useProgram(p)
        return this
      },
      set(name, ...v) {
        if (!(name in locs)) locs[name] = gl.getUniformLocation(p, name)
        const l = locs[name]
        if (l === null) return this
        if (typeof v[0] === 'number' && Number.isInteger(v[0]) && name.startsWith('i_')) gl.uniform1i(l, v[0])
        else if (v.length === 1) gl.uniform1f(l, v[0])
        else if (v.length === 2) gl.uniform2f(l, v[0], v[1])
        else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2])
        else gl.uniform4f(l, v[0], v[1], v[2], v[3])
        return this
      },
      tex(name, unit, t) {
        gl.activeTexture(gl.TEXTURE0 + unit)
        gl.bindTexture(gl.TEXTURE_2D, t)
        gl.uniform1i(gl.getUniformLocation(p, name), unit)
        return this
      },
    }
  }
  // size the canvas's pixels to how big it's shown
  function fit(canvas) {
    const w = Math.max(2, Math.round(canvas.clientWidth * DPR))
    const h = Math.max(2, Math.round(canvas.clientHeight * DPR))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      return true
    }
    return false
  }
  // Experiments 2-5 and step 4 here run the app's real engine (real.js), which needs http
  const REAL = location.protocol !== 'file:'

  // run a demo's draw() every frame only while it's on screen
  const loops = []
  function onScreen(el, draw) {
    const entry = { el, draw, visible: false }
    loops.push(entry)
    new IntersectionObserver((es) => {
      for (const e of es) entry.visible = e.isIntersecting
    }).observe(el)
  }
  let t0 = performance.now()
  function frame(now) {
    const t = (now - t0) / 1000
    for (const l of loops) if (l.visible) l.draw(t)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)

  // wire sliders to a values object and their read-outs
  function sliders(root, fmt = {}) {
    const vals = {}
    for (const input of $$('input[data-u]', root)) {
      const k = input.dataset.u
      const show = () => {
        vals[k] = +input.value
        const out = $(`[data-v="${k}"]`, root)
        if (out) out.textContent = fmt[k] ? fmt[k](vals[k]) : vals[k]
      }
      input.addEventListener('input', () => {
        show()
        root.dispatchEvent(new Event('change-u'))
      })
      show()
    }
    return vals
  }
  const deg = (v) => `${v}°`

  // =========================================================================================
  // Experiment 1 · your first fragment shader, in four steps
  // =========================================================================================
  const FIRST = [
    {
      title: 'Step 1 · Every pixel knows where it is',
      explain:
        'This is the whole program, and it runs once for every pixel at the same time. <b>uv</b> is the pixel’s position, from 0 to 1. Red follows x and green follows y, so you’re looking at the coordinate system itself.',
      code: `// runs once per pixel, all at once. uv = this pixel's position, 0..1
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  o = vec4(uv.x, uv.y, 0.6, 1.0);   // red grows to the right, green upward
}`,
    },
    {
      title: 'Step 2 · Noise: smooth, repeatable randomness',
      explain:
        '<b>fbm</b> layers a few octaves of gradient noise into soft hills. The same position always gives the same value, so nothing flickers. Read the grey as height and you’re looking at a height map. Try the <b>Noise scale</b> slider.',
      code: `void main() {
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float n = fbm(uv * u_scale);           // smooth random hills, the same every frame
  o = vec4(vec3(n * 0.6 + 0.5), 1.0);    // shown as grey, that's a height map
}`,
    },
    {
      title: 'Step 3 · Light turns heights into a surface',
      explain:
        'This compares each point with its neighbours to get the slope, turns the slope into a <b>normal</b>, then asks how directly the sun faces it: <b>dot(N, sun)</b>. Same numbers as step 2, but now they read as bumps. Drag <b>Sun height</b> low.',
      code: `float height(vec2 uv) { return fbm(uv * u_scale) * u_res.y * 0.06; }  // in pixels

void main() {
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float e = 1.0 / u_res.y;                                         // one pixel
  float sx = (height(uv + vec2(e, 0)) - height(uv - vec2(e, 0))) * 0.5;
  float sy = (height(uv + vec2(0, e)) - height(uv - vec2(0, e))) * 0.5;
  vec3 N = normalize(vec3(-sx, -sy, 1.0));    // which way the surface faces
  float light = max(dot(N, u_sun), 0.0);      // Lambert: brightness from the angle
  o = vec4(vec3(light), 1.0);
}`,
    },
    {
      title: 'Step 4 · The real shader',
      file: 'src/engine/shaders/render.glsl.js · the grains (an excerpt)',
      explain:
        'Now the real thing: the app’s own <b>SandEngine</b> and shader files, the ones your phone runs, drawing into this canvas. It’s steps 1 to 3 plus a few dozen more layers. Each grain is its own lit dome, and there are minerals, glints, ripples, soft sun shadows, ambient occlusion and a tone map. Move the sun.',
      code: `// grains: each one a little lit dome. detail fades them out when a grain is
// smaller than a pixel, so 1x and 3x screens look alike instead of shimmering
float gs = u_grain.x;                                  // grain size, in pt
float detail = smoothstep(0.7, 2.0, gs / pxPt);
Cell c = voronoi(p / gs, 51u, 0.92);                    // which grain this pixel is in
vec3 gr = c.rnd;                                        // that grain's own random numbers
vec2 grainSlope = (c.to * (0.75 + 0.5 * gr.z) + (gr.xy - 0.5) * 0.4) * detail;
float crevice = mix(1.0, 0.7 + 0.3 * smoothstep(0.0, 0.22, c.f2 - c.f1), detail);

vec3 base = u_sandCol;
vec3 col = base * (0.9 + 0.2 * (gr.x - 0.5));
col *= mix(vec3(1.0), vec3(1.05, 0.97, 0.91), step(0.74, gr.y));   // feldspar, a touch pinker
col *= mix(vec3(1.0), vec3(0.95, 0.97, 1.02), step(gr.y, 0.1));    // greyer quartz`,
    },
  ]
  const FIRST_FS = `
uniform vec2 u_res;
uniform float u_scale;
uniform vec3 u_sun;
uniform float u_step;
uniform float u_amp;
float height(vec2 uv) { return fbm(uv * u_scale) * u_res.y * 0.06 * u_amp; }
vec3 surfaceNormal(vec2 uv) {
  float e = 1.0 / u_res.y;
  float sx = (height(uv + vec2(e, 0.0)) - height(uv - vec2(e, 0.0))) * 0.5;
  float sy = (height(uv + vec2(0.0, e)) - height(uv - vec2(0.0, e))) * 0.5;
  return normalize(vec3(-sx, -sy, 1.0));
}
void main() {
  if (u_step < 0.5) {
    vec2 uv = gl_FragCoord.xy / u_res;
    o = vec4(uv.x, uv.y, 0.6, 1.0);
    return;
  }
  vec2 uv = gl_FragCoord.xy / u_res.y;
  if (u_step < 1.5) {
    float n = fbm(uv * u_scale);
    o = vec4(vec3(n * 0.6 + 0.5), 1.0);
    return;
  }
  vec3 N = surfaceNormal(uv);
  if (u_step < 2.5) {
    o = vec4(vec3(max(dot(N, u_sun), 0.0)), 1.0);
    return;
  }
  Cell g = voronoi(gl_FragCoord.xy / (3.0 * ${DPR.toFixed(2)}), 51u, 0.92);
  N = normalize(N + vec3(-g.to * 0.7, 0.0));
  vec3 sand = vec3(0.80, 0.62, 0.40) * (0.88 + 0.24 * g.rnd.x);
  vec3 sun = vec3(1.0, 0.86, 0.68) * max(dot(N, u_sun), 0.0);
  vec3 sky = vec3(0.30, 0.36, 0.46);
  o = vec4(pow(sand * (sun * 1.2 + sky * 0.5), vec3(1.0 / 2.2)), 1.0);
}`

  function demoFirst() {
    const root = $('#demo-first')
    if (!root) return
    const canvas = $('canvas.toy', root)
    const gl = getGL(canvas)
    if (!gl) return
    const prog = program(gl, FIRST_FS)
    const vals = sliders(root, { az: deg, el: deg })
    let step = 0
    let dirty = true
    const show = () => {
      $('[data-code]', root).textContent = FIRST[step].code
      highlight($('[data-code]', root))
      $('[data-file]', root).textContent = FIRST[step].file || 'fragment shader · ' + FIRST[step].title.split(' · ')[1].toLowerCase()
      const cap = root.nextElementSibling
      $('[data-cap-t]', cap).textContent = 'Experiment 1 · ' + FIRST[step].title
      $('[data-explain]', cap).innerHTML = FIRST[step].explain
      dirty = true
    }
    for (const b of $$('[data-step]', root)) {
      b.addEventListener('click', () => {
        step = +b.dataset.step
        $$('[data-step]', root).forEach((x) => x.classList.toggle('on', x === b))
        show()
        // step 4 swaps in the real engine (real.js listens for this)
        root.dispatchEvent(new CustomEvent('step', { detail: step }))
      })
    }
    root.addEventListener('change-u', () => (dirty = true))
    show()
    onScreen(canvas, () => {
      if (fit(canvas)) dirty = true
      if (!dirty || (step === 3 && REAL)) return // step 4 is real.js's canvas (on file://, a rough stand-in)
      dirty = false
      gl.viewport(0, 0, canvas.width, canvas.height)
      prog.use().set('u_res', canvas.width, canvas.height).set('u_scale', vals.scale).set('u_step', step).set('u_amp', step === 3 ? 0.3 : 1)
      prog.set('u_sun', ...sunVec(vals.az, vals.el))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    })
  }

  // ---- go ----------------------------------------------------------------------------------
  // The other experiments run the app's real engine (real.js, an ES module). Browsers won't load
  // modules from a file:// page, so opened straight from Finder, say how to see them.
  if (!REAL) {
    for (const d of $$('.demo[data-real]')) {
      const note = document.createElement('div')
      note.className = 'unsupported'
      note.innerHTML =
        'This experiment runs the app’s real engine, which a page opened as a file can’t load. In <code>sand-drawing</code>, run <code>npm run learn</code> and open <b>localhost:4173</b>.'
      $('.view', d).replaceWith(note)
      for (const c of $$('.controls', d)) c.style.display = 'none'
    }
  }
  try {
    demoFirst()
  } catch (e) {
    console.error(e)
  }
})()
