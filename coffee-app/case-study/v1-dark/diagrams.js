// The diagrams, drawn into their boxes: nodes are HTML (so the type is the page's), wires are one SVG behind them
const NS = "http://www.w3.org/2000/svg"
function box(id) {
  const b = document.getElementById(id)
  const svg = document.createElementNS(NS, "svg")
  svg.setAttribute("class", "wires")
  svg.innerHTML = `<defs>
    <marker id="ah-${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse">
      <path d="M1 1 L9 5 L1 9" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></marker>
    <marker id="aw-${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse">
      <path d="M1 1 L9 5 L1 9" fill="none" stroke="rgba(239,209,134,.8)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></marker>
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

// ---------- the business flywheel ----------
{
  const b = box("flywheel")
  const cx = 320, cy = 300, r = 228
  const steps = [
    ["Brew", "any coffee, by taste"],
    ["Rate the cup", "one slide"],
    ["Your taste, sharper", "every mark adds up"],
    ["Ondo recommends", "the same, or a neighbour"],
    ["Reorder beans", "when they run low"],
  ]
  const W = 236
  steps.forEach(([t, s], i) => {
    const a = (-90 + i * 72) * (Math.PI / 180)
    const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a)
    b.node(t, i === 0 ? "main" : "alt", x - W / 2, y - 37, W, s)
  })
  // arcs between neighbours, clear of the nodes
  for (let i = 0; i < 5; i++) {
    const a0 = (-90 + i * 72 + 25) * (Math.PI / 180), a1 = (-90 + (i + 1) * 72 - 25) * (Math.PI / 180)
    const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0), x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1)
    b.wire(`M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`)
  }
  const c = document.createElement("p")
  c.className = "small"
  c.style.cssText = "position:absolute;left:200px;top:296px;width:240px;text-align:center"
  c.innerHTML = "<b>Each rating</b> makes the next recommendation more likely to land."
  b.el.appendChild(c)
}

// ---------- the positioning map ----------
{
  const b = box("map")
  const L = 90, T = 30, W = 590, H = 520, mx = L + W / 2, my = T + H / 2
  b.wire(`M${L} ${my} L${L + W} ${my}`, { arrow: true, start: true })
  b.wire(`M${mx} ${T} L${mx} ${T + H}`, { arrow: true, start: true })
  b.label("You set the recipe", L - 4, my + 14)
  b.label("The machine sets it", L + W - 150, my + 14)
  b.label("Any bag", mx + 14, T - 4)
  b.label("Only its own beans", mx + 14, T + H - 18)
  const pts = [
    ["Beanconqueror", 0.08, 0.1],
    ["De'Longhi, Jura", 0.26, 0.2],
    ["Breville + Beanz", 0.36, 0.36],
    ["Fellow + Drops", 0.68, 0.6],
    ["xBloom", 0.8, 0.8],
    ["Nespresso Vertuo", 0.9, 0.93],
  ]
  for (const [t, fx, fy] of pts) {
    const x = L + fx * W, y = T + fy * H
    const d = document.createElement("div")
    d.style.cssText = `position:absolute;left:${x - 8}px;top:${y - 8}px;width:16px;height:16px;border-radius:50%;box-shadow:inset 0 0 0 2px rgba(255,255,255,.45)`
    b.el.appendChild(d)
    b.label(t, x + 16, y - 10, fx > 0.75 ? "transform:translateX(calc(-100% - 32px))" : "")
  }
  const ox = L + 0.9 * W, oy = T + 0.1 * H
  const o = document.createElement("div")
  o.style.cssText = `position:absolute;left:${ox - 12}px;top:${oy - 12}px;width:24px;height:24px;border-radius:50%;background:#fff`
  b.el.appendChild(o)
  b.label("Ondo", ox - 80, oy - 11, "color:#fff;font-size:19px;font-weight:500")
}

// ---------- the core loop ----------
{
  const b = box("flow")
  const Y = 250, C = Y + 26
  const main = [
    ["Open Ondo", 0, 170],
    ["Home: the sentence", 230, 250],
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
  b.label("Next time, the sentence is already set, and the cup comes closer", 316, 562)
}

// ---------- the app map ----------
{
  const b = box("appmap")
  b.head("<b>First run</b> · once", 0, 0)
  b.head("<b>Home</b>", 360, 0)
  b.head("<b>The menu</b>", 760, 0)
  b.head("<b>What each page holds</b>", 1130, 0)
  const first = ["Hello", "Bring it close", "Connect", "Fill the tank", "Fill the hopper", "First coffee"]
  first.forEach((t, i) => {
    b.node(t, "alt", 0, 48 + i * 92, 250)
    if (i) b.wire(`M125 ${48 + (i - 1) * 92 + 58} L125 ${48 + i * 92 - 8}`)
  })
  b.node("Home", "main", 360, 250, 280, "the sentence · the circles · Brew")
  b.wire(`M256 534 C312 534 300 290 352 290`)
  const items = [
    ["Coffees", "In the machine · Library · A coffee · Tune the taste · Scan a bag"],
    ["Your brews", "Routines · Recent brews and how they tasted"],
    ["Care", "Water · Beans · Descale"],
    ["What the taste means", "The key: shape, colour, depth"],
    ["Settings", "Name · Alerts · Keep warm · Sounds · Forget this machine"],
  ]
  items.forEach(([t, pages], i) => {
    const y = 48 + i * 110
    b.node(t, "alt", 760, y, 260)
    b.node(pages, "ghost", 1130, y, 566)
    b.wire(`M646 290 C700 290 700 ${y + 26} 752 ${y + 26}`)
    b.wire(`M1026 ${y + 26} L1122 ${y + 26}`)
  })
  b.label("the menu, top left", 652, 256)
  b.node("Lock screen", "alt", 760, 588, 260)
  b.node("Live Activity · Dynamic Island · Ready, then How was it?", "ghost", 1130, 588, 566)
  b.wire(`M500 ${250 + 80} C500 560 700 614 752 614`, { cls: "dash" })
  b.wire(`M1026 614 L1122 614`, { cls: "dash" })
  b.label("outside the app, while it brews", 520, 560)
}

// ---------- Home, annotated ----------
{
  const host = document.getElementById("home-ann")
  const s = 290 / 402
  const notes = [
    [35, 82, "<b>The menu</b>Every page, one tap away."],
    [210, 330, "<b>The machine itself</b>The one thing worth looking at, on the pale sheet."],
    [356, 552, "<b>Three circles</b>Water, coffee and milk per cup: always the value and its unit."],
    [386, 738, "<b>The order, in one line</b>White words change. The clock sets a time."],
    [330, 826, "<b>One main action</b>Brew becomes the fix when something's missing."],
  ]
  for (const [x, y, html] of notes) {
    const px = x * s, py = y * s
    const a = document.createElement("div")
    a.className = "ann"
    a.style.left = px - 5 + "px"
    a.style.top = py + "px"
    a.style.transform = "translateY(-50%)"
    a.innerHTML = `<span class="dot"></span><span class="ln" style="width:${360 - px}px"></span><span class="tx cap" style="margin-top:-2px">${html}</span>`
    host.appendChild(a)
  }
}
