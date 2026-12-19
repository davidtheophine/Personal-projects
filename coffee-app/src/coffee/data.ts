import { BAGS } from "../brew/data"
import type { Attribute, AttributeId, Coffee, Family, FamilyId, Roast, RoastId } from "./types"

/* ---------- colour engine: OKLab and OKLCH, gamut-mapped (nothing greys or browns on the way) ---------- */

type Lab = [number, number, number]
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toByte = (c: number) => Math.round(Math.max(0, Math.min(1, c <= 0.0031308 ? 12.92 * c : 1.055 * Math.max(0, c) ** (1 / 2.4) - 0.055)) * 255)
export function toLab(hex: string): Lab {
  const [r, g, b] = [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
function labToLinear([L, a, b]: Lab): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
}
export const fromLab = (lab: Lab): string => "#" + labToLinear(lab).map((c) => toByte(c).toString(16).padStart(2, "0")).join("").toUpperCase()
/** a to b at t (0–1), mixed in OKLab (for anything that isn't a family ramp) */
export const mixHex = (a: string, b: string, t: number) => { const A = toLab(a), B = toLab(b); return fromLab([0, 1, 2].map((i) => A[i] + (B[i] - A[i]) * t) as Lab) }

const rad = (h: number) => (h * Math.PI) / 180
const lchLab = ([L, C, H]: LCH): Lab => [L, C * Math.cos(rad(H)), C * Math.sin(rad(H))]
const inGamut = (lch: LCH) => labToLinear(lchLab(lch)).every((v) => v >= -0.0005 && v <= 1.0005)
/** An OKLCH colour as hex, its chroma eased down until it fits sRGB */
export function lchHex(lch: LCH): string {
  let [L, C, H] = lch
  if (!inGamut([L, C, H])) {
    let lo = 0, hi = C
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (inGamut([L, mid, H])) lo = mid; else hi = mid }
    C = lo
  }
  return fromLab(lchLab([L, C, H]))
}
const hueStep = (a: number, b: number) => ((b - a + 540) % 360) - 180
const lchMix = (a: LCH, b: LCH, u: number): LCH => {
  const H = a[1] < 0.005 ? b[2] : b[1] < 0.005 ? a[2] : (a[2] + hueStep(a[2], b[2]) * u + 360) % 360
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, H]
}
function rampAt(id: FamilyId, t: number, dark: boolean): LCH {
  const w = WHEEL[id], mid = dark ? w.onDark : w.colour
  const deep = dark ? w.deepDark : w.deep
  const x = Math.max(0, Math.min(1, t))
  if (x > 0.5) return lchMix(mid, deep, (x - 0.5) / 0.5)
  // a family whose pale is nearly grey (the navy's) keeps its chroma up through the middle, so it never goes slate
  const u = x / 0.5, m = lchMix(w.pale, mid, u)
  return [m[0], m[1] + (w.lift ?? 0) * Math.sin(Math.PI * u), m[2]]
}

/** A family's tone along its ramp: 0 its pale, 0.5 its colour, 1 its deep (on black, its dark steps). Pale and
 * deepen only with this, never by mixing toward grey, black or white */
export const tone = (id: FamilyId, t: number, dark = false) => lchHex(rampAt(id, t, dark))
/** How deep a roast sits on the ramps: a light roast stays light and luminous, a dark one goes deep */
export const roastDepth = (id: RoastId) => ({ light: 0.34, "light-medium": 0.46, medium: 0.58, "medium-dark": 0.7, dark: 0.82 })[id]


/**
 * The coffee's visual system, shared by every direction: a family's colour is what it tastes of, a roast is how deep,
 * the measures are its shape.
 *
 * His verdicts (17 December): "the brown is really ugly"; "your choice of colors in general is just really bad…
 * gradients within the same color, variants of the same color, or colors closer to each other on the wheel… colors
 * too far apart give a very muddy middle". So the colour is built on colour theory, after his gradient references:
 *
 * - **One wheel, in tasting order.** The families sit round the hue wheel the way their flavours neighbour (lemon,
 *   then aqua tea, navy roast, indigo berry, lilac flowers, wine cocoa, raspberry fruit), so related flavours are
 *   neighbouring colours.
 * - **Ramps that shift hue as they deepen**, like his strips: pale and a touch warmer at one end, deep and cooler at
 *   the other (`tone`), in OKLCH, so a ramp never greys.
 * - **One gradient per coffee** (`coffeeStops`): its families from lightest to deepest, each holding its colour in
 *   its share, blended straight where they're neighbours on the wheel, and through white where they're far apart (or
 *   where the blend would pass through orange), as his Gemini, Libra and Pisces strips do. The roast sets how deep the
 *   whole gradient sits (`roastDepth`).
 *
 * - **On black, nothing sinks.** Its steps are lighter (the navy becomes a denim blue), so every tone a coffee uses
 *   keeps 3:1 against the black, and the families that share a coffee stay apart for colour-blind eyes (8.5+ at
 *   every roast depth, where Gayo's navy and wine used to meet at 0.9).
 *
 * The flat colours pass the dataviz validator on every pair (light: colour-blind 9.1, normal 19+; black: 8.4 and 15.8,
 * with words always beside a mark). Lemon and the navy sit outside its chart bands on purpose (pale and deep).
 */
type LCH = [number, number, number]
/** Each family's ramp in OKLCH: pale, colour, deep on a light ground; its colour and deep steps on black (lighter,
 * so the deep end never sinks into the black: every tone a coffee uses keeps 3:1 against it) */
const WHEEL: Record<FamilyId, { pale: LCH; colour: LCH; deep: LCH; onDark: LCH; deepDark: LCH; lift?: number }> = {
  citrus: { pale: [0.97, 0.07, 103], colour: [0.91, 0.165, 101], deep: [0.84, 0.165, 92], onDark: [0.91, 0.165, 101], deepDark: [0.84, 0.165, 92] },
  herbal: { pale: [0.96, 0.05, 172], colour: [0.8, 0.125, 180], deep: [0.55, 0.1, 205], onDark: [0.8, 0.125, 180], deepDark: [0.55, 0.1, 205] },
  roast: { pale: [0.93, 0.025, 255], colour: [0.28, 0.1, 266], deep: [0.22, 0.07, 272], onDark: [0.54, 0.12, 250], deepDark: [0.48, 0.12, 268], lift: 0.03 },
  berry: { pale: [0.93, 0.05, 278], colour: [0.53, 0.2, 281], deep: [0.36, 0.16, 290], onDark: [0.66, 0.19, 281], deepDark: [0.54, 0.19, 290] },
  floral: { pale: [0.95, 0.045, 318], colour: [0.77, 0.125, 309], deep: [0.52, 0.17, 300], onDark: [0.8, 0.125, 309], deepDark: [0.52, 0.17, 300] },
  cocoa: { pale: [0.93, 0.055, 352], colour: [0.46, 0.17, 343], deep: [0.36, 0.14, 340], onDark: [0.53, 0.17, 350], deepDark: [0.49, 0.16, 340] },
  fruit: { pale: [0.95, 0.045, 8], colour: [0.67, 0.19, 12], deep: [0.48, 0.17, 5], onDark: [0.7, 0.18, 12], deepDark: [0.5, 0.18, 6] },
}
const NAMES: { id: FamilyId; name: string; examples: string[] }[] = [
  { id: "floral", name: "Floral", examples: ["Jasmine", "Rose", "Hibiscus", "Lavender"] },
  { id: "citrus", name: "Citrus", examples: ["Lemon", "Bergamot", "Grapefruit", "Lime"] },
  { id: "fruit", name: "Fruit", examples: ["White peach", "Strawberry", "Cherry", "Red apple", "Plum"] },
  { id: "berry", name: "Berry & wine", examples: ["Blueberry", "Blackcurrant", "Red wine"] },
  { id: "herbal", name: "Tea & herbal", examples: ["Black tea", "Green tea", "Mint"] },
  { id: "cocoa", name: "Caramel & cocoa", examples: ["Cane sugar", "Honey", "Milk chocolate", "Hazelnut"] },
  { id: "roast", name: "Roast & spice", examples: ["Cedar", "Clove", "Tobacco", "Smoke"] },
]
export const FAMILIES: Family[] = NAMES.map((n) => {
  const w = WHEEL[n.id]
  return { ...n, colour: lchHex(w.colour), dark: lchHex(w.onDark), ramp: [lchHex(w.pale), lchHex(w.colour), lchHex(w.deep)], rampDark: [lchHex(w.pale), lchHex(w.onDark), lchHex(w.deepDark)] }
})
export const familyOf = (id: FamilyId) => FAMILIES.find((f) => f.id === id)!
export const familyColour = (id: FamilyId, dark = false) => (dark ? familyOf(id).dark : familyOf(id).colour)

export const ATTRIBUTES: Attribute[] = [
  { id: "acidity", name: "Acidity", low: "Soft", high: "Bright" },
  { id: "sweetness", name: "Sweetness", low: "Dry", high: "Sweet" },
  { id: "body", name: "Body", low: "Light", high: "Full" },
  { id: "bitterness", name: "Bitterness", low: "Mild", high: "Bitter" },
  { id: "aroma", name: "Aroma", low: "Quiet", high: "Fragrant" },
]

/** Roast levels, light to dark, on the roast family's own ramp: ice blue to navy, blue all the way (never slate or grey-brown) */
const ROAST_STEPS: [RoastId, string, number, number][] = [["light", "Light", 0.12, 0.03], ["light-medium", "Light-medium", 0.32, 0.14], ["medium", "Medium", 0.52, 0.27], ["medium-dark", "Medium-dark", 0.72, 0.4], ["dark", "Dark", 0.9, 0.5]]
export const ROASTS: Roast[] = ROAST_STEPS.map(([id, name, level, t]) => ({ id, name, level, tone: lchHex(rampAt("roast", t, false)) }))
export const roastOf = (id: RoastId) => ROASTS.find((r) => r.id === id)!

const WHITE: LCH = [0.985, 0, 0]
const crossesOrange = (h1: number, h2: number) => { const d = hueStep(h1, h2); for (let k = 1; k < 24; k++) { const h = (h1 + (d * k) / 24 + 360) % 360; if (h > 38 && h < 88) return true } return false }
/** How two families meet: "direct" when they're neighbours on the wheel (≤ 88° apart, clear of orange), else
 * "white": far-apart colours meet through white, never through a muddy middle */
export function meets(a: FamilyId, b: FamilyId): "direct" | "white" {
  if (a === b) return "direct"
  const ha = WHEEL[a].colour[2], hb = WHEEL[b].colour[2]
  return Math.abs(hueStep(ha, hb)) <= 88 && !crossesOrange(ha, hb) ? "direct" : "white"
}

type Stop = { at: number; lch: LCH }
const ease = (u: number) => u * u * (3 - 2 * u)
function sampleStops(stops: Stop[], x: number): LCH {
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i], b = stops[i + 1]
    if (x >= a.at && x <= b.at) return lchMix(a.lch, b.lch, ease((x - a.at) / Math.max(1e-6, b.at - a.at)))
  }
  return stops[stops.length - 1].lch
}
/** Dense hex stops (every 1/24), so SVG's and Figma's sRGB blending between them stays true to the OKLCH path */
const dense = (stops: Stop[], n = 24) => Array.from({ length: n + 1 }, (_, i) => ({ at: i / n, colour: lchHex(sampleStops(stops, i / n)) }))

/** The stops for a gradient from family a to family b (straight across, or through white), as hex + offset 0–1 */
export function pairStops(a: FamilyId, b: FamilyId, dark = false): { colour: string; at: number }[] {
  const A = rampAt(a, 0.5, dark), B = rampAt(b, 0.5, dark)
  const stops: Stop[] = meets(a, b) === "direct" ? [{ at: 0, lch: A }, { at: 1, lch: B }] : [{ at: 0, lch: A }, { at: 0.36, lch: rampAt(a, 0.16, dark) }, { at: 0.5, lch: WHITE }, { at: 0.64, lch: rampAt(b, 0.16, dark) }, { at: 1, lch: B }]
  return dense(stops, 16)
}

function coffeeStopList(c: Coffee, dark: boolean): Stop[] {
  const t = roastDepth(c.roast)
  const order = [...c.families].sort((x, y) => rampAt(y.family, t, dark)[0] - rampAt(x.family, t, dark)[0])
  const stops: Stop[] = [{ at: 0, lch: rampAt(order[0].family, Math.max(0.08, t - 0.28), dark) }]
  let pos = 0
  order.forEach((f, i) => {
    const p0 = pos, p1 = pos + f.weight
    stops.push({ at: (p0 + p1) / 2, lch: rampAt(f.family, t, dark) })
    const next = order[i + 1]
    if (next && meets(f.family, next.family) === "white") {
      const span = Math.min(f.weight, next.weight) * 0.42
      stops.push({ at: p1 - span * 0.55, lch: rampAt(f.family, 0.16, dark) }, { at: p1, lch: WHITE }, { at: p1 + span * 0.55, lch: rampAt(next.family, 0.16, dark) })
    }
    pos = p1
  })
  stops.push({ at: 1, lch: rampAt(order[order.length - 1].family, Math.min(0.97, t + 0.22), dark) })
  return stops.sort((x, y) => x.at - y.at)
}
/** The coffee's one gradient, lightest to deepest: its families in proportion, neighbours blended, far ones through
 * white, the roast setting the depth. Use it for every gradient, so a coffee looks the same in every form */
export const coffeeStops = (c: Coffee, dark = false) => dense(coffeeStopList(c, dark))
/** One colour from the coffee's gradient, at x (0 lightest … 1 deepest): for steps, rings and bands */
export const coffeeTone = (c: Coffee, x: number, dark = false) => lchHex(sampleStops(coffeeStopList(c, dark), Math.max(0, Math.min(1, x))))

/* ---------- the machine's settings, from the roast and the process ---------- */

const TEMP: Record<RoastId, number> = { light: 94, "light-medium": 93, medium: 92, "medium-dark": 90, dark: 88 }
const BLOOM: Record<RoastId, number> = { light: 45, "light-medium": 40, medium: 35, "medium-dark": 30, dark: 30 }
const GRIND: Record<RoastId, string> = { light: "Medium-fine", "light-medium": "Medium", medium: "Medium", "medium-dark": "Medium-coarse", dark: "Medium-coarse" }
const WILD: Record<string, number> = { Washed: 0.15, Honey: 0.4, "Wet-hulled": 0.6, Natural: 0.7, "Anaerobic natural": 0.92 }

function settingsFor(roast: RoastId, process: string): Coffee["settings"] {
  const fermented = process === "Natural" || process === "Anaerobic natural" || process === "Wet-hulled"
  const ratio = process === "Washed" ? (roast === "light" || roast === "light-medium" ? "1:16.5" : roast === "medium" ? "1:16" : "1:15.5") : process === "Natural" ? "1:15.5" : process === "Wet-hulled" ? "1:15" : "1:16"
  return { tempC: TEMP[roast] - (fermented ? 1 : 0), bloomS: BLOOM[roast] + (process === "Anaerobic natural" ? 5 : 0), grind: GRIND[roast], ratio }
}

function whyFor(roast: RoastId, process: string) {
  const r = { light: "hotter and finer for a light roast", "light-medium": "just off the boil for a light-medium roast", medium: "the middle of everything for a medium roast", "medium-dark": "cooler and coarser for a darker roast", dark: "cooler and coarser for a dark roast" }[roast]
  const p = process === "Anaerobic natural" ? ", with a longer bloom for the ferment" : process === "Natural" || process === "Wet-hulled" ? `, a degree cooler for a ${process.toLowerCase()}` : ""
  const s = r + p
  return s[0].toUpperCase() + s.slice(1)
}

/** "94° · 45 s · Medium-fine": the settings as one quiet line */
export const settingsLine = (c: Coffee) => `${c.settings.tempC}° · ${c.settings.bloomS} s · ${grindWord(c)}`
/** The grind as words. Keep tabular figures off any line with words in it: in Inter they widen the hyphen ("Medium - fine") */
export const grindWord = (c: Coffee) => c.settings.grind
/** "94 °C · 45 s bloom · Medium-fine grind · 1:16.5": the long form, where there's room */
export const settingsLong = (c: Coffee) => `${c.settings.tempC} °C · ${c.settings.bloomS} s bloom · ${grindWord(c)} grind · ${c.settings.ratio}`

/* ---------- the coffees ---------- */

const WEIGHTS = [0.45, 0.33, 0.22]

type Spec = Omit<Coffee, "families" | "axes" | "settings" | "why">

function coffee(s: Spec): Coffee {
  const by = new Map<FamilyId, number>()
  s.notes.forEach((n, i) => by.set(n.family, (by.get(n.family) ?? 0) + (WEIGHTS[i] ?? 0.1)))
  const total = [...by.values()].reduce((a, b) => a + b, 0)
  const families = [...by.entries()].map(([family, w]) => ({ family, weight: w / total })).sort((a, b) => b.weight - a.weight)
  const t = s.taste
  const bright = Math.min(1, Math.max(0, 0.5 + (t.acidity - (t.body + t.bitterness) / 2) / 2))
  // wild comes from the process, nudged by what it tastes of: berries and fruit pull it wild, flowers and citrus clean
  // (so two washed coffees don't share one place on the map)
  const w = (id: FamilyId) => families.find((f) => f.family === id)?.weight ?? 0
  const wild = Math.min(0.97, Math.max(0.03, (WILD[s.process] ?? 0.5) + 0.25 * (w("fruit") + w("berry") - w("citrus") - w("floral"))))
  return { ...s, families, axes: { bright, wild }, settings: settingsFor(s.roast, s.process), why: whyFor(s.roast, s.process) }
}

const taste = (acidity: number, sweetness: number, body: number, bitterness: number, aroma: number): Record<AttributeId, number> => ({ acidity, sweetness, body, bitterness, aroma })
const fromBag = (id: keyof typeof BAGS) => {
  const b = BAGS[id]
  return { id: b.id, name: b.name, roaster: b.roaster, region: b.region, country: b.country, process: b.process, variety: b.variety, label: { colour: b.label.colour, ink: b.label.ink } }
}

/** The three bags the prototype brews (the same as Home's), then six more he's had: the library */
export const COFFEES: Coffee[] = [
  coffee({
    ...fromBag("geisha"),
    roast: "light",
    notes: [{ word: "Jasmine", family: "floral" }, { word: "Bergamot", family: "citrus" }, { word: "White peach", family: "fruit" }],
    taste: taste(0.8, 0.65, 0.35, 0.12, 0.9),
  }),
  coffee({
    ...fromBag("hambela"),
    roast: "light-medium",
    notes: [{ word: "Blueberry", family: "berry" }, { word: "Cacao nib", family: "cocoa" }, { word: "Rose", family: "floral" }],
    taste: taste(0.6, 0.8, 0.6, 0.25, 0.75),
  }),
  coffee({
    ...fromBag("pink"),
    roast: "light",
    notes: [{ word: "Strawberry", family: "fruit" }, { word: "Hibiscus", family: "floral" }, { word: "Cane sugar", family: "cocoa" }],
    taste: taste(0.7, 0.9, 0.5, 0.1, 0.85),
  }),
  coffee({
    id: "kiambu", name: "Kiambu AA", roaster: "Northline Roasters", region: "Kiambu", country: "Kenya", process: "Washed", variety: "SL28", roast: "light",
    label: { colour: "#4F46D8", ink: "#FFFFFF" },
    notes: [{ word: "Blackcurrant", family: "berry" }, { word: "Grapefruit", family: "citrus" }, { word: "Black tea", family: "herbal" }],
    taste: taste(0.95, 0.5, 0.55, 0.22, 0.65),
  }),
  coffee({
    id: "nyamasheke", name: "Nyamasheke", roaster: "Low Tide Coffee", region: "Nyamasheke", country: "Rwanda", process: "Washed", variety: "Red Bourbon", roast: "light-medium",
    label: { colour: "#4FC6B6", ink: "#141414" },
    notes: [{ word: "Red apple", family: "fruit" }, { word: "Black tea", family: "herbal" }, { word: "Lemon", family: "citrus" }],
    taste: taste(0.7, 0.6, 0.45, 0.2, 0.55),
  }),
  coffee({
    id: "tarrazu", name: "Tarrazú Honey", roaster: "Kite Hill Coffee", region: "Tarrazú", country: "Costa Rica", process: "Honey", variety: "Catuaí", roast: "light-medium",
    label: { colour: "#F0548A", ink: "#141414" },
    notes: [{ word: "Apricot", family: "fruit" }, { word: "Honey", family: "cocoa" }, { word: "Almond", family: "cocoa" }],
    taste: taste(0.55, 0.8, 0.55, 0.2, 0.5),
  }),
  coffee({
    id: "huehue", name: "Huehuetenango", roaster: "Low Tide Coffee", region: "Huehuetenango", country: "Guatemala", process: "Washed", variety: "Bourbon", roast: "medium",
    label: { colour: "#932070", ink: "#FFFFFF" },
    notes: [{ word: "Milk chocolate", family: "cocoa" }, { word: "Plum", family: "fruit" }, { word: "Brown sugar", family: "cocoa" }],
    taste: taste(0.45, 0.7, 0.65, 0.38, 0.45),
  }),
  coffee({
    id: "mogiana", name: "Mogiana Natural", roaster: "Northline Roasters", region: "Mogiana", country: "Brazil", process: "Natural", variety: "Yellow Bourbon", roast: "medium-dark",
    label: { colour: "#324978", ink: "#FFFFFF" },
    notes: [{ word: "Hazelnut", family: "cocoa" }, { word: "Dark chocolate", family: "cocoa" }, { word: "Dried cherry", family: "fruit" }],
    taste: taste(0.25, 0.6, 0.85, 0.6, 0.4),
  }),
  coffee({
    id: "gayo", name: "Gayo Wet-Hulled", roaster: "Kite Hill Coffee", region: "Aceh", country: "Indonesia", process: "Wet-hulled", variety: "Ateng", roast: "dark",
    label: { colour: "#112359", ink: "#FFFFFF" },
    notes: [{ word: "Cedar", family: "roast" }, { word: "Clove", family: "roast" }, { word: "Dark cocoa", family: "cocoa" }],
    taste: taste(0.12, 0.35, 0.95, 0.8, 0.5),
  }),
]
export const coffeeOf = (id: string) => COFFEES.find((c) => c.id === id) ?? COFFEES[0]
/** The three the prototype is about (Geisha, Hambela Natural, Pink Bourbon Thermal Shock: the long name is the test) */
export const THREE: Coffee[] = COFFEES.slice(0, 3)
/** The one in the machine, in the library and on Home */
export const IN_MACHINE = "geisha"
/** coffeeTone for ink on pale paper: the same hue, its lightness capped so the pale and through-white parts still read */
export const coffeePaperTone = (c: Coffee, x: number, maxL = 0.8) => {
  const [l, ch, h] = sampleStops(coffeeStopList(c, false), Math.max(0, Math.min(1, x)))
  return lchHex([Math.min(l, maxL), ch, h])
}
