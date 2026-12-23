#!/usr/bin/env node
// The frame, end to end on the built prototype (dist/) in headless Chrome: the tabs and the address, the sidebar,
// Back / Next and ← / →, the pills, the views, full screen and the shortcuts, comments (a name asked for once, place,
// follow the scroll, reply, drag, versions, the Comments tab, resolve, delete, a write that fails), Present and the
// presentation, the canvas (cards, zoom, drag, remove and undo, select and delete, Make it a version, Open), a round's
// own canvas (Canvas on and off, from round to round), and a narrow window. It reads the prototype off the page (window.__prototype), so it runs on any prototype made from the
// harness.
//
// Usage: npm run check (it builds first), or alone after a build: node checks/smoke.mjs. Screenshots go to a folder
// in the temp dir, which it prints.
import path from "node:path"
import { checkRounds, launch, serveDist, shotsDir } from "./lib.mjs"

const OUT = shotsDir("smoke")
const served = await serveDist()
const BASE = served.base

const browser = await launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
const page = await ctx.newPage()
const errors = []
const fails = []
let passed = 0
page.on("pageerror", (e) => errors.push(e.message))
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()) })
const ok = (cond, what) => { if (cond) passed++; else fails.push(what) }
const wait = (ms) => page.waitForTimeout(ms)
const shot = (name) => page.screenshot({ path: path.join(OUT, `${name}.png`) })
const attr = (a) => page.evaluate((a) => document.documentElement.getAttribute(a), a)
const hash = () => page.evaluate(() => decodeURIComponent(location.hash.slice(1)))
/** The comments as the build keeps them: in this browser, under the prototype's key (src/frame/store.ts) */
const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem(window.__prototype.comments.key) ?? "[]"))
const marked = () => page.locator(".frame-sidebar .frame-item[aria-current='page']").innerText()
const pills = () => page.locator(".frame-versions .frame-pill-menu").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")))
const pickIn = async (group, label) => {
  await page.locator(`.frame-versions .frame-pill-menu[aria-label="${group}"] .frame-pill`).click()
  await wait(200)
  await page.locator(`.frame-versions .frame-pill-menu[aria-label="${group}"] [role=menuitemradio]`, { hasText: label }).click()
  await wait(300)
}
const pinBox = () => page.locator(".cm-pin:not(.is-draft)").first().boundingBox()
/**
 * A click on nothing: blank stage beside the screen, never a control. Not a fixed point (Dec 5: (40, 500) landed on
 * the sidebar's screens in a prototype with more of them, so the comment checks ran on another screen and failed)
 */
const clickElsewhere = async () => {
  const at = await page.evaluate(() => {
    const st = document.querySelector(".frame-stage")?.getBoundingClientRect()
    if (!st) return null
    for (let y = st.top + 24; y < st.bottom - 80; y += 24) for (let x = st.left + 8; x < st.left + 160; x += 16) {
      const el = document.elementFromPoint(x, y)
      if (el && el.closest(".frame-stage") && !el.closest("button, a, input, select, textarea, iframe, [role], [tabindex], .phone, .frame-pill-menu, .frame-item")) return { x, y }
    }
    return null
  })
  if (at) await page.mouse.click(at.x, at.y)
  else await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined))
}

// ---- 0. A bare address: the latest version, on its first screen
await page.goto(BASE)
await page.waitForSelector(".frame-panel")
const P = await page.evaluate(() => window.__prototype)
const latest = P.versions[P.versions.length - 1]
// a desktop version is checks/desktop.mjs's (Dec 5: a desktop-only prototype waited here for a phone, then crashed)
if (latest.device === "desktop") { console.log(`The latest version is a desktop one (${latest.label ?? latest.id}): node checks/desktop.mjs checks it`); await browser.close(); served.close(); process.exit(0) }
await page.waitForSelector(".phone")
await wait(800)
const tabs = await page.locator(".frame-tabs .frame-tab").allInnerTexts()
ok(tabs.length === P.versions.length + 1 && tabs[tabs.length - 1].startsWith("Comments"), `the tabs: each version, then Comments ${JSON.stringify(tabs)}`)
ok((await page.locator(".frame-tabs .frame-tab[aria-current='page']").innerText()) === latest.label, "a bare address opens the latest version")
ok((await hash()) === latest.screens[0] && (await page.locator(".frame-sidebar .frame-item[aria-current='page']").getAttribute("data-nav")) === latest.screens[0], "on its first screen, marked in the sidebar and named in the address")
ok(!new URL(page.url()).searchParams.has("tab"), "a bare address stays bare (it keeps opening the latest)")
ok((await page.title()) === P.title, "the page's title is the prototype's")
ok(await page.locator(".frame-steps button", { hasText: "Back" }).isDisabled(), "Back is off on the first screen")
await shot("01-start")

// ---- 1. The sidebar: a pick opens its screen; a moment folds away
const items = await page.locator(".frame-sidebar .frame-item").evaluateAll((els) => els.map((e) => ({ id: e.dataset.nav, label: e.textContent.trim() })))
ok(items.map((i) => i.id).join() === latest.screens.join(), "the sidebar lists the version's screens, in order")
if (items.length > 1) {
  await page.locator(`.frame-sidebar .frame-item[data-nav="${items[1].id}"]`).click()
  await wait(300)
  ok((await marked()) === items[1].label && (await hash()) === items[1].id, "a pick in the sidebar opens its screen")
}
const firstGroup = page.locator(".frame-sidebar .frame-group-header").first()
await firstGroup.click()
await wait(150)
ok(await page.locator(".frame-sidebar .frame-items").first().isHidden(), "a moment folds away")
await firstGroup.click()
await wait(150)
ok(await page.locator(".frame-sidebar .frame-items").first().isVisible(), "and opens again")

// ---- 2. Back / Next under the phone, ← / →
await page.locator(`.frame-sidebar .frame-item[data-nav="${items[0].id}"]`).click()
await wait(300)
if (items.length > 1) {
  await page.locator(".frame-steps button", { hasText: "Next" }).click()
  await wait(300)
  ok((await hash()) === items[1].id, "Next goes to the next screen")
  await page.locator(".frame-steps button", { hasText: "Back" }).click()
  await wait(300)
  ok((await hash()) === items[0].id, "Back goes back")
  await page.keyboard.press("ArrowRight")
  await wait(300)
  ok((await hash()) === items[1].id, "→ goes to the next screen")
  await page.keyboard.press("ArrowLeft")
  await wait(300)
  ok((await hash()) === items[0].id, "← goes back")
}

// ---- 3. The pills: Leo's labelled menus, opening upward
const choiceScreen = latest.screens.find((s) => latest.choices.some((c) => !c.screens || c.screens.includes(s)))
const nonTheme = latest.choices.find((c) => !c.themeOnly && c.options.length > 1 && (!c.screens || c.screens.includes(choiceScreen)))
const theme = latest.choices.find((c) => c.name === "Theme" && c.options.includes("Dark"))
if (choiceScreen) {
  await page.locator(`.frame-sidebar .frame-item[data-nav="${choiceScreen}"]`).click()
  await wait(300)
  const want = latest.choices.filter((c) => !c.screens || c.screens.includes(choiceScreen)).map((c) => c.name)
  ok(JSON.stringify(await pills()) === JSON.stringify(want), `the screen's choices along the panel's foot ${JSON.stringify(await pills())}`)
  const c = nonTheme ?? latest.choices.find((x) => !x.screens || x.screens.includes(choiceScreen))
  const menu = page.locator(`.frame-versions .frame-pill-menu[aria-label="${c.name}"]`)
  await menu.locator(".frame-pill").click()
  await wait(250)
  const list = await menu.locator(".frame-pill-menu-list").boundingBox()
  const pill = await menu.locator(".frame-pill").boundingBox()
  ok((await menu.getAttribute("data-open")) !== null && list.y + list.height <= pill.y, "a pill opens its menu upward")
  await page.keyboard.press("Escape")
  await wait(200)
  ok((await menu.getAttribute("data-open")) === null, "Esc shuts it")
  await pickIn(c.name, c.options[1])
  ok((await menu.locator(".frame-pill").textContent()).trim() === c.options[1] && (await menu.locator("[role=menuitemradio][aria-checked=true]").textContent()).trim() === c.options[1], "a pick changes the pill")
  await shot("02-picked")
  await menu.locator(".frame-pill").click()
  await wait(200)
  await clickElsewhere()
  await wait(200)
  ok((await menu.getAttribute("data-open")) === null, "a click elsewhere shuts it")
  await pickIn(c.name, c.default)
  if (theme) {
    await pickIn(theme.name, "Dark")
    ok(await page.locator(".phone[data-theme='dark']").count() === 1, "Theme: Dark darkens the screen")
    await shot("03-dark")
    await pickIn(theme.name, theme.default)
  }
}

// ---- 4. In a phone or the screen alone, remembered
await page.locator(".frame-view-switcher [role=radio][aria-label='Screen only']").click()
await wait(500)
ok((await attr("data-view")) === "screen" && (await page.locator(".device-fit.is-bare").count()) === 1, "Screen only: the screen on its own")
await shot("04-screen-only")
await page.reload()
await page.waitForSelector(".phone")
await wait(500)
ok((await attr("data-view")) === "screen", "the view is remembered")
await page.locator(".frame-view-switcher [role=radio][aria-label='In a phone']").click()
await wait(500)
ok((await attr("data-view")) === "phone", "In a phone: back in the phone")

// ---- 5. Full screen and the shortcuts
await page.locator("button[aria-label='Full screen']").click()
await wait(500)
ok((await attr("data-stage")) === "full", "full screen")
await page.keyboard.press("Escape")
await wait(300)
ok((await attr("data-stage")) === null, "Esc leaves it")
await clickElsewhere()
await page.keyboard.press("Meta+Backslash")
await wait(300)
ok((await attr("data-stage")) === "full", "⌘\\ goes full screen")
await page.keyboard.press("Meta+Backslash")
await wait(300)
await page.keyboard.press("Meta+Period")
await wait(300)
ok((await attr("data-sidebar")) === "closed", "⌘. hides the sidebar")
await page.keyboard.press("Meta+Period")
await wait(300)
ok((await attr("data-sidebar")) === "open", "and shows it")
const look = await attr("data-appearance")
await page.keyboard.press("Meta+Shift+L")
await wait(300)
ok((await attr("data-appearance")) !== look, "⌘⇧L turns the chrome light or dark")
await shot("05-chrome-flipped")
await page.keyboard.press("Meta+Shift+L")
await wait(300)

// ---- 6. Comments
// a screen with a page that scrolls, if there is one, so the pin can be seen following it
let scrollScreen = null
for (const s of latest.screens) {
  await page.locator(`.frame-sidebar .frame-item[data-nav="${s}"]`).click()
  await wait(300)
  if (await page.evaluate(() => [...document.querySelectorAll(".phone *")].some((n) => /(auto|scroll)/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 80))) { scrollScreen = s; break }
}
const where = scrollScreen ?? latest.screens[0]
await page.locator(`.frame-sidebar .frame-item[data-nav="${where}"]`).click()
await wait(400)
const phone = await page.locator(".phone").boundingBox()
const k = phone.width / 402
await clickElsewhere()
await page.keyboard.press("c")
await wait(200)
ok(await page.locator(".cm-catcher").isVisible() && (await page.locator(".cm-toggle").innerText()).includes("Click to comment"), "C turns on comment mode")
const spot = { x: phone.x + phone.width / 2, y: phone.y + phone.height * 0.42 }
await page.mouse.move(spot.x, spot.y, { steps: 3 })
await wait(200)
ok(await page.locator(".cm-target").isVisible(), "what a click would pin to lights up")
await page.mouse.click(spot.x, spot.y)
await wait(300)
ok(await page.locator(".cm-composer textarea").isVisible(), "a click opens the composer")
// there's no sign-in: the first comment asks for a name, kept for the next ones, unless the prototype names its
// commenter (GUIDE.md, "Comments")
const author = P.commenter ?? "Test Viewer"
if (P.commenter) ok((await page.locator(".cm-composer .cm-name").count()) === 0, `the prototype names its commenter (${P.commenter}): the first comment doesn't ask`)
else {
  ok(await page.locator(".cm-composer .cm-name").isVisible() && await page.locator(".cm-post").isDisabled(), "the first comment asks for a name")
  await page.locator(".cm-composer .cm-name").fill("Test Viewer")
}
await page.locator(".cm-composer textarea").click()
await shot("06-composer")
await page.keyboard.type("Smoke test comment")
await page.keyboard.press("Enter")
await wait(500)
ok((await page.locator(".cm-composer").count()) === 0 && (await page.locator(".cm-popover").count()) === 0 && (await page.locator(".cm-catcher").count()) === 0, "Enter posts it and closes everything")
ok(await page.locator(".cm-pin:not(.is-draft)").count() === 1, "a pin where it was left")
let saved = await stored()
ok(saved.length === 1 && saved[0].tab === latest.id && saved[0].page === `${latest.id}:${where}` && saved[0].anchor.kind === "el" && saved[0].href === `#${where}` && saved[0].author.name === author, `saved in this browser, on the component, by its name: ${JSON.stringify(saved[0] && { page: saved[0].page, kind: saved[0].anchor.kind, version: saved[0].version, author: saved[0].author })}`)
if (scrollScreen) {
  ok(!!saved[0].anchor.sc, "it knows the page that scrolls under it")
  const before = await pinBox()
  await page.evaluate(() => { const n = [...document.querySelectorAll(".phone *")].find((n) => /(auto|scroll)/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 80); n.scrollTop += 60 })
  await wait(400)
  const after = await pinBox()
  ok(after && Math.abs(before.y - 60 * k - after.y) < 3, `the pin follows the page as it scrolls (${before.y.toFixed(1)} → ${after?.y.toFixed(1)}, ${(60 * k).toFixed(1)} expected)`)
  await page.evaluate(() => { const n = [...document.querySelectorAll(".phone *")].find((n) => /(auto|scroll)/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 80); n.scrollTop = 0 })
  await wait(400)
}
// a click opens its thread: no close button; a click away shuts it; Enter sends a reply and shuts it
await page.locator(".cm-pin:not(.is-draft)").click()
await wait(300)
ok(await page.locator(".cm-popover .cm-thread").isVisible() && (await page.locator(".cm-popover [aria-label='Close']").count()) === 0, "a click on the pin opens its thread, with no close button")
await page.locator(".frame-site-title").click()
await wait(300)
ok((await page.locator(".cm-popover").count()) === 0, "a click away closes it")
await page.locator(".cm-pin:not(.is-draft)").click()
await wait(300)
await page.locator(".cm-reply input").fill("Smoke test reply")
await page.keyboard.press("Enter")
await wait(500)
ok((await page.locator(".cm-popover").count()) === 0 && (await page.locator(".cm-pin-count").innerText()) === "2", "Enter sends a reply and closes the thread")
// a drag moves it to another component
const from = await pinBox()
const anchorBefore = JSON.stringify((await stored())[0].anchor)
await page.mouse.move(from.x + 15, from.y + 15)
await page.mouse.down()
await page.mouse.move(from.x + 15, from.y + 15 + 150 * k, { steps: 8 })
await wait(150)
ok(await page.locator(".cm-pin.is-dragging").count() === 1, "a pin drags")
await page.mouse.up()
await wait(600)
const to = await pinBox()
saved = await stored()
ok(Math.abs(to.y - (from.y + 150 * k)) < 4 && JSON.stringify(saved[0].anchor) !== anchorBefore && (await page.locator(".cm-popover").count()) === 0, `dropped, it pins there (${from.y.toFixed(0)} → ${to.y.toFixed(0)}) and the thread stays shut`)
// it belongs to this version of the screen: another pick hides it, a theme doesn't
const here = latest.choices.filter((c) => !c.screens || c.screens.includes(where))
const other = here.find((c) => !c.themeOnly && c.options.length > 1)
if (other) {
  await pickIn(other.name, other.options.find((o) => o !== other.default))
  ok(await page.locator(".cm-pin:not(.is-draft)").count() === 0, `another ${other.name} is another version: the pin isn't on it`)
  await pickIn(other.name, other.default)
  ok(await page.locator(".cm-pin:not(.is-draft)").count() === 1, "and back again, it is")
}
const looks = here.find((c) => c.themeOnly && c.options.length > 1)
if (looks) {
  await pickIn(looks.name, looks.options.find((o) => o !== looks.default))
  ok(await page.locator(".cm-pin:not(.is-draft)").count() === 1, `a theme-only choice (${looks.name}) keeps the pin`)
  await shot("07-pin-other-theme")
  await pickIn(looks.name, looks.default)
}
ok((await page.locator(".cm-toggle .frame-count").innerText()) === "1", "the Comment button counts the open ones here")
// the Comments tab lists it, and Show on page goes back to it
await page.locator(".frame-tabs .frame-tab", { hasText: "Comments" }).click()
await wait(500)
ok((await page.locator(".cm-card").count()) === 1 && (await page.locator(".cm-card").innerText()).includes("Smoke test comment") && (await page.locator(".frame-tabs .frame-count").innerText()) === "1", "the Comments tab lists it")
ok(P.comments.where === "browser" && await page.locator(".cm-where").isVisible(), "and says a build keeps them in this browser only")
await shot("08-comments-tab")
if (items.length > 1) {
  // from another screen, so Show on page has somewhere to go
  await page.locator(".frame-tabs .frame-tab", { hasText: latest.label }).click()
  await wait(300)
  await page.locator(`.frame-sidebar .frame-item[data-nav="${latest.screens.find((s) => s !== where)}"]`).click()
  await wait(300)
  await page.locator(".frame-tabs .frame-tab", { hasText: "Comments" }).click()
  await wait(400)
}
await page.locator(".cm-go").click()
await page.waitForSelector(".cm-popover .cm-thread", { timeout: 4000 }).catch(() => {})
ok((await page.locator(".frame-tabs .frame-tab[aria-current='page']").innerText()) === latest.label && (await hash()) === where && await page.locator(".cm-popover .cm-thread").isVisible(), "Show on page: its version and screen, its thread open")
// resolve: it leaves the screen once its thread shuts; delete: it's gone
await page.locator(".cm-popover [aria-label='Resolve']").click()
await wait(400)
await page.locator(".frame-site-title").click()
await wait(300)
ok((await page.locator(".cm-pin:not(.is-draft)").count()) === 0 && (await stored())[0].resolved === true, "resolved, it leaves the screen")
await page.locator(".frame-tabs .frame-tab", { hasText: "Comments" }).click()
await wait(400)
await page.locator(".cm-filter button", { hasText: "All" }).click()
await wait(200)
await page.locator(".cm-card [aria-label='Delete']").click()
await wait(400)
ok((await stored()).length === 0 && (await page.locator(".cm-card").count()) === 0, "deleted, it's gone")

// a write that fails says so, and Try again sends it once it can
await page.locator(".frame-tabs .frame-tab", { hasText: latest.label }).click()
await wait(300)
await page.locator(`.frame-sidebar .frame-item[data-nav="${where}"]`).click()
await wait(300)
await page.evaluate(() => {
  const set = Storage.prototype.setItem
  window.__unbreak = () => { Storage.prototype.setItem = set }
  Storage.prototype.setItem = function (k, v) { if (k === window.__prototype.comments.key) throw new Error("the browser's storage is full"); return set.call(this, k, v) }
})
await clickElsewhere()
await page.keyboard.press("c")
await wait(200)
await page.mouse.click(spot.x, spot.y)
await wait(300)
ok((await page.locator(".cm-composer .cm-name").count()) === 0, "the next comment doesn't ask for the name again")
await page.keyboard.type("A comment that can't be saved yet")
await page.keyboard.press("Enter")
await wait(400)
const toast = page.locator(".frame-toast")
ok(await toast.isVisible() && (await toast.innerText()).includes("Comment not saved: the browser's storage is full") && (await stored()).length === 0, `a failed write says so (${await toast.innerText().catch(() => "no toast")})`)
await shot("08b-not-saved")
await page.evaluate(() => window.__unbreak())
await toast.locator("button", { hasText: "Try again" }).click()
await wait(400)
saved = await stored()
ok(saved.length === 1 && saved[0].text === "A comment that can't be saved yet" && (await toast.count()) === 0, "Try again saves it")
await page.evaluate(() => localStorage.removeItem(window.__prototype.comments.key))
await page.reload()
await page.waitForSelector(".phone")

// ---- 7. The canvas: the version's iterations, live around the prototype (src/frame/canvas/)
/** An iteration the canvas shows on a screen: one component's (focus), or one with a pick of a choice on the screen */
const canvasHas = (v, s) => v.iterations.filter((it) => it.focus || Object.keys(it.picks).some((k) => v.choices.some((c) => c.id === k && (!c.screens || c.screens.includes(s)))))
const canvasScreen = latest.screens.find((s) => canvasHas(latest, s).length)
if (latest.canvas) {
  // a round with a canvas of its own: the button is that canvas's (7b)
} else if (!latest.iterations.length) {
  ok(await page.locator(".hx-canvas-toggle").count() === 0, "no iterations: no Canvas button")
} else if (canvasScreen) {
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"])
  await page.locator(".frame-tabs .frame-tab", { hasText: latest.label }).click()
  await wait(300)
  await page.locator(`.frame-sidebar .frame-item[data-nav="${canvasScreen}"]`).click()
  await wait(300)
  await page.locator(".hx-canvas-toggle").click()
  await page.waitForSelector(".hx-board")
  await wait(1200)
  const cardIds = () => page.locator(".hx-item [data-iteration]").evaluateAll((els) => els.map((e) => e.dataset.iteration))
  const want = canvasHas(latest, canvasScreen)
  ok(await page.locator(".hx-central .phone").count() === 1 && (await page.locator(".cm-toggle").count()) === 0, "Canvas: the prototype in the middle, comments off")
  ok(JSON.stringify((await cardIds()).sort()) === JSON.stringify(want.map((it) => it.id).sort()), `a card for each iteration of this screen ${JSON.stringify(await cardIds())}`)
  await shot("07-canvas")
  const stageHtml = await page.locator(".hx-central .phone").innerHTML()
  for (const it of want) {
    const card = page.locator(`.hx-item [data-iteration="${it.id}"]`)
    if (it.focus) {
      const crop = await card.locator(".hx-iter-crop").boundingBox()
      ok((await card.locator(".hx-iter-missing-part").count()) === 0 && (await card.locator(`.hx-iter-crop-in ${it.focus}`).count()) === 1, `“${it.label}”: its component (${it.focus}) is on its card`)
      ok(!!crop && crop.height < (await page.locator(".hx-central .phone").boundingBox()).height * 0.8, `“${it.label}”: the card shows just the component, not the screen`)
    } else {
      // the stage is at the defaults here: a card whose picks aren't draws something else
      const differs = Object.entries(it.picks).some(([k, v]) => { const c = latest.choices.find((x) => x.id === k); return !!c && c.optionIds[c.options.indexOf(c.default)] !== v })
      if (differs) ok((await card.locator(".phone").innerHTML()) !== stageHtml, `“${it.label}”: the card draws its own picks, live`)
    }
  }
  // the zoom, Fit, and a card dragged by its head keeps its place
  const zoomNow = async () => parseInt(await page.locator(".hx-board-zoom").innerText(), 10)
  const fitted = await zoomNow()
  await page.locator(".hx-zoom-in").click()
  await wait(700)
  ok((await zoomNow()) > fitted, `+ zooms in (${fitted}% → ${await zoomNow()}%)`)
  await page.locator(".hx-board-fit").click()
  await wait(300)
  ok((await zoomNow()) === fitted, "Fit sees it all again")
  const first = want[0]
  const head = page.locator(`.hx-item:has([data-iteration="${first.id}"]) .hx-iter-label`)
  const before = await head.boundingBox()
  await page.mouse.move(before.x + 10, before.y + 8)
  await page.mouse.down()
  await page.mouse.move(before.x + 10, before.y + 128, { steps: 8 })
  await page.mouse.up()
  await wait(500)
  const dropped = await head.boundingBox()
  ok(Math.abs(dropped.y - before.y - 120) < 3, `a card drags by its head (${before.y.toFixed(0)} → ${dropped.y.toFixed(0)})`)
  await page.locator(".hx-board-fit").click()
  await wait(800)
  const placed = await head.boundingBox()
  await page.reload()
  await page.waitForSelector(".phone")
  await page.locator(".hx-canvas-toggle").click()
  await page.waitForSelector(".hx-board")
  await wait(1200)
  const again = await head.boundingBox()
  ok(!!again && Math.abs(again.x - placed.x) < 3 && Math.abs(again.y - placed.y) < 3, "and keeps its place after a reload")
  // Remove, Undo; a drag across a card selects it, Delete, ⌘Z
  await page.locator(`.hx-item:has([data-iteration="${first.id}"]) .hx-iter-remove`).click()
  await wait(300)
  ok(!(await cardIds()).includes(first.id) && (await page.locator(".frame-toast").innerText()).startsWith("Removed"), "Remove takes a card off, and says so")
  await page.locator(".frame-toast button", { hasText: "Undo" }).click()
  await wait(400)
  ok((await cardIds()).includes(first.id), "Undo puts it back")
  const box = await page.locator(`.hx-item:has([data-iteration="${first.id}"])`).boundingBox()
  const boardBox = await page.locator(".hx-board").boundingBox()
  const from = { x: Math.max(boardBox.x + 4, box.x - 30), y: box.y + 40 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(box.x + 40, box.y + 80, { steps: 6 })
  await page.mouse.up()
  await wait(200)
  ok(await page.locator(`.hx-item.is-selected:has([data-iteration="${first.id}"])`).count() === 1, "a drag across a card selects it")
  await page.keyboard.press("Delete")
  await wait(300)
  ok(!(await cardIds()).includes(first.id), "Delete takes the selection off")
  await page.keyboard.press("Meta+z")
  await wait(400)
  ok((await cardIds()).includes(first.id), "⌘Z puts it back")
  // Make it a version copies a prompt for Claude Code; Open on the stage picks it
  const whole = want.find((it) => !it.focus)
  if (whole) {
    await page.locator(`.hx-item:has([data-iteration="${whole.id}"]) .hx-iter-version`).click()
    await wait(400)
    const copied = await page.evaluate(() => navigator.clipboard.readText())
    ok(copied.includes(`Make the iteration “${whole.label}” (${whole.id}) a new version tab`) && (await page.locator(".frame-toast").innerText()).startsWith("Copied"), "Make it a version copies a prompt for Claude Code")
  }
  const opened = whole ?? first
  await page.locator(`.hx-item:has([data-iteration="${opened.id}"]) .hx-iter-open`).click()
  await wait(600)
  const shownPills = await page.locator(".frame-versions .frame-pill-menu").evaluateAll((els) => Object.fromEntries(els.map((e) => [e.getAttribute("aria-label"), e.querySelector(".frame-pill")?.textContent.trim()])))
  const picked = Object.entries(opened.picks).flatMap(([k, v]) => { const c = latest.choices.find((x) => x.id === k); return c ? [[c.name, c.options[c.optionIds.indexOf(v)]]] : [] })
  ok((await page.locator(".hx-board").count()) === 0 && (await page.locator(".cm-toggle").count()) === 1 && picked.every(([n, l]) => shownPills[n] === l), `Open on the stage: the canvas closes, its picks in the pills ${JSON.stringify(shownPills)}`)
  for (const [n] of picked) {
    const c = latest.choices.find((x) => x.name === n)
    await pickIn(n, c.default)
  }
}

// ---- 7b. A round's own canvas (Version.canvas): not a tab of its own; Canvas turns it on and off, each side on the
// screen it was left on, and it stays on from round to round
const round = [...P.versions].reverse().find((v) => v.canvas)
if (round) {
  const cv = round.canvas
  const tabParam = () => new URL(page.url()).searchParams.get("tab")
  const pressed = () => page.locator(".hx-canvas-toggle").getAttribute("aria-pressed")
  const onTab = async () => (await page.locator(".frame-tabs .frame-tab[aria-current='page']").innerText()).trim()
  const tabNamed = (label) => page.locator(".frame-tabs .frame-tab").filter({ hasText: new RegExp(`^\\s*${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`) })
  const drawn = () => page.waitForFunction(() => !!document.querySelector(".browser-page")?.contentDocument?.querySelector("[data-proto-screen] *"), null, { timeout: 8000 }).catch(() => {})
  const toggle = async () => { await page.locator(".hx-canvas-toggle").click(); await wait(600) }
  ok(!(await page.locator(".frame-tabs .frame-tab").allInnerTexts()).some((t) => t.trim() === cv.label), `a round's canvas isn't a tab of its own (${cv.label})`)
  await tabNamed(round.label).click()
  await wait(500)
  const at = round.screens[Math.min(1, round.screens.length - 1)]
  await page.locator(`.frame-sidebar .frame-item[data-nav="${at}"]`).click()
  await wait(400)
  await toggle()
  await drawn()
  ok(tabParam() === cv.id && (await onTab()) === round.label && (await pressed()) === "true" && (await page.locator(".hx-board").count()) === 0, `Canvas: the round's canvas, under the round's tab (${tabParam()}, ${await onTab()})`)
  ok((await hash()) === (cv.screens.includes(at) ? at : cv.screens[0]), `…on its first screen (${await hash()})`)
  await shot("07b-round-canvas")
  const cvAt = cv.screens[cv.screens.length - 1]
  await page.locator(`.frame-sidebar .frame-item[data-nav="${cvAt}"]`).click()
  await wait(500)
  await toggle()
  ok(tabParam() === round.id && (await hash()) === at && (await pressed()) === "false", `Canvas again: back to the prototype, on the screen it was left on (${await hash()})`)
  await toggle()
  await drawn()
  ok(tabParam() === cv.id && (await hash()) === cvAt, `…and on again, the canvas where it was left (${await hash()})`)
  const other = P.versions.find((v) => v.canvas && v.id !== round.id)
  if (other) {
    await tabNamed(other.label).click()
    await drawn()
    await wait(400)
    ok(tabParam() === other.canvas.id && (await onTab()) === other.label && (await pressed()) === "true", `with it on, another round opens on its own canvas (${tabParam()})`)
    await tabNamed(round.label).click()
    await wait(600)
  }
  await page.goto(`${BASE}?tab=${cv.id}#${encodeURIComponent(cvAt)}`)
  await drawn()
  await wait(400)
  ok((await onTab()) === round.label && (await pressed()) === "true" && (await hash()) === cvAt, "a link to the canvas opens it, under its round, Canvas on")
  await toggle()
  ok(tabParam() === round.id && (await pressed()) === "false" && (await page.locator(".device, .browser").count()) === 1, "off: the round's prototype")
}

// ---- 8. Present: a link to the version's presentation
await page.locator(".frame-tabs .frame-tab", { hasText: latest.label }).click()
await wait(300)
await page.locator(`.frame-sidebar .frame-item[data-nav="${where}"]`).click()
await wait(300)
const href = await page.locator("a.present-link").getAttribute("href")
const presentUrl = new URL(href, BASE)
ok(presentUrl.searchParams.get("mode") === "present" && presentUrl.searchParams.get("tab") === latest.id && presentUrl.hash === `#${where}`, `Present links to this version and screen, presented (${href})`)
await page.goto(presentUrl.href)
await page.waitForSelector(".phone")
await wait(600)
const shown = latest.choices.filter((c) => c.present && (!c.screens || c.screens.includes(where))).map((c) => c.name)
ok((await page.locator(".frame-tabs").count()) === 0 && (await page.locator("a.present-link").count()) === 0 && (await page.locator(".cm-toggle").count()) === 1 && (await page.locator(".hx-canvas-toggle").count()) === 0, "presented: no tabs, no Present, no canvas, comments still on")
ok(JSON.stringify(await pills()) === JSON.stringify(shown), `presented: only the choices marked present ${JSON.stringify(await pills())}`)
ok((await hash()) === where, "presented: on the screen it was sent from")
await shot("09-presented")
await page.goto(BASE + "?tab=comments")
await wait(500)
ok(new URL(await page.locator("a.present-link").getAttribute("href"), BASE).searchParams.get("tab") === latest.id, "Present from the comments: the latest version")

// ---- 9. On a phone
await page.setViewportSize({ width: 390, height: 844 })
await page.goto(BASE)
await page.waitForSelector(".phone")
await wait(500)
const small = await page.locator(".phone").boundingBox()
ok((await attr("data-sidebar")) === "closed" && small.width > 300, "a narrow window: the sidebar starts away, the screen fills it")
await shot("10-narrow")

// ---- 10. The sidebar as the rounds (checks/lib.mjs)
await checkRounds(browser, BASE, ok, errors, OUT)

await browser.close()
served.close()
ok(errors.length === 0, `no errors on the page ${JSON.stringify(errors.slice(0, 5))}`)
console.log(fails.length ? `${fails.length} failed, ${passed} passed:\n- ${fails.join("\n- ")}` : `All ${passed} checks passed. Screenshots: ${OUT}`)
process.exit(fails.length ? 1 : 0)
