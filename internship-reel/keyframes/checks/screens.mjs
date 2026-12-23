#!/usr/bin/env node
// Every screen of every version (and each twin and canvas), as the frame shows it, one screenshot each: what to look at before
// showing the prototype to anyone. It isn't a test of the frame (smoke.mjs and desktop.mjs are); it fails only when a
// screen doesn't draw: a page error, or nothing on the phone or in the window.
//
// Usage: npm run check (it builds first), or alone after a build: node checks/screens.mjs [version id …]. Screenshots
// go to a folder in the temp dir, which it prints.
import path from "node:path"
import { launch, serveDist, shotsDir } from "./lib.mjs"

const only = process.argv.slice(2)
const OUT = shotsDir("screens")
const served = await serveDist()
const browser = await launch()
const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage()
const errors = []
page.on("pageerror", (e) => errors.push(e.message))

await page.goto(served.base)
await page.waitForSelector(".frame-panel")
const P = await page.evaluate(() => window.__prototype)
const every = P.versions.flatMap((v) => [v, v.twin, v.canvas].filter(Boolean))
const versions = every.filter((v) => !only.length || only.includes(v.id))
if (only.length && !versions.length) {
  console.error(`No version ${only.join(", ")}: the versions are ${every.map((v) => v.id).join(", ")}`)
  process.exit(1)
}

const blank = []
let n = 0
for (const v of versions) {
  for (const id of v.screens) {
    const name = `${String(++n).padStart(2, "0")}-${v.id}-${id}`
    // a fresh load each time: a hash alone wouldn't start the screen afresh
    await page.goto("about:blank")
    await page.goto(`${served.base}?tab=${encodeURIComponent(v.id)}#${encodeURIComponent(id)}`)
    const drawn =
      v.device === "desktop"
        ? () => !!document.querySelector(".browser-page")?.contentDocument?.querySelector("[data-proto-screen] *")
        : () => !!document.querySelector(".phone *") // the phone holds only what the screen draws
    try {
      await page.waitForFunction(drawn, null, { timeout: 8000 })
    } catch {
      blank.push(name)
    }
    await page.waitForTimeout(500)
    await page.screenshot({ path: path.join(OUT, `${name}.png`) })
  }
}

await browser.close()
served.close()
console.log(`${n} screens, one screenshot each: ${OUT}`)
if (blank.length) console.log(`Nothing drew on:\n- ${blank.join("\n- ")}`)
if (errors.length) console.log(`Page errors:\n- ${[...new Set(errors)].join("\n- ")}`)
process.exit(blank.length || errors.length ? 1 : 0)
