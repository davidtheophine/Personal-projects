// The diagrams, drawn into their boxes: nodes are HTML (so the type is the page's), wires are one SVG behind them
const NS = "http://www.w3.org/2000/svg"
function box(id) {
  const b = document.getElementById(id)
  const svg = document.createElementNS(NS, "svg")
  svg.setAttribute("class", "wires")
  svg.innerHTML = `<defs>
    <marker id="ah-${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse">
      <path d="M1 1 L9 5 L1 9" fill="none" stroke="rgba(0,0,0,.45)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></marker>
    <marker id="aw-${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse">
      <path d="M1 1 L9 5 L1 9" fill="none" stroke="#c9a443" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></marker>
  </defs>`
  b.appendChild(svg)
  return {
    el: b,
    node(text, cls, x, y, w, sub) {
      const n = document.createElement("div")
      n.className = `node ${cls}${sub ? " tall" : ""}`
      n.style.left = x + "px"
      n.style.top = y + "px"
      n.style.width = w + "px"
      n.innerHTML = sub ? `${text}<small>${sub}</small>` : text
      b.appendChild(n)
      return n
    },
    wire(d, { arrow = true, cls = "", start = false } = {}) {
      const p = document.createElementNS(NS, "path")
      p.setAttribute("d", d)
      if (cls) p.setAttribute("class", cls)
      const m = cls.includes("warn") ? `url(#aw-${id})` : `url(#ah-${id})`
      if (arrow) p.setAttribute("marker-end", m)
      if (start) p.setAttribute("marker-start", m)
      svg.appendChild(p)
    },
    label(text, x, y, style = "") {
      const l = document.createElement("div")
      l.className = "flowlabel"
      l.style.cssText = `left:${x}px;top:${y}px;${style}`
      l.textContent = text
      b.appendChild(l)
    },
    head(text, x, y) {
      const l = document.createElement("div")
      l.className = "label"
      l.style.cssText = `position:absolute;left:${x}px;top:${y}px`
      l.innerHTML = text
      b.appendChild(l)
    },
  }
}

// ---------- the business flywheel: one ring, five even stops, chevrons halfway between ----------
{
  const b = box("flywheel")
  const svg = b.el.querySelector("svg")
  const cx = 400, cy = 330, r = 180
  const steps = [
    ["Brew", "any coffee, by taste"],
    ["Rate the cup", "one slide"],
    ["Your taste, sharper", "every rating adds up"],
    ["Ondo recommends", "the same, or a neighbour"],
    ["Reorder beans", "when they run low"],
  ]
  const rad = (d) => (d * Math.PI) / 180
  const put = (tag, attrs) => {
    const e = document.createElementNS(NS, tag)
    for (const k in attrs) e.setAttribute(k, attrs[k])
    svg.appendChild(e)
    return e
  }
  put("circle", { cx, cy, r, fill: "none", stroke: "rgba(0,0,0,.16)", "stroke-width": 2 })
  // chevrons at the midpoints, turned along the ring, clockwise
  for (let i = 0; i < 5; i++) {
    const d = -90 + 36 + i * 72, x = cx + r * Math.cos(rad(d)), y = cy + r * Math.sin(rad(d))
    put("path", { d: "M-5 -9 L5 0 L-5 9", transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${d + 90})`,
      fill: "none", stroke: "rgba(0,0,0,.5)", "stroke-width": 2.2, "stroke-linecap": "round", "stroke-linejoin": "round" })
  }
  steps.forEach(([t, sub], i) => {
    const d = -90 + i * 72, c = Math.cos(rad(d)), sn = Math.sin(rad(d))
    const x = cx + r * c, y = cy + r * sn
    put("circle", i === 0 ? { cx: x, cy: y, r: 11, fill: "#0a0a0a" } : { cx: x, cy: y, r: 8, fill: "#fff", stroke: "#0a0a0a", "stroke-width": 3 })
    const l = document.createElement("div")
    const gap = 30
    const lx = cx + (r + gap) * c, ly = cy + (r + gap) * sn
    let css = "position:absolute;width:220px;"
    if (Math.abs(c) < 0.2) css += `left:${lx - 110}px;top:${ly}px;transform:translateY(-100%);text-align:center;`
    else if (c > 0) css += `left:${lx}px;top:${ly}px;transform:translateY(-50%);text-align:left;`
    else css += `left:${lx - 220}px;top:${ly}px;transform:translateY(-50%);text-align:right;`
    l.style.cssText = css
    l.innerHTML = `<p class="h3" style="font-size:24px;line-height:30px">${t}</p><p class="small" style="margin-top:2px">${sub}</p>`
    b.el.appendChild(l)
  })
  const c = document.createElement("p")
  c.className = "small"
  c.style.cssText = `position:absolute;left:${cx - 110}px;top:${cy}px;width:220px;text-align:center;transform:translateY(-50%)`
  c.innerHTML = "<b>Each rating</b> makes the next recommendation more likely to land."
  b.el.appendChild(c)
}

// ---------- the core loop ----------
{
  const b = box("flow")
  const Y = 250, C = Y + 26
  const main = [
    ["Open Ondo", 0, 170],
    ["Home: your order", 230, 250],
    ["Brew", 540, 120],
    ["Brewing", 720, 170],
    ["Ready to pour", 950, 200],
    ["How was it?", 1210, 200],
    ["Next time", 1470, 226],
  ]
  main.forEach(([t, x, w], i) => b.node(t, i === 0 ? "alt" : "main", x, Y, w))
  for (let i = 0; i < main.length - 1; i++) b.wire(`M${main[i][1] + main[i][2] + 6} ${C} L${main[i + 1][1] - 8} ${C}`)

  // above: change a word; schedule
  b.node("Change a word", "alt", 110, 50, 320, "cups · drink · coffee · when, on a wheel")
  b.wire(`M290 ${Y - 6} L290 128`)
  b.wire(`M350 128 L350 ${Y - 8}`)
  b.node("Schedule", "alt", 560, 64, 160)
  b.wire(`M452 ${Y - 6} C452 150 500 90 552 90`)
  b.label("a time is set", 478, 158)
  b.node("Scheduled", "alt", 780, 50, 230, "Cancel  |  Brew")
  b.wire(`M726 90 L772 90`)
  b.wire(`M895 128 C895 190 805 190 805 ${Y - 8}`)
  b.label("brews on its own at that time", 905, 184)
  b.node("Lock screen", "alt", 1150, 50, 320, "a Live Activity, then a ready notification")
  b.wire(`M1310 128 L1310 ${Y - 8}`, { cls: "dash" })
  b.label("the notification opens it", 1322, 184)

  // below: blocked, with its fix
  b.node("Needs water", "warn", 470, 420, 210, "Brew says why")
  b.wire(`M590 ${Y + 58} L590 412`, { cls: "warn" })
  b.node("Fill the tank", "alt", 740, 420, 200, "the fix is the main action")
  b.wire(`M686 450 L732 450`, { cls: "warn" })
  b.wire(`M840 414 C840 360 632 372 632 ${Y + 60}`)

  // skip, and the loop back to Home
  b.wire(`M1050 ${Y + 58} L1050 548`, { cls: "dash", arrow: false })
  b.label("Done skips it", 1062, 470)
  b.wire(`M1583 ${Y + 58} L1583 548 L300 548 L300 ${Y + 60}`)
  b.label("Next time, your order is already set, and the cup comes closer", 316, 562)
}

// ---------- the app map ----------
{
  const b = box("appmap")
  b.head("First run <span>· once</span>", 0, 0)
  b.head("Home", 320, 0)
  b.head("The menu <span>· and what each page holds</span>", 640, 0)
  const first = ["Hello", "Bring it close", "Connect", "Fill the tank", "Fill the hopper", "First coffee"]
  first.forEach((t, i) => {
    b.node(t, "alt", 0, 48 + i * 92, 220)
    if (i) b.wire(`M110 ${48 + (i - 1) * 92 + 58} L110 ${48 + i * 92 - 8}`)
  })
  b.node("Home", "main", 320, 262, 240, "your order · the circles · Brew")
  b.wire(`M226 534 C282 534 270 302 312 302`)
  const items = [
    ["Coffees", "In the machine · Library · A coffee · Tune the taste · Scan a bag"],
    ["Your brews", "Routines · Recent brews and how they tasted"],
    ["Care", "Water · Beans · Descale"],
    ["What the taste means", "The key: shape, colour, depth"],
    ["Settings", "Name · Alerts · Keep warm · Sounds · Forget this machine"],
  ]
  items.forEach(([t, pages], i) => {
    const y = 48 + i * 104
    b.node(t, "alt left", 640, y, 440, pages)
    b.wire(`M566 302 C600 302 600 ${y + 36} 632 ${y + 36}`)
  })
  b.node("Lock screen", "alt left", 640, 572, 440, "Live Activity · Dynamic Island · Ready, then How was it?")
  b.wire(`M440 ${262 + 80} C440 560 600 608 632 608`, { cls: "dash" })
  b.label("outside the app, while it brews", 452, 548)
}

// ---------- Home, annotated ----------
{
  const host = document.getElementById("home-ann")
  if (host) {
    const W = 380, inset = (W * 36) / 1072, s = (W - 2 * inset) / 402
    const notes = [
      [35, 82, "<b>The menu</b>Every page, one tap away."],
      [210, 330, "<b>The machine itself</b>The one thing worth looking at, on the pale sheet."],
      [356, 552, "<b>Three circles</b>Water, coffee and milk per cup: always the value and its unit."],
      [386, 738, "<b>The order, in one line</b>White words change. The clock sets a time."],
      [330, 826, "<b>One main action</b>Brew becomes the fix when something's missing."],
    ]
    for (const [x, y, html] of notes) {
      const px = inset + x * s, py = inset + y * s
      const a = document.createElement("div")
      a.className = "ann"
      a.style.left = px - 6 + "px"
      a.style.top = py + "px"
      a.style.transform = "translateY(-50%)"
      a.innerHTML = `<span class="dot"></span><span class="ln" style="width:${W + 80 - px}px"></span><span class="tx cap">${html}</span>`
      host.appendChild(a)
    }
  }
}
