import { BAG_ORDER, STATES } from "./brew/data"
import { DIRECTIONS } from "./directions"
import type { Prototype } from "./frame/types"
import { R2_DIRECTIONS } from "./round2"
import { CV_DIRECTIONS } from "./coffee"
import { HOME_STATES } from "./round2/types"
import { BrewScreen, HomeScreen } from "./screens/Phone"
import { R2Screen } from "./screens/R2Phone"
import { R3Screen } from "./screens/R3Phone"
import { PARTS, R3_DIRECTIONS, ownerOf } from "./round3"
import { SKINS } from "./round3/skins"
import type { View } from "./round3/types"
import { THREE } from "./coffee/data"
import { R4Screen } from "./screens/R4Phone"
import { KEYS as R4_KEYS, R4_DIRECTIONS, SIDEBAR as R4_SIDEBAR, VIEW_LABEL as R4_LABEL } from "./round4"
import { SKINS as R4_SKINS } from "./round4/skins"
import { MACHINE_STATES } from "./round4/data"
import { R5Screen } from "./screens/R5Phone"
import { KEYS as R5_KEYS, R5_DIRECTIONS, SIDEBAR as R5_SIDEBAR, VIEW_LABEL as R5_LABEL } from "./round5"
import { SKINS as R5_SKINS } from "./round5/skins"
import { MACHINE_STATES as R5_MACHINE_STATES } from "./round5/data"

/** Round 3's screens in the sidebar: each a view the app starts on. Ids are for keeps */
const R3_SCREENS: { title: string; screens: [View, string][] }[] = [
  { title: "Make me…", screens: [["home", "Home"], ["sentence", "The sentence"], ["cups", "Cups"], ["drink", "Drink"], ["coffee", "Coffee"], ["when", "When"]] },
  { title: "The machine", screens: [["level-water", "Water"], ["level-coffee", "Coffee amount"], ["level-milk", "Milk"]] },
  { title: "Brewing", screens: [["brewing", "Brewing"], ["scheduled", "Scheduled"], ["done", "Ready to pour"]] },
  { title: "A coffee", screens: [["coffee-info", "A coffee"]] },
]
const ALL_VIEWS: View[] = R3_SCREENS.flatMap((g) => g.screens.map(([id]) => id))

const BAG_PILL = { geisha: "Geisha", hambela: "Hambela", pink: "Pink Bourbon" } as const

/**
 * Ondo: the companion app for a grind-and-brew coffee machine, explored in rounds. Each round is a tab: the app,
 * clickable, with its canvas (a Figma-like page laying the round out, each frame with a ✓ and a ✗ in data/votes.json,
 * open to comments) behind Canvas in the bar, on or off (David, Dec 18: "simple have round1, round 2 etc and then give
 * me the option to turn on the canvas and off"). The last round opens first.
 *
 * - Round 1: ten visual directions. The app is the clickable Home and Brew sheet; "Round 1 canvas" puts every
 *   direction's frames on one page.
 * - Round 2: the home screen, in four directions grown from the ones he liked (Studio objects, Night console, Taste
 *   you can see, Instrument). The app is Home with its sheets; "Round 2 canvas" has every state and sheet of the four,
 *   under /r2.
 * - Round 3: the app in his own direction (his Figma: the machine on a pale top sheet, an editable sentence, Brew), the
 *   coffees drawn as Contour. Built from parts (src/round3/), each with its looks: the app has a pill per part picking
 *   its look; "Round 3 canvas" lays every look of every part out as phones, under /r3.
 * - Round 4: the whole app in his picks from round 3 (Smoked glass, the ruler, the wheels, In focus, Rings with its
 *   steps, the coffee's key), every flow: first run, make me…, brewing, the taste check, schedule, coffees, a new bag,
 *   settings and care, the lock screen. "Round 4 canvas" lays the flows out as rows of phones, under /r4.
 * - Round 5: his round-4 votes and comments, and a menu tying it together (his "how do I get to the screen with the
 *   coffees"): the menu button at Home's top left opens a side sheet, as Wealthsimple's, to every page that changes
 *   something about the machine: the coffees, your brews, care, settings. "Round 5 canvas" is under /r5.
 *
 * Ids are for keeps: votes and comments are filed under the version, screen, direction and frame ids. Labels may change.
 */
export const PROTOTYPE: Prototype = {
  title: "Ondo",
  commenter: "David",
  credit: "Round 5: tied together by a menu",
  mark: "coffee",
  versions: [
    {
      id: "screens",
      label: "Round 1",
      credit: "Round 1: ten directions",
      icon: "smartphone",
      groups: [
        {
          title: "The app",
          screens: [
            { id: "home", label: "Home", component: HomeScreen },
            { id: "brew", label: "Brew sheet", component: BrewScreen },
          ],
        },
      ],
      sidebarIterations: true,
      iterations: DIRECTIONS.map((d) => ({ id: d.id, label: d.name, note: d.idea, picks: { direction: d.id } })),
      choices: [
        { id: "direction", label: "Direction", options: DIRECTIONS.map((d) => ({ id: d.id, label: d.name })), default: DIRECTIONS[0].id },
        { id: "state", label: "State", options: STATES.map(({ id, label }) => ({ id, label })), default: "ready" },
        { id: "bag", label: "Bag", options: BAG_ORDER.map((id) => ({ id, label: BAG_PILL[id] })), default: "geisha" },
      ],
      // the round's canvas: Canvas in the bar turns it on and off (GUIDE.md, "A round's canvas")
      canvas: {
        id: "canvas",
        label: "Round 1 canvas",
        credit: "Round 1: ten directions",
        icon: "layout-grid",
        device: "desktop",
        address: "ondo.app/round-1",
        groups: [
          {
            title: "The canvas",
            screens: [
              { id: "all", label: "All directions", route: "/" },
              { id: "by-element", label: "By element", route: "/by-element" },
            ],
          },
          { title: "Directions", screens: DIRECTIONS.map((d) => ({ id: `d-${d.id}`, label: d.name, route: `/d/${d.id}` })) },
        ],
      },
    },
    {
      id: "r2",
      label: "Round 2",
      credit: "Round 2: the home screen, four directions",
      icon: "smartphone",
      groups: [
        {
          title: "Home",
          screens: [
            { id: "home", label: "Home", component: R2Screen },
            { id: "settings", label: "Settings sheet", component: R2Screen },
            { id: "brew", label: "Brew sheet", component: R2Screen },
            { id: "coffee", label: "Coffee sheet", component: R2Screen },
            { id: "scan", label: "Scan a bag", component: R2Screen },
          ],
        },
      ],
      sidebarIterations: true,
      iterations: R2_DIRECTIONS.map((d) => ({ id: d.id, label: d.name, note: d.idea, picks: { direction: d.id } })),
      choices: [
        { id: "direction", label: "Direction", options: R2_DIRECTIONS.map((d) => ({ id: d.id, label: d.name })), default: R2_DIRECTIONS[0].id },
        { id: "state", label: "State", options: HOME_STATES.map(({ id, label }) => ({ id, label })), default: "ready" },
        { id: "bag", label: "Coffee", options: BAG_ORDER.map((id) => ({ id, label: BAG_PILL[id] })), default: "geisha" },
      ],
      // the round's canvas: Canvas in the bar turns it on and off (GUIDE.md, "A round's canvas")
      canvas: {
        id: "r2-canvas",
        label: "Round 2 canvas",
        credit: "Round 2: the home screen in four directions, and the coffee seen eight ways",
        icon: "layout-grid",
        device: "desktop",
        address: "ondo.app/round-2",
        groups: [
          {
            title: "The canvas",
            screens: [
              { id: "all", label: "All directions", route: "/r2" },
              { id: "by-element", label: "By element", route: "/r2/by-element" },
            ],
          },
          { title: "Directions", screens: R2_DIRECTIONS.map((d) => ({ id: `d-${d.id}`, label: d.name, route: `/r2/d/${d.id}` })) },
          { title: "The coffee", screens: CV_DIRECTIONS.map((d) => ({ id: `d-${d.id}`, label: d.name.replace("Coffee · ", ""), route: `/r2/d/${d.id}` })) },
        ],
      },
    },
    {
      id: "r3",
      label: "Round 3",
      credit: "Round 3: Make me 2 cups of Geisha",
      icon: "smartphone",
      groups: R3_SCREENS.map((g) => ({ title: g.title, screens: g.screens.map(([id, label]) => ({ id, label, component: R3Screen })) })),
      choices: [
        ...PARTS.filter((p) => p.looks.length > 1).map((p) => ({
          id: `r3-${p.id}`,
          label: p.name,
          options: p.looks.map((l) => ({ id: l.id, label: l.label })),
          default: p.looks[0].id,
          screens: p.id === "sheet" ? ALL_VIEWS.filter((v) => v !== "coffee-info") : ALL_VIEWS.filter((v) => ownerOf(v).id === p.id),
        })),
        ...(SKINS.length > 1 ? [{ id: "r3-skin", label: "Material", options: SKINS.map((k) => ({ id: k.id, label: k.label })), default: "flat" }] : []),
        { id: "r3-coffee", label: "Coffee", options: THREE.map((c) => ({ id: c.id, label: BAG_PILL[c.id as keyof typeof BAG_PILL] ?? c.name })), default: "geisha", screens: ["sentence", "coffee", "coffee-info", "brewing", "scheduled", "done"] },
      ],
      // the round's canvas: Canvas in the bar turns it on and off (GUIDE.md, "A round's canvas")
      canvas: {
        id: "r3-canvas",
        label: "Round 3 canvas",
        credit: "Round 3: his direction, every part in its looks",
        icon: "layout-grid",
        device: "desktop",
        address: "ondo.app/round-3",
        groups: [
          { title: "The canvas", screens: [{ id: "all", label: "Every part", route: "/r3" }] },
          { title: "Parts", screens: R3_DIRECTIONS.map((d) => ({ id: d.id.replace("r3-", "p-"), label: d.name, route: `/r3/d/${d.id}` })) },
        ],
      },
    },
    {
      id: "r4",
      label: "Round 4",
      credit: "Round 4: every flow",
      icon: "smartphone",
      groups: R4_SIDEBAR.map((g) => ({ title: g.title, screens: g.views.map((id) => ({ id, label: R4_LABEL[id], component: R4Screen })) })),
      choices: [
        // a pill per key screen, on its views: its ideas (src/round4/keys.tsx); every other screen is in its pick
        ...R4_KEYS.map((k) => ({
          id: `r4-k-${k.id}`,
          label: k.name,
          options: k.ideas.map((i) => ({ id: i.id, label: i.label })),
          default: k.ideas[0].id,
          screens: k.views,
        })),
        { id: "r4-skin", label: "Material", options: R4_SKINS.map((k) => ({ id: k.id, label: k.label })), default: R4_SKINS[0].id },
        { id: "r4-coffee", label: "Coffee", options: THREE.map((c) => ({ id: c.id, label: BAG_PILL[c.id as keyof typeof BAG_PILL] ?? c.name })), default: "geisha" },
        { id: "r4-machine", label: "Machine", options: MACHINE_STATES.map((m) => ({ id: m.id, label: m.label })), default: "ready", screens: ["home", "sentence"] },
      ],
      // the round's canvas: Canvas in the bar turns it on and off (GUIDE.md, "A round's canvas")
      canvas: {
        id: "r4-canvas",
        label: "Round 4 canvas",
        credit: "Round 4: every flow, in his picks",
        icon: "layout-grid",
        device: "desktop",
        address: "ondo.app/round-4",
        groups: [
          { title: "The canvas", screens: [{ id: "all", label: "Every flow", route: "/r4" }] },
          { title: "Flows", screens: R4_DIRECTIONS.map((d) => ({ id: d.id.replace("r4-", "f-"), label: d.name, route: `/r4/d/${d.id}` })) },
        ],
      },
    },
    {
      id: "r5",
      label: "Round 5",
      credit: "Round 5: tied together by a menu",
      icon: "smartphone",
      groups: R5_SIDEBAR.map((g) => ({ title: g.title, screens: g.views.map((id) => ({ id, label: R5_LABEL[id], component: R5Screen })) })),
      choices: [
        // a pill per key screen, on its views: its ideas (src/round5/keys.tsx); every other screen is in its pick
        // (a key screen down to one idea, Home since the usuals went, has no pill: nothing to pick)
        ...R5_KEYS.filter((k) => k.ideas.length > 1).map((k) => ({
          id: `r5-k-${k.id}`,
          label: k.name,
          options: k.ideas.map((i) => ({ id: i.id, label: i.label })),
          default: k.ideas[0].id,
          screens: k.views,
        })),
        // one material now (Lit glass, his 18 Dec pick), so no Material pill; it comes back if a second one does
        ...(R5_SKINS.length > 1 ? [{ id: "r5-skin", label: "Material", options: R5_SKINS.map((k) => ({ id: k.id, label: k.label })), default: R5_SKINS[0].id }] : []),
        { id: "r5-coffee", label: "Coffee", options: THREE.map((c) => ({ id: c.id, label: BAG_PILL[c.id as keyof typeof BAG_PILL] ?? c.name })), default: "geisha" },
        { id: "r5-machine", label: "Machine", options: R5_MACHINE_STATES.map((m) => ({ id: m.id, label: m.label })), default: "ready", screens: ["home", "sentence", "menu", "care"] },
      ],
      // the round's canvas: Canvas in the bar turns it on and off (GUIDE.md, "A round's canvas")
      canvas: {
        id: "r5-canvas",
        label: "Round 5 canvas",
        credit: "Round 5: every flow, tied together by a menu",
        icon: "layout-grid",
        device: "desktop",
        address: "ondo.app/round-5",
        groups: [
          { title: "The canvas", screens: [{ id: "all", label: "Every flow", route: "/r5" }] },
          { title: "Flows", screens: R5_DIRECTIONS.map((d) => ({ id: d.id.replace("r5-", "f-"), label: d.name, route: `/r5/d/${d.id}` })) },
        ],
      },
    },
  ],
}
