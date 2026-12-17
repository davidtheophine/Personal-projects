// Explainer kit: labs. A lab is a live WebGL2 fragment shader on a plate, with its controls and
// its own source code beside it. Every slider, layer chip and view button is a uniform, and each
// one can name the code lines it drives (tags), which light up while you use it.
//
//   KitLab.mount('#exp-layers', {
//     frag: '#badge-frag',                       // a selector for <script type="x-shader/x-fragment">, or the source
//     uniforms: { u_size: 0.6 },                 // fixed values for uniforms without a control
//     controls: [{ u: 'u_rim', label: 'Rim width', min: 0, max: 0.2, step: 0.005, value: 0.08, tags: ['rim'] }],
//     layers:   [{ u: 'u_rimOn', label: 'Rim', tags: ['rim'], mark: 'blue' }],     // 0/1 toggles; Option-click solos
//     views:    { u: 'u_view', options: [{ label: 'Final', value: 0 }, { label: 'Distance', value: 1, tags: ['shape'] }] },
//     steps:    [{ label: '1 · Position', frag: '#step1', enable: ['u_size'] }],   // each step its own shader
//     pointer:  { u: 'u_pointer', mode: 'drag', idle: (t) => [Math.cos(t), Math.sin(t)] },
//     split:    { u: 'u_split', value: 0.5, labels: ['Flat', 'Lit'] },             // a draggable before/after line
//     aspect: '16 / 10', hint: 'Drag to move the light', file: 'badge.frag', region: 'layers',
//   })
//
// The shader gets u_res (pixels) and u_time (seconds) for free. Labs only draw while on screen.
;(function () {
  'use strict'

  const DPR = Math.min(window.devicePixelRatio || 1, 2)
  const VERT = '#version 300 es\nin vec2 a;\nvoid main() { gl_Position = vec4(a, 0.0, 1.0); }'
  const h = (tag, cls, html) => {
    const el = document.createElement(tag)
    if (cls) el.className = cls
    if (html != null) el.innerHTML = html
    return el
  }
  const read = (x) => {
    if (!x) return ''
    if (/^#[\w-]+$/.test(x.trim())) {
      const el = document.querySelector(x.trim())
      if (!el) throw new Error('KitLab: no element ' + x)
      return el.textContent.trim()
    }
    return x.trim()
  }
  const decimals = (step) => (step < 1 ? (String(step).split('.')[1] || '').length : 0)

  function compile(gl, type, src) {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
    return s
  }

  function program(gl, fragSrc) {
    const p = gl.createProgram()
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERT))
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fragSrc))
    gl.bindAttribLocation(p, 0, 'a')
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
    const uniforms = []
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS)
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i)
      uniforms.push({ name: info.name, type: info.type, loc: gl.getUniformLocation(p, info.name) })
    }
    return { p, uniforms }
  }

  function mount(target, o) {
    const el = typeof target === 'string' ? document.querySelector(target) : target
    el.dataset.lab = ''
    const steps = o.steps || [{ frag: o.frag }]
    const controls = o.controls || []
    const layers = o.layers || []
    const state = Object.assign({}, o.uniforms)
    controls.forEach((c) => (state[c.u] = c.value))
    layers.forEach((l) => (state[l.u] = l.on === false ? 0 : 1))
    if (o.views) state[o.views.u] = o.views.options[o.views.start || 0].value
    if (o.split) state[o.split.u] = o.split.value ?? 0.5
    if (o.pointer) state[o.pointer.u] = o.pointer.start || [0.45, 0.55]
    let stepIndex = 0

    // ---- DOM ----
    const stage = h('div', 'stage')
    const view = h('div', 'view')
    if (o.aspect) view.style.setProperty('--aspect', o.aspect)
    const canvas = h('canvas')
    canvas.setAttribute('aria-label', o.label || 'Live shader')
    view.appendChild(canvas)
    stage.appendChild(view)
    let hint
    if (o.hint) { hint = h('div', 'hint', o.hint); view.appendChild(hint) }
    const ctl = h('div', 'controls')
    const bar = h('div', 'bar')
    const sliders = h('div', 'sliders')
    let pre = null

    // steps
    let stepSeg
    if (o.steps && o.steps.length > 1) {
      stepSeg = h('div', 'seg')
      steps.forEach((s, i) => {
        const b = h('button', i === 0 ? 'on' : '', s.label)
        b.type = 'button'
        b.addEventListener('click', () => setStep(i))
        stepSeg.appendChild(b)
      })
      bar.appendChild(stepSeg)
    }
    // views
    if (o.views) {
      const seg = h('div', 'seg')
      o.views.options.forEach((v, i) => {
        const b = h('button', i === (o.views.start || 0) ? 'on' : '', v.label)
        b.type = 'button'
        b.addEventListener('click', () => {
          state[o.views.u] = v.value
          seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b))
          flash(v.tags)
          dirty()
        })
        link(b, v.tags)
        seg.appendChild(b)
      })
      if (bar.children.length) bar.appendChild(h('span', 'sep'))
      bar.appendChild(seg)
    }
    // layers
    const chips = layers.map((l) => {
      const b = h('button', 'tog' + (state[l.u] ? ' on' : ''), l.label)
      b.type = 'button'
      if (l.mark) b.dataset.mark = l.mark
      b.title = 'Option-click to see this layer on its own'
      b.addEventListener('click', (e) => {
        if (e.altKey) {
          const solo = layers.every((x) => (x === l ? state[x.u] : !state[x.u]))
          layers.forEach((x) => (state[x.u] = solo ? 1 : x === l ? 1 : 0))
        } else state[l.u] = state[l.u] ? 0 : 1
        chips.forEach((c, i) => c.classList.toggle('on', !!state[layers[i].u]))
        flash(l.tags)
        dirty()
      })
      link(b, l.tags)
      return b
    })
    if (chips.length) {
      if (bar.children.length) bar.appendChild(h('span', 'sep'))
      chips.forEach((c) => bar.appendChild(c))
    }
    // sliders
    const rows = controls.map((c) => {
      const row = h('label', 'ctl')
      const fmt = c.format || ((v) => v.toFixed(decimals(c.step || 0.01)) + (c.unit || ''))
      row.innerHTML = `<span class="lab"><span>${c.label}</span><b></b></span>`
      const input = h('input')
      Object.assign(input, { type: 'range', min: c.min, max: c.max, step: c.step || 0.01, value: c.value })
      const out = row.querySelector('b')
      const show = () => (out.textContent = fmt(+input.value))
      input.addEventListener('input', () => {
        state[c.u] = +input.value
        show()
        flash(c.tags || [c.u.replace(/^u_/, '')])
        dirty()
      })
      link(row, c.tags || [c.u.replace(/^u_/, '')])
      show()
      row.appendChild(input)
      sliders.appendChild(row)
      return { c, row, input }
    })
    if (bar.children.length) ctl.appendChild(bar)
    if (rows.length) ctl.appendChild(sliders)
    if (ctl.children.length) stage.appendChild(ctl)

    // code
    let codeWrap
    if (o.code !== false) {
      codeWrap = h('div', 'codewrap')
      const card = h('div', 'code tall')
      card.innerHTML = `<div class="file"><span class="name"></span><span>${o.codeHint || 'Lines light up as you use a control'}</span></div>`
      pre = h('pre')
      card.appendChild(pre)
      codeWrap.appendChild(card)
    }

    const cap = el.querySelector(':scope > .cap')
    el.insertBefore(stage, cap)
    if (codeWrap) el.insertBefore(codeWrap, cap)

    // controls are built before the code panel, so look `pre` up when the event fires
    function link(node, tags) {
      if (!tags) return
      const on = () => pre && Kit.highlight(pre, tags)
      const off = () => pre && Kit.highlight(pre, null)
      node.addEventListener('pointerenter', on)
      node.addEventListener('focusin', on)
      node.addEventListener('pointerleave', off)
      node.addEventListener('focusout', off)
    }
    function flash(tags) {
      if (pre && tags) Kit.highlight(pre, tags)
    }

    // ---- split (before / after) ----
    let handle
    if (o.split) {
      handle = h('div', 'split-handle')
      view.appendChild(handle)
      const [a, b] = o.split.labels || ['Before', 'After']
      const ta = h('div', 'split-tag', a)
      const tb = h('div', 'split-tag', b)
      ta.style.left = '12px'
      tb.style.right = '12px'
      view.append(ta, tb)
    }
    const placeHandle = () => handle && (handle.style.left = state[o.split.u] * 100 + '%')
    placeHandle()

    // ---- pointer ----
    let idle = !!(o.pointer && o.pointer.idle)
    let dragging = false
    const toUV = (e) => {
      const r = canvas.getBoundingClientRect()
      return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2]
    }
    if (o.pointer || o.split) view.dataset.pointer = ''
    canvas.addEventListener('pointerdown', (e) => {
      dragging = true
      canvas.setPointerCapture(e.pointerId)
      move(e)
    })
    canvas.addEventListener('pointermove', (e) => {
      if (dragging || (o.pointer && o.pointer.mode === 'hover')) move(e)
    })
    canvas.addEventListener('pointerup', () => (dragging = false))
    canvas.addEventListener('pointerleave', () => {
      if (o.pointer && o.pointer.mode === 'hover' && o.pointer.idle) idle = true
    })
    canvas.addEventListener('dblclick', () => { if (o.pointer && o.pointer.idle) { idle = true; dirty() } })
    function move(e) {
      const [x, y] = toUV(e)
      if (o.split) {
        state[o.split.u] = Math.min(1, Math.max(0, (x + 1) / 2))
        placeHandle()
      } else if (o.pointer) {
        idle = false
        state[o.pointer.u] = [x, y]
      }
      if (hint) hint.classList.add('gone')
      dirty()
    }

    // ---- GL ----
    const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: o.preserve !== false })
    if (!gl) {
      view.appendChild(h('div', 'unsupported', 'This figure needs WebGL2, which this browser doesn’t offer.'))
      return null
    }
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    const programs = []
    let error = null
    function current() {
      if (!programs[stepIndex]) {
        const s = steps[stepIndex]
        try {
          programs[stepIndex] = program(gl, read(s.frag || o.frag))
          error = null
        } catch (err) {
          error = err
          console.error('KitLab shader error in', el.id || el, '\n' + err.message)
          const msg = view.querySelector('.unsupported') || view.appendChild(h('div', 'unsupported'))
          msg.textContent = 'Shader error: ' + err.message.split('\n')[0]
          return null
        }
      }
      return programs[stepIndex]
    }

    function setStep(i) {
      stepIndex = i
      const s = steps[i]
      if (stepSeg) stepSeg.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === i))
      Object.assign(state, s.uniforms || {})
      for (const r of rows) {
        const on = !s.enable || s.enable.includes(r.c.u)
        r.input.disabled = !on
        r.row.classList.toggle('off', !on)
      }
      chips.forEach((c, k) => {
        const on = !s.enable || s.enable.includes(layers[k].u)
        c.disabled = !on
        c.classList.toggle('off', !on)
      })
      if (pre) {
        Kit.renderCode(pre, read(s.code || s.frag || o.frag), s.region || o.region)
        codeWrap.querySelector('.name').textContent = s.file || o.file || 'fragment shader'
        pre.scrollTop = 0
      }
      el.querySelectorAll('.cap [data-step]').forEach((c) => c.classList.toggle('on', +c.dataset.step === i))
      dirty()
    }

    function resize() {
      const w = Math.max(1, Math.round(canvas.clientWidth * DPR))
      const hgt = Math.max(1, Math.round(canvas.clientHeight * DPR))
      if (canvas.width !== w || canvas.height !== hgt) {
        canvas.width = w
        canvas.height = hgt
        dirty()
      }
    }
    new ResizeObserver(resize).observe(canvas)

    const t0 = performance.now()
    function draw() {
      const prog = current()
      if (!prog) return
      const t = (performance.now() - t0) / 1000
      if (idle && o.pointer) state[o.pointer.u] = o.pointer.idle(t)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.useProgram(prog.p)
      for (const u of prog.uniforms) {
        let v = u.name === 'u_res' ? [canvas.width, canvas.height] : u.name === 'u_time' ? t : state[u.name]
        if (v == null) continue
        if (typeof v === 'boolean') v = v ? 1 : 0
        switch (u.type) {
          case gl.FLOAT: gl.uniform1f(u.loc, v); break
          case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break
          case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break
          case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v); break
          case gl.INT: case gl.BOOL: gl.uniform1i(u.loc, v); break
        }
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    // draw only while visible, and only when something changed or the figure is animated
    let visible = false
    let needs = true
    let raf = 0
    const animated = () => !!(o.animate || (idle && o.pointer && o.pointer.idle))
    function dirty() {
      needs = true
      if (visible && !raf) raf = requestAnimationFrame(tick)
    }
    function tick() {
      raf = 0
      if (!visible) return
      if (needs || animated()) {
        needs = false
        draw()
      }
      if (animated()) raf = requestAnimationFrame(tick)
    }
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible) dirty()
    }, { rootMargin: '200px' }).observe(el)

    setStep(0)
    resize()
    draw() // a first frame straight away, so the figure is never blank (and screenshots catch it)

    const api = {
      el, state, steps,
      set(u, v) { state[u] = v; dirty() },
      step: setStep,
      redraw: dirty,
      draw, // render now, even off screen (for exports and tests)
      canvas,
      get error() { return error },
    }
    el.lab = api
    return api
  }

  window.KitLab = { mount }
})()
