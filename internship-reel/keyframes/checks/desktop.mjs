#!/usr/bin/env node
// A desktop version, end to end on the built prototype (dist/) in headless Chrome: the app loads in the browser window
// on its screen's route; the sidebar sends it to another screen; moving around inside the app marks the screen it
// reached; the pills reach the app, and the chrome's light or dark its <html>; Screen only and full screen (its
// controls waking over the page, Esc in it); a comment pinned inside the page, which stays with its screen; the canvas,
// if it has iterations; and its twin, if it has one. It reads the prototype off the page (window.__prototype) and
// checks its first desktop version (a tab's, or else a round's canvas), so it runs on any prototype made from the
// harness that has one.
//
// Usage: npm run check (it builds first), or alone after a build: node checks/desktop.mjs. Screenshots go to a folder
// in the temp dir, which it prints.
import path from "node:path"
import { checkRounds, launch, serveDist, shotsDir } from "./lib.mjs"

const OUT = shotsDir("desktop")
const served = await serveDist()
const BASE = served.base

const browser = await launch()
const ctx = await browser.newContext({ viewport: { width: 1512, height: 982 } })
// the name a comment goes under, as if it had been typed once (checks/smoke.mjs asks for it)
await ctx.addInitScript(() => localStorage.setItem("proto-comment-name", "Test Viewer"))
const page = await ctx.newPage()
const errors = []
const fails = []
let passed = 0
page.on("pageerror", (e) => errors.push(e.message))
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()) })
const ok = (cond, what) => { if (cond) passed++; else fails.push(what) }
const wait = (ms) => page.waitForTimeout(ms)
const shot = (name) => page.screenshot({ path: path.join(OUT, `${name}.png`) })
const marked = () => page.locator(".frame-sidebar .frame-item[aria-current='page']").getAttribute("data-nav")
const app = () => page.frame({ url: /app\.html/ })
const appRoute = () => app().evaluate(() => decodeURIComponent(location.hash.slice(1)) || "/")

await page.goto(BASE)
const P = await page.evaluate(() => window.__prototype)
// a tab's, or else a round's canvas (a desktop version too, behind its round's tab)
const desk = P.versions.find((v) => v.device === "desktop") ?? P.versions.map((v) => v.canvas).find((c) => c?.device === "desktop")
if (!desk) { console.log("No desktop version: nothing to check"); await browser.close(); served.close(); process.exit(0) }
const screens = desk.screens.map((id, i) => ({ id, route: desk.routes[i] }))
// a twin (the same version on a phone) puts the window and the phone side by side in the view switcher
const WINDOW = desk.twin ? "Web, in a window" : "In a window"
const PHONE = "Mobile, in a phone"
const VIEW_LABELS = desk.twin ? [WINDOW, PHONE, "Screen only"] : [WINDOW, "Screen only"]

// ---- 1. The window, on the first screen's route
await page.goto(`${BASE}?tab=${desk.id}`)
await page.waitForSelector(".browser .browser-page")
await page.waitForFunction(() => !!document.querySelector(".browser-page")?.contentDocument?.querySelector("[data-proto-screen] *"))
await wait(500)
ok((await page.locator(".device").count()) === 0 && (await page.locator(".browser").count()) === 1, "a desktop tab shows a browser window, not a phone")
ok((await appRoute()) === screens[0].route, `the app opens on the first screen's route (${await appRoute()})`)
ok((await marked()) === screens[0].id, "the sidebar marks the first screen")
const win = await page.locator(".browser").boundingBox()
ok(win.width > 900 && win.height > 600, `the window fills the panel (${Math.round(win.width)}×${Math.round(win.height)})`)
ok((await page.locator(".frame-view-switcher [role=radio]").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")))).join() === VIEW_LABELS.join(), `the views are ${VIEW_LABELS.join(" / ")}`)
await shot("01-window")

// ---- 2. The sidebar sends the app; the app moving marks the sidebar
if (screens.length > 1) {
  const two = screens[screens.length - 1]
  await page.locator(`.frame-sidebar .frame-item[data-nav="${two.id}"]`).click()
  await wait(500)
  ok((await appRoute()) === two.route, `picking "${two.id}" sends the app to ${two.route} (it's at ${await appRoute()})`)
  ok((await page.locator(".browser-address").innerText()).endsWith(two.route), "the address bar shows the route")
  ok(decodeURIComponent(await page.evaluate(() => location.hash.slice(1))) === two.id, "the frame's address names the screen")
  await app().evaluate((r) => { location.hash = `#${r}` }, screens[0].route)
  await wait(500)
  ok((await marked()) === screens[0].id, "moving inside the app marks the screen it reached")
  ok((await appRoute()) === screens[0].route, "…and the frame doesn't send it anywhere else")
  await page.keyboard.press("ArrowRight")
  await wait(500)
  ok((await marked()) === screens[1].id && (await appRoute()) === screens[1].route, "→ goes to the next screen, in the app too")
  await page.keyboard.press("ArrowLeft")
  await wait(400)
}

// ---- 3. The pills reach the app
const theme = desk.choices.find((c) => c.name === "Theme" || c.label === "Theme")
if (theme) {
  await page.locator(`.frame-versions .frame-pill-menu[aria-label="${theme.name}"] .frame-pill`).click()
  await wait(200)
  await page.locator(`.frame-versions .frame-pill-menu[aria-label="${theme.name}"] [role=menuitemradio]`, { hasText: "Dark" }).click()
  await wait(400)
  ok((await app().evaluate(() => window.__protoPicks?.theme)) === "dark", "a pick reaches the app")
  await shot("02-dark")
  // a pick the app makes itself (its own light / dark switch) moves the pill
  await app().evaluate(() => parent.postMessage({ proto: "pick", choice: "theme", option: "light" }, location.origin))
  await wait(400)
  ok((await page.locator(`.frame-versions .frame-pill-menu[aria-label="${theme.name}"] .frame-pill`).innerText()).trim() === "Light" && (await app().evaluate(() => window.__protoPicks?.theme)) === "light", "a pick made in the app moves the pill, and comes back to the app")
  await app().evaluate(() => parent.postMessage({ proto: "pick", choice: "theme", option: "dark" }, location.origin))
  await wait(400)
  await page.locator(`.frame-versions .frame-pill-menu[aria-label="${theme.name}"] .frame-pill`).click()
  await wait(200)
  await page.locator(`.frame-versions .frame-pill-menu[aria-label="${theme.name}"] [role=menuitemradio]`, { hasText: "Light" }).click()
  await wait(300)
}

// ---- 3b. The chrome's light or dark is on the app's <html> (a round's canvas dresses by it) and turns with ⌘⇧L; the
// product's own light / dark (its theme pick) stays as it was
const chrome = () => page.evaluate(() => document.documentElement.dataset.appearance)
const pageLook = () => app().evaluate(() => document.documentElement.dataset.frameAppearance)
const picked = () => app().evaluate(() => JSON.stringify(window.__protoPicks ?? {}))
const lookBefore = await chrome()
const picksBefore = await picked()
ok((await pageLook()) === lookBefore, `the app's <html> has the chrome's light or dark (${await pageLook()})`)
await page.keyboard.press("Meta+Shift+L")
await wait(300)
ok((await chrome()) !== lookBefore && (await pageLook()) === (await chrome()), `…and turns with it on ⌘⇧L, without a reload (${await pageLook()})`)
ok((await picked()) === picksBefore, "…leaving the app's own picks (its theme) as they were")
await page.keyboard.press("Meta+Shift+L")
await wait(300)
ok((await pageLook()) === lookBefore, "…and back")

// ---- 4. Screen only, then full screen
await page.locator(".frame-view-switcher [role=radio][aria-label='Screen only']").click()
await wait(500)
ok((await page.locator(".browser.is-bare").count()) === 1 && (await page.locator(".browser-bar").boundingBox()).height < 1, "Screen only drops the window's bar")
await page.locator(`.frame-view-switcher [role=radio][aria-label='${WINDOW}']`).click()
await wait(500)
await page.keyboard.press("Meta+Backslash")
await wait(600)
const full = await page.locator(".browser").boundingBox()
ok(full.width === 1512 && full.height === 982, `full screen: the page to the window's edges (${full.width}×${full.height})`)
await shot("03-full")
// the controls step aside while the pointer rests and come back as it moves, over the page too: it's an iframe, whose
// moves this window never heard (Dec 18: the exit button went, and came back only over its own spot)
const rootData = (k) => page.evaluate((key) => document.documentElement.dataset[key] ?? null, k)
const exitShown = () => page.evaluate(() => getComputedStyle(document.querySelector(".frame-full-control")).opacity === "1")
await wait(2300)
ok((await rootData("idle")) === "true" && !(await exitShown()), "full screen: the controls step aside while the pointer rests")
await page.mouse.move(full.x + full.width * 0.4, full.y + full.height * 0.5)
await page.mouse.move(full.x + full.width * 0.5, full.y + full.height * 0.6, { steps: 5 })
await wait(450)
ok((await rootData("idle")) === null && (await exitShown()), "…and come back as it moves over the page")
// Esc pressed in the page leaves too (the page has the keys once it's clicked)
await app().evaluate(() => { document.body.tabIndex = -1; document.body.focus() })
await page.keyboard.press("Escape")
await wait(600)
ok((await rootData("stage")) === null, "Esc in the page leaves full screen")
await app().evaluate(() => document.body.removeAttribute("tabindex"))
if ((await rootData("stage")) !== null) {
  await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined))
  await page.keyboard.press("Escape")
  await wait(600)
}

// ---- 5. A comment pinned inside the page, filed under its screen
await page.locator(`.frame-sidebar .frame-item[data-nav="${screens[0].id}"]`).click()
await wait(500)
await page.keyboard.press("c")
await wait(200)
const target = await page.evaluate(() => {
  const f = document.querySelector(".browser-page"), r = f.getBoundingClientRect()
  // something with words of its own on show: a heading, a button, a label
  const el = [...f.contentDocument.querySelectorAll("[data-proto-screen] *")].find((n) => {
    const b = n.getBoundingClientRect()
    return b.width > 40 && b.height > 12 && b.bottom > 8 && b.top < innerHeight - 40 && [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())
  })
  const b = el.getBoundingClientRect()
  return { x: r.left + b.left + 12, y: r.top + b.top + b.height / 2, words: el.textContent.trim().slice(0, 30) }
})
await page.mouse.click(target.x, target.y)
await wait(300)
await page.keyboard.type("Checking a pin on the desktop page")
await page.keyboard.press("Enter")
await wait(600)
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem(window.__prototype.comments.key) ?? "[]"))
ok(saved.length === 1 && saved[0].anchor.kind === "el" && saved[0].page === `${desk.id}:${screens[0].id}`, `the pin is on the page's element, under its screen (${JSON.stringify(saved[0] && { page: saved[0].page, kind: saved[0].anchor.kind, text: saved[0].anchor.text })})`)
ok(saved.length === 1 && saved[0].href === `#${screens[0].id}`, `Show on page goes back to the screen (${saved[0]?.href})`)
const pin = await page.locator(".cm-pin:not(.is-draft)").first().boundingBox()
ok(!!pin && Math.abs(pin.y + pin.height - target.y) < 40, "the pin sits where it was put")
await shot("04-comment")
if (screens.length > 1) {
  await page.locator(`.frame-sidebar .frame-item[data-nav="${screens[1].id}"]`).click()
  await wait(700)
  ok((await page.locator(".cm-pin:not(.is-draft)").count()) === 0, "another screen doesn't show it")
  await page.locator(`.frame-sidebar .frame-item[data-nav="${screens[0].id}"]`).click()
  await wait(700)
  ok((await page.locator(".cm-pin:not(.is-draft)").count()) === 1, "back on its screen, it's there again")
}
await page.evaluate(() => localStorage.removeItem(window.__prototype.comments.key))

// ---- 6. The canvas: the window in the middle, its iterations around it, each with its own picks
if (desk.iterations.length) {
  await page.goto(`${BASE}?tab=${desk.id}`)
  await page.waitForSelector(".browser .browser-page")
  await wait(500)
  await page.locator(".hx-canvas-toggle").click()
  await page.waitForSelector(".hx-board")
  await page.waitForFunction(() => [...document.querySelectorAll(".hx-iter-crop")].every((c) => c.querySelector("iframe")?.contentDocument?.readyState === "complete"), null, { timeout: 8000 }).catch(() => {})
  await wait(1500)
  ok((await page.locator(".hx-central .browser .browser-page").count()) === 1, "Canvas: the app's window in the middle")
  for (const it of desk.iterations) {
    const card = page.locator(`.hx-item [data-iteration="${it.id}"]`)
    ok((await card.count()) === 1, `a card for “${it.label}”`)
    const src = await card.locator("iframe").first().getAttribute("src")
    const sent = JSON.parse(new URL(src, BASE).searchParams.get("picks") ?? "{}")
    ok(Object.entries(it.picks).every(([k, v]) => sent[k] === v), `“${it.label}”: its page gets its picks (${JSON.stringify(sent)})`)
    if (it.focus) {
      const crop = await card.locator(".hx-iter-crop").boundingBox()
      ok((await card.locator(".hx-iter-missing-part").count()) === 0 && !!crop && crop.width < (await page.locator(".hx-central").boundingBox()).width / 2, `“${it.label}”: the card shows just its component (${it.focus}), from the app's page`)
    }
  }
  await shot("05-canvas")
  const it = desk.iterations[0]
  await page.locator(`.hx-item:has([data-iteration="${it.id}"]) .hx-iter-open`).click()
  await wait(700)
  const theme = desk.choices.find((c) => c.name === "Theme")
  ok((await page.locator(".hx-board").count()) === 0 && (!it.picks.theme || !theme || (await app().evaluate(() => window.__protoPicks?.theme)) === it.picks.theme), "Open: the canvas closes, the app on the stage gets the picks")
  if (theme) {
    await page.locator(`.frame-versions .frame-pill-menu[aria-label="${theme.name}"] .frame-pill`).click()
    await wait(200)
    await page.locator(`.frame-versions .frame-pill-menu[aria-label="${theme.name}"] [role=menuitemradio]`, { hasText: theme.default }).click()
    await wait(300)
  }
}

// ---- 7. Its twin: the same version on a phone, behind the same tab
if (desk.twin) {
  const twin = desk.twin
  const tabParam = () => new URL(page.url()).searchParams.get("tab")
  const checked = () => page.locator(".frame-view-switcher [role=radio][aria-checked=true]").getAttribute("aria-label")
  await page.goto(`${BASE}?tab=${desk.id}`)
  await page.waitForSelector(".browser .browser-page")
  await wait(500)
  const theme = desk.choices.find((c) => c.name === "Theme") && twin.choices.find((c) => c.name === "Theme")
  if (theme) {
    await page.locator(`.frame-pill-menu[aria-label="Theme"] .frame-pill`).click()
    await wait(200)
    await page.locator(`.frame-pill-menu[aria-label="Theme"] [role=menuitemradio]`, { hasText: "Dark" }).click()
    await wait(300)
  }
  await page.locator(`.frame-view-switcher [role=radio][aria-label='${PHONE}']`).click()
  await wait(700)
  ok((await page.locator(".device").count()) === 1 && (await page.locator(".browser").count()) === 0, "the phone segment shows the twin in a phone")
  ok(tabParam() === twin.id && (await checked()) === PHONE, `…its id in the address (${tabParam()}), the phone segment on`)
  ok((await page.locator(".frame-tabs .frame-tab[aria-current='page']").innerText()).trim() === desk.label, "…under the same tab")
  const items = await page.locator(".frame-sidebar .frame-item").evaluateAll((els) => els.map((e) => e.getAttribute("data-nav")))
  ok(items.join() === twin.screens.join(), "…and the sidebar lists the twin's screens")
  if (theme) ok((await page.locator(".phone[data-theme='dark']").count()) === 1, "a shared pick (Theme: Dark) comes along")
  await shot("05-twin-phone")
  await page.locator(".frame-view-switcher [role=radio][aria-label='Screen only']").click()
  await wait(500)
  ok((await page.locator(".device-fit.is-bare").count()) === 1 && tabParam() === twin.id, "Screen only keeps the phone, on its own")
  await page.locator(`.frame-view-switcher [role=radio][aria-label='${WINDOW}']`).click()
  await wait(700)
  ok((await page.locator(".browser:not(.is-bare)").count()) === 1 && tabParam() === desk.id && (await checked()) === WINDOW, "the window segment goes back to the web version, in its window")
  // presented: no tabs, but the switch is there
  await page.goto(`${BASE}?mode=present&tab=${desk.id}`)
  await page.waitForSelector(".browser .browser-page")
  await wait(500)
  ok((await page.locator(".frame-tabs").count()) === 0 && (await page.locator(".frame-view-switcher [role=radio]").count()) === 3, "presented: the switch is offered")
  await page.locator(`.frame-view-switcher [role=radio][aria-label='${PHONE}']`).click()
  await wait(700)
  const u = new URL(page.url())
  ok((await page.locator(".device").count()) === 1 && u.searchParams.get("mode") === "present" && u.searchParams.get("tab") === twin.id, "presented, it moves to the twin and stays presented")
}

// ---- The sidebar as the rounds (checks/lib.mjs)
await checkRounds(browser, BASE, ok, errors, OUT)

await browser.close()
served.close()
ok(errors.length === 0, `no errors on the page ${JSON.stringify(errors.slice(0, 5))}`)
console.log(fails.length ? `${fails.length} failed, ${passed} passed:\n- ${fails.join("\n- ")}` : `All ${passed} desktop checks passed. Screenshots: ${OUT}`)
process.exit(fails.length ? 1 : 0)
