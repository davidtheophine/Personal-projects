#!/usr/bin/env node
// Makes a stub folder for each direction that has none yet (src/directions/<id>/) and writes the registry. A stub draws
// a placeholder phone and placeholder frames until its agent builds the direction. Never overwrites a direction.
// Usage: node tools/stubs.mjs
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
export const DIRS = [
  ["objects", "Studio objects", "Things you could hold"],
  ["home", "Home accessory", "It's part of your house, like your lights"],
  ["instrument", "Instrument", "Precision you can feel"],
  ["number", "The number", "Say one thing; a glance is enough"],
  ["poster", "Poster fields", "Every bag has a voice"],
  ["night", "Night console", "6 a.m., lights off"],
  ["print", "Roaster's print", "The card in the box"],
  ["player", "Now brewing", "Like your speakers"],
  ["liquid", "Taste you can see", "The interface is the coffee"],
  ["bold", "Bold illustration", "A friendly expert"],
]

const phone = (id, name) => `import { StatusBar } from "../../phone/kit"
import { useBrew } from "../../brew/useBrew"
import type { PhoneProps } from "../types"
import s from "./${id}.module.css"

/** ${name}: the phone, Home and the Brew sheet. A stub until its agent builds it */
export function Phone({ screen, state, bag, still, onScreen }: PhoneProps) {
  const brew = useBrew(state, { still })
  return (
    <div className={s.root}>
      <StatusBar />
      <div className={s.stub}>
        <p>${name}</p>
        <p>{screen === "brew" ? "Brew sheet" : brew.phase} · {bag.name}</p>
        <button type="button" onClick={() => onScreen?.(screen === "home" ? "brew" : "home")}>{screen === "home" ? "Brew sheet" : "Back"}</button>
      </div>
    </div>
  )
}
`
const css = (name) => `/* ${name}: every selector here is scoped to this direction (a CSS module), so ten can live on one canvas */
.root { position: absolute; inset: 0; background: #ffffff; color: #000000; font-family: "Inter", system-ui, sans-serif; padding: 0 16px; }
.stub { display: grid; place-content: center; gap: 8px; height: 80%; text-align: center; font-size: 17px; }
.stub button { padding: 10px 16px; border-radius: 999px; background: #000; color: #fff; }
`
const index = (id, name, idea) => `import { PhoneShot } from "../../board/Board"
import { STANDARD_FRAMES, type Direction, type FrameSpec } from "../types"
import { Phone } from "./Phone"

/** ${name}: its frames on the canvas. Ids are for keeps: votes and comments are filed under them */
const placeholder = (name: string) => () => <div style={{ display: "grid", placeItems: "center", height: "100%", font: "13px Inter", color: "#999" }}>{name}</div>

const frames: FrameSpec[] = [
  { id: "home-ready", name: "Home · Ready", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="ready" /> },
  { id: "home-brewing", name: "Home · Brewing", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="brewing" /> },
  ...STANDARD_FRAMES.filter((f) => f.must && f.group !== "Screens").map((f) => ({ id: f.id, name: f.name, group: f.group, w: 360, h: 240, fill: "#ffffff", render: placeholder(f.name) })),
]

export const direction: Direction = { id: ${JSON.stringify(id)}, name: ${JSON.stringify(name)}, idea: ${JSON.stringify(idea)}, Phone, frames }
`

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [id, name, idea] of DIRS) {
    const dir = path.join(ROOT, "src/directions", id)
    if (fs.existsSync(path.join(dir, "index.tsx"))) continue
    fs.mkdirSync(path.join(dir, "assets"), { recursive: true })
    fs.writeFileSync(path.join(dir, "assets/.gitkeep"), "")
    fs.writeFileSync(path.join(dir, "Phone.tsx"), phone(id, name))
    fs.writeFileSync(path.join(dir, `${id}.module.css`), css(name))
    fs.writeFileSync(path.join(dir, "index.tsx"), index(id, name, idea))
    fs.writeFileSync(path.join(dir, "NOTES.md"), `# ${name}\n\n${idea}.\n\n(Its agent writes the language here: tokens as Figma styles and variables, and each element's Figma recipe.)\n`)
    console.log("stub", id)
  }
  const imports = DIRS.map(([id]) => `import { direction as ${id} } from "./${id}"`).join("\n")
  fs.writeFileSync(
    path.join(ROOT, "src/directions/index.ts"),
    `${imports}
import type { Direction } from "./types"

/** Every direction, in the canvas's order (top to bottom). Ids are for keeps: the votes and comments are filed under them */
export const DIRECTIONS: Direction[] = [${DIRS.map(([id]) => id).join(", ")}]
export const directionOf = (id: string) => DIRECTIONS.find((d) => d.id === id) ?? DIRECTIONS[0]
`,
  )
}
