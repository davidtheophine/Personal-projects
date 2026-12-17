// Explainer kit: the page. Code colouring with taggable lines, annotations over figures and the
// headlines (the sections, as ticks in the left margin). Plain script, no build: works from Magic, Vercel or any static host.
// Labs (live canvases with controls) live in lab.js and use Kit.renderCode from here.
;(function () {
  'use strict'

  const $ = (s, el = document) => el.querySelector(s)
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s))
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

  // ---- code ---------------------------------------------------------------------------------
  // GLSL, JS and Swift-ish keywords are enough for explainers; add words as projects need them.
  const KEY = new Set('uniform in out inout const return if else for while break continue struct export import from function let var new class extends true false null undefined async await precision highp mediump lowp discard default switch case'.split(' '))
  const TYPE = new Set('float int uint bool void vec2 vec3 vec4 ivec2 ivec3 uvec2 bvec2 mat2 mat3 mat4 sampler2D half half3 half4 float2 float3 float4 number string boolean'.split(' '))
  const TOKEN = /(\/\/[^\n]*|#[a-z]+[^\n]*)|("[^"\n]*"|'[^'\n]*'|`[^`]*`)|\b(\d+\.?\d*(?:[eE][-+]?\d+)?u?)\b|\b([A-Za-z_]\w*)\b/g

  function colour(line) {
    let out = ''
    let last = 0
    let m
    TOKEN.lastIndex = 0
    while ((m = TOKEN.exec(line))) {
      out += esc(line.slice(last, m.index))
      const [t, c, s, n, w] = m
      if (c) out += `<span class="tok-c">${esc(c)}</span>`
      else if (s) out += `<span class="tok-s">${esc(s)}</span>`
      else if (n) out += `<span class="tok-n">${n}</span>`
      else if (KEY.has(w)) out += `<span class="tok-k">${w}</span>`
      else if (TYPE.has(w)) out += `<span class="tok-t">${w}</span>`
      else out += esc(t)
      last = TOKEN.lastIndex
    }
    return out + esc(line.slice(last))
  }

  // Lines can carry tags: `float d = sdPoly(p);  // the shape  @shape @size`.
  // Tags are stripped from what's shown and kept on the line, so a control tagged `size`
  // can light up every line that uses it. A comment left empty by stripping is removed too.
  const TAGS = /\s+@([\w-]+)/g
  function parseLine(raw) {
    const tags = []
    const text = raw.replace(TAGS, (_, t) => (tags.push(t), '')).replace(/\s*\/\/\s*$/, '')
    return { text, tags }
  }

  // Render source into a <pre><code>, one .ln per line. `region` keeps only the lines between
  // `// #region name` and `// #endregion`, so a figure can show the part that matters.
  function renderCode(pre, src, region) {
    let lines = src.replace(/^\n+|\s+$/g, '').split('\n')
    if (region) {
      const a = lines.findIndex((l) => l.includes('#region ' + region))
      const b = lines.findIndex((l, i) => i > a && l.includes('#endregion'))
      if (a >= 0) lines = lines.slice(a + 1, b > a ? b : undefined)
    }
    lines = lines.filter((l) => !/#(end)?region/.test(l))
    const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length))
    let code = pre.querySelector('code')
    // a pre holding its source as text gets a code of its own in place of that text (it was read above)
    if (!code) { pre.textContent = ''; code = document.createElement('code'); pre.appendChild(code) }
    code.innerHTML = lines
      .map((l) => {
        const { text, tags } = parseLine(l.slice(indent))
        return `<span class="ln"${tags.length ? ` data-tags="${tags.join(' ')}"` : ''}>${colour(text) || ' '}</span>`
      })
      .join('')
  }

  // Light up the lines carrying any of `tags` and scroll them into view inside the panel only
  // (never the page: the reader's place stays put).
  function highlight(pre, tags) {
    const lines = $$('.ln', pre)
    let first = null
    for (const ln of lines) {
      const t = (ln.dataset.tags || '').split(' ')
      const on = !!tags && tags.some((x) => t.includes(x))
      ln.classList.toggle('hl', on)
      if (on && !first) first = ln
    }
    if (first && pre.scrollHeight > pre.clientHeight) {
      const top = first.offsetTop - pre.clientHeight / 3
      pre.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
    }
  }

  // Static code blocks: <pre data-src="#id"> pulls from a <script type="text/plain" id>, or the
  // pre's own text is used. data-region picks a region.
  function initCode() {
    for (const pre of $$('.code pre')) {
      if (pre.closest('[data-lab]')) continue
      const ref = pre.dataset.src
      const src = ref ? ($(ref) || {}).textContent || '' : pre.textContent
      renderCode(pre, src, pre.dataset.region)
    }
  }

  // ---- annotations --------------------------------------------------------------------------
  // <div class="ann" data-x data-y data-lx data-ly data-side="r|l"><div class="label">..</div></div>
  // x/y is the dot, lx/ly where the pill sits, all as % of the frame. side says which end of the
  // pill the leader meets.
  function initAnnotations() {
    const frames = $$('.frame').filter((f) => $('.ann', f))
    const layout = () => {
      for (const frame of frames) {
        const W = frame.clientWidth
        const H = frame.clientHeight
        for (const a of $$('.ann', frame)) {
          const label = $('.label', a)
          let dot = $('.dot', a)
          let leader = $('.leader', a)
          if (!dot) { dot = document.createElement('i'); dot.className = 'dot'; a.appendChild(dot) }
          if (!leader) { leader = document.createElement('i'); leader.className = 'leader'; a.prepend(leader) }
          const x = (+a.dataset.x / 100) * W
          const y = (+a.dataset.y / 100) * H
          const lx = (+a.dataset.lx / 100) * W
          const ly = (+a.dataset.ly / 100) * H
          const lw = label.offsetWidth
          const lh = label.offsetHeight
          const right = (a.dataset.side || 'r') === 'r'
          label.style.left = (right ? lx : lx - lw) + 'px'
          label.style.top = ly - lh / 2 + 'px'
          dot.style.left = x + 'px'
          dot.style.top = y + 'px'
          const ex = right ? lx + lw : lx
          const dx = x - ex
          const dy = y - ly
          leader.style.left = ex + 'px'
          leader.style.top = ly + 'px'
          leader.style.width = Math.hypot(dx, dy) + 'px'
          leader.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`
        }
      }
    }
    layout()
    window.addEventListener('resize', layout)
    if (document.fonts) document.fonts.ready.then(layout)
    return layout
  }

  // ---- headlines ---------------------------------------------------------------------------
  // The page's sections as a list in the left margin, after the taste principles pages: short ticks
  // that unfold into the headlines on hover (that part is pure CSS). One per section with a
  // data-title (or an h2). The current one is the last whose heading has passed 32% of the window.
  const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  function initHeadlines() {
    const sections = $$('main section').filter((s) => s.dataset.title || $('h2', s))
    if (sections.length < 3 || document.body.dataset.headlines === 'off') return
    const nav = document.createElement('nav')
    nav.className = 'headlines'
    nav.setAttribute('aria-label', 'On this page')
    const ol = document.createElement('ol')
    const marks = sections.map((s, i) => {
      const title = s.dataset.title || $('h2', s).textContent.trim()
      if (!s.id) s.id = slug(title)
      const li = document.createElement('li')
      li.style.setProperty('--index', i)
      li.innerHTML = `<a href="#${s.id}"><span class="headline"></span></a>`
      li.querySelector('.headline').textContent = title
      ol.appendChild(li)
      return $('.eyebrow, h2', s) || s
    })
    nav.appendChild(ol)
    document.body.appendChild(nav)
    const links = $$('a', ol)
    let current = -1
    const follow = () => {
      const line = window.innerHeight * 0.32
      let i = -1
      marks.forEach((m, k) => { if (m.getBoundingClientRect().top <= line) i = k })
      i = Math.max(0, i)
      if (i === current) return
      current = i
      links.forEach((a, k) => (k === i ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current')))
    }
    let queued = false
    const onScroll = () => {
      if (queued) return
      queued = true
      requestAnimationFrame(() => { queued = false; follow() })
    }
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    follow()
  }

  // ---- generic segmented controls (outside labs): data-seg on a .seg, data-for on panes -----
  function initSegs() {
    for (const seg of $$('.seg[data-seg]')) {
      if (seg.closest('[data-lab]')) continue
      const group = seg.dataset.seg
      const panes = $$(`[data-pane^="${group}:"]`)
      const show = (v) => {
        $$('button', seg).forEach((b) => b.classList.toggle('on', b.value === v))
        panes.forEach((p) => (p.hidden = p.dataset.pane !== `${group}:${v}`))
      }
      seg.addEventListener('click', (e) => e.target.closest('button') && show(e.target.closest('button').value))
      show(($('button.on', seg) || $('button', seg)).value)
    }
  }

  window.Kit = { $, $$, renderCode, highlight, colour, parseLine, initAnnotations }

  const boot = () => {
    initCode()
    initSegs()
    Kit.layoutAnnotations = initAnnotations()
    initHeadlines()
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot)
  else boot()
})()
