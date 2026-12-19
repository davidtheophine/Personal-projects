import { ALL_COFFEES, SCANNED, START_LIBRARY } from "../data"
import type { BottomPart, R5Ctx } from "../types"
import { Carousel, END } from "./carousel"
import { Library } from "./library"
import { Scan } from "./scan"

/**
 * The coffees: the carousel under the sentence (coffee), the library, the home of every coffee you have and have had
 * (library: the menu's Coffees row), and a new bag (scan, scan-reading, scan-found) on a sheet over the page that
 * opened it. One look now, his picks (In focus): Specimens and Rows are gone. NOTES.md has the tokens.
 */
const LOOKS = [{ id: "focus", label: "In focus", note: "His carousel; the library as his flat cards two across; the camera on a sheet over the app" }]

function Bottom(ctx: R5Ctx) {
  if (ctx.view === "library") return <Library {...ctx} />
  if (ctx.view.startsWith("scan")) return <Scan {...ctx} />
  return <Carousel {...ctx} />
}

const WITH_GAYO = [...START_LIBRARY, "gayo"]
const WITH_KIAMBU = [...START_LIBRARY, SCANNED]

export const part: BottomPart = {
  id: "coffees",
  name: "Coffees",
  looks: LOOKS,
  views: ["coffee", "library", "scan", "scan-reading", "scan-found"],
  noSheet: ["library", "scan", "scan-reading", "scan-found"],
  shots: [
    /* the carousel */
    { view: "coffee", id: "coffee-geisha", name: "Geisha in focus", flow: "coffees", group: "The coffees" },
    { view: "coffee", id: "coffee-pink", name: "Pink Bourbon in focus", flow: "coffees", group: "The coffees", order: { coffee: "pink" } },
    { view: "coffee", id: "coffee-gayo", name: "Gayo in focus, a dark roast on black", flow: "coffees", group: "The coffees", order: { coffee: "gayo" }, library: WITH_GAYO },
    { view: "coffee", id: "coffee-scan", name: "At the end: scan a bag, the one card with glass", flow: "coffees", group: "The coffees", order: { viewing: END.scan } },
    { view: "coffee", id: "coffee-library", name: "At the end: all coffees", flow: "coffees", group: "The coffees", order: { viewing: END.library } },
    /* the library: the menu's Coffees */
    { view: "library", name: "Three yours, six had before", flow: "coffees", group: "Library" },
    { view: "library", id: "library-long", name: "All nine yours, Gayo in the order", flow: "coffees", group: "Library", library: ALL_COFFEES.map((c) => c.id), order: { coffee: "gayo" } },
    /* a new bag, on a sheet over the page that opened it */
    { view: "scan", name: "The camera, over the library", flow: "scan", group: "Camera", from: "library" },
    { view: "scan", id: "scan-over-carousel", name: "The camera, over the carousel", flow: "scan", group: "Camera", from: "coffee", order: { viewing: END.scan } },
    { view: "scan-reading", name: "Reading the label", flow: "scan", group: "Reading", from: "library" },
    { view: "scan-found", name: "Kiambu AA, its recipe set", flow: "scan", group: "Found", from: "library" },
    { view: "library", id: "added-library", name: "Added: Kiambu AA among your coffees", flow: "scan", group: "Used", library: WITH_KIAMBU },
    { view: "sentence", id: "used-sentence", name: "Brew it: Kiambu AA in the sentence, now", flow: "scan", group: "Used", order: { coffee: SCANNED, when: null }, library: WITH_KIAMBU },
    { view: "coffee", id: "used-carousel", name: "Kiambu AA joins your coffees", flow: "scan", group: "Used", order: { coffee: SCANNED }, library: WITH_KIAMBU },
  ],
  Bottom,
}
