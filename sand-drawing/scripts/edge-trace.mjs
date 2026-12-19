// Dev: how smoothly does the water's edge move? Steps the sea by hand in the browser (fixed dt,
// the real swash shader) and reads the outer edge along the whole shore every step, then reports
// snaps (the edge changing speed abruptly from one frame to the next) and pops (jumping), plus
// how far the idle laps reach.
//
//   node scripts/edge-trace.mjs [--url "http://localhost:8099/?preset=golden"] [--seconds 60]
//
// Scenarios: laps (the idle sea), wash (a full wash from rest), pull (pull the sea down and let
// go past the commit point), drain (a short pull released early).
import puppeteer from 'puppeteer-core'

const args = process.argv.slice(2)
const opt = (name, dflt) => {
  const i = args.indexOf('--' + name)
  return i < 0 || args[i + 1] === undefined ? dflt : args[i + 1]
}
const url = opt('url', 'http://localhost:8099/')
const seconds = Number(opt('seconds', 60))
const only = opt('only', '')

const browser = await puppeteer.launch({
  headless: true,
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  userDataDir: '/tmp/sand-pptr-edge',
  protocolTimeout: 600000,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--no-first-run', '--hide-scrollbars'],
})

// what a trace says about smoothness: per step, d1 = how far the edge moved, d2 = how much
// that changed from the step before (a speed change of 60 pt/s within one 60 Hz frame is 1 pt)
function analyse({ edges, cols, steps, dt, seaY }) {
  const SNAP = 1.0 // pt of d2: the edge changed speed by 60 pt/s in one frame
  let snaps = 0
  let pops = 0
  let maxD2 = 0
  let maxD1 = 0
  const d2s = []
  let reachSum = 0
  let reachMax = 0
  for (let c = 0; c < cols; c++) {
    for (let i = 2; i < steps; i++) {
      const y0 = edges[(i - 2) * cols + c]
      const y1 = edges[(i - 1) * cols + c]
      const y2 = edges[i * cols + c]
      const d1 = Math.abs(y2 - y1)
      const d2 = Math.abs(y2 - 2 * y1 + y0)
      if (d2 > SNAP) snaps++
      if (d1 > 8 && d2 > 4) pops++
      maxD2 = Math.max(maxD2, d2)
      maxD1 = Math.max(maxD1, d1)
      if (i % 3 === 0) d2s.push(d2)
      reachSum += y2 - seaY
      reachMax = Math.max(reachMax, y2 - seaY)
    }
  }
  d2s.sort((a, b) => a - b)
  const perMin = (n) => +((n / cols / ((steps * dt) / 60)) || 0).toFixed(2)
  return {
    snapsPerColPerMin: perMin(snaps),
    popsPerColPerMin: perMin(pops),
    d2p99: +d2s[Math.floor(d2s.length * 0.99)].toFixed(3),
    d2max: +maxD2.toFixed(2),
    d1max: +maxD1.toFixed(1),
    reachMean: +(reachSum / cols / (steps - 2)).toFixed(1),
    reachMax: +reachMax.toFixed(1),
  }
}

// the worst few jolts: when (step), where (column) and what the sea was doing
function worst({ edges, cols, steps, phases }) {
  const list = []
  for (let i = 2; i < steps; i++) {
    for (let c = 0; c < cols; c++) {
      const y0 = edges[(i - 2) * cols + c]
      const y1 = edges[(i - 1) * cols + c]
      const y2 = edges[i * cols + c]
      list.push({ i, c, d2: +Math.abs(y2 - 2 * y1 + y0).toFixed(2), y: [y0, y1, y2].map((v) => +v.toFixed(1)), phase: phases[i] })
    }
  }
  list.sort((a, b) => b.d2 - a.d2)
  const seen = new Set()
  const out = []
  for (const w of list) {
    if (seen.has(w.i)) continue
    seen.add(w.i)
    out.push(w)
    if (out.length >= 4) break
  }
  return out
}

// what the sea was doing at each snap (0 idle, 1 held, 2 a wash running up, 4 washing back)
function attribute({ edges, cols, steps, phases }) {
  const by = {}
  for (let i = 2; i < steps; i++) {
    for (let c = 0; c < cols; c++) {
      const d2 = Math.abs(edges[i * cols + c] - 2 * edges[(i - 1) * cols + c] + edges[(i - 2) * cols + c])
      if (d2 > 1.0) by[phases[i]] = (by[phases[i]] || 0) + 1
    }
  }
  return by
}

try {
  const page = await browser.newPage()
  await page.setViewport({ width: 402, height: 874, deviceScaleFactor: 1 })
  await page.goto(url, { waitUntil: 'load', timeout: 120000 })
  await page.waitForFunction(() => window.__sand && window.__sand.engine && window.__sand.engine.frameCount > 2, {
    timeout: 120000,
    polling: 500,
  })
  const scenarios = {
    laps: { steps: Math.round(seconds * 60), script: null },
    wash: { steps: 8 * 60, script: 'wash' },
    pull: { steps: 8 * 60, script: 'pull' },
    drain: { steps: 6 * 60, script: 'drain' },
  }
  const out = {}
  for (const [name, sc] of Object.entries(scenarios)) {
    if (only && only !== name) continue
    const trace = await page.evaluate(
      ({ steps, kind }) => {
        const e = window.__sand.engine
        const scripts = {
          wash: (w, i) => i === 30 && w.trigger(),
          pull: (w, i) => {
            if (i === 30) w.pullStart(200, 120)
            if (i > 30 && i <= 90) w.pullMove(200, 120 + (i - 30) * 8)
            if (i === 100) w.pullEnd(0)
          },
          drain: (w, i) => {
            if (i === 30) w.pullStart(200, 120)
            if (i > 30 && i <= 60) w.pullMove(200, 120 + (i - 30) * 3)
            if (i === 75) w.pullEnd(0)
          },
        }
        // start from a calm sea
        e.wave.reset()
        const r = e.traceEdges({ steps, dt: 1 / 60, cols: 134, script: kind ? scripts[kind] : null })
        return { edges: Array.from(r.edges), cols: r.cols, steps: r.steps, dt: r.dt, seaY: r.seaY, phases: r.phases }
      },
      { steps: sc.steps, kind: sc.script },
    )
    out[name] = analyse(trace)
    console.log(name.padEnd(6), JSON.stringify(out[name]))
    if (args.includes('--why')) console.log('       snaps by moment:', JSON.stringify(attribute(trace)))
    if (args.includes('--where')) console.log('       worst:', JSON.stringify(worst(trace)))
  }
} finally {
  await browser.close()
}
