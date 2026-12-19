// Dev-only end-to-end drive: gallery -> card -> claim -> editor (draw + sticker)
// -> 3D preview, screenshotting each step. Uses system Chrome via puppeteer-core.
import puppeteer from "puppeteer-core"

const base = process.argv[2] || "http://localhost:5173"
const dir = process.argv[3] || "/tmp"

const browser = await puppeteer.launch({
  headless: true,
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  userDataDir: "/tmp/cs-pptr-profile",
  args: [
    "--enable-unsafe-swiftshader",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--hide-scrollbars",
  ],
})
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const errors = []
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 860, deviceScaleFactor: 1 })
  page.on("pageerror", (e) => errors.push("pageerror: " + (e.stack || e.message)))
  page.on("console", (m) => m.type() === "error" && errors.push("console.error: " + m.text()))

  // 1. Gallery
  await page.goto(base + "/#/", { waitUntil: "load", timeout: 30000 })
  await wait(2500)
  await page.screenshot({ path: `${dir}/cs-gallery.png` })

  // grab the first card's slug from its link
  const href = await page.$$eval('a[href*="#/card/"]', (els) => els[0]?.getAttribute("href") || "")
  const slug = href.replace("#/card/", "")
  console.log("first slug:", slug)

  // 2. Card view
  await page.goto(base + "/#/card/" + slug, { waitUntil: "load", timeout: 30000 })
  await wait(3500)
  await page.screenshot({ path: `${dir}/cs-cardview.png` })

  // 3. Claim -> editor
  await page.evaluate(() => {
    const b = [...document.querySelectorAll("button")].find((x) => /this is me/i.test(x.textContent))
    b && b.click()
  })
  await wait(3000)
  await page.screenshot({ path: `${dir}/cs-editor.png` })

  // 4. Fill text (Text tool)
  await page.evaluate(() => {
    const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Text")
    b && b.click()
  })
  await wait(400)
  const inputs = await page.$$("aside input, aside textarea")
  if (inputs[0]) {
    await inputs[0].click({ clickCount: 3 })
    await inputs[0].type("Alex Rivera")
  }
  if (inputs[1]) await inputs[1].type("Product Engineer")
  if (inputs[2]) await inputs[2].type("Growth")
  await wait(600)

  // 5. Add a sticker (Stickers tool -> first emoji)
  await page.evaluate(() => {
    const b = [...document.querySelectorAll("button")].find((x) => /stickers/i.test(x.textContent))
    b && b.click()
  })
  await wait(400)
  await page.evaluate(() => {
    const grid = document.querySelector("aside .grid")
    const first = grid?.querySelector("button")
    first && first.click()
  })
  await wait(600)

  // 6. Draw a stroke (Draw tool -> drag across the card)
  await page.evaluate(() => {
    const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Draw")
    b && b.click()
  })
  await wait(400)
  const box = await page.$eval(".touch-none", (el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  })
  await page.mouse.move(box.x + box.w * 0.3, box.y + box.h * 0.82)
  await page.mouse.down()
  await page.mouse.move(box.x + box.w * 0.5, box.y + box.h * 0.72, { steps: 12 })
  await page.mouse.move(box.x + box.w * 0.7, box.y + box.h * 0.84, { steps: 12 })
  await page.mouse.up()
  await wait(600)
  await page.screenshot({ path: `${dir}/cs-editor-edited.png` })

  // 7. 3D preview
  await page.evaluate(() => {
    const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "3D")
    b && b.click()
  })
  await wait(3500)
  await page.screenshot({ path: `${dir}/cs-editor-3d.png` })

  console.log("DRIVE_OK")
  console.log(errors.length ? "PAGE_ERRORS:\n" + errors.slice(0, 20).join("\n") : "no page errors")
} finally {
  await browser.close()
}
