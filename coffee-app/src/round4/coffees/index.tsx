import { ALL_COFFEES, SCANNED, START_LIBRARY } from "../data"
import type { BottomPart, R4Ctx, Shot } from "../types"
import { Carousel, END } from "./carousel"
import { Library } from "./library"
import { Scan } from "./scan"

/**
 * The coffees: the carousel under the sentence (coffee), the library of every coffee you have and have had (library),
 * and a new bag (scan, scan-reading, scan-found). The carousel is his pick, In focus, in every look; the looks are
 * the alternatives for the library and the scanner. NOTES.md has each look and its tokens.
 */
const LOOKS = [
  { id: "focus", label: "In focus", note: "His carousel; the library as his cards two across; the camera takes the top sheet's place, the sentence and the bar under it" },
  { id: "specimens", label: "Specimens", note: "The library as bare Contours three across, numbered like specimen plates; the camera fills the phone and what it read is a ruled specimen label" },
  { id: "rows", label: "Rows", note: "The library as a list: each coffee small, with its roast and the recipe the machine uses; the scanner as In focus" },
]

function Bottom(ctx: R4Ctx) {
  if (ctx.view === "library") return <Library {...ctx} />
  if (ctx.view.startsWith("scan")) return <Scan {...ctx} />
  return <Carousel {...ctx} />
}

const WITH_GAYO = [...START_LIBRARY, "gayo"]
const WITH_KIAMBU = [...START_LIBRARY, SCANNED]
const CAROUSEL: Shot["looks"] = ["focus"]
const SCANNERS: Shot["looks"] = ["focus", "specimens"]

export const part: BottomPart = {
  id: "coffees",
  name: "Coffees",
  looks: LOOKS,
  views: ["coffee", "library", "scan", "scan-reading", "scan-found"],
  noSheet: ["library", "scan", "scan-reading", "scan-found"],
  shots: [
    /* the carousel: his pick, the same in every look */
    { view: "coffee", id: "coffee-geisha", name: "Geisha in focus", flow: "coffees", group: "The coffees", looks: CAROUSEL },
    { view: "coffee", id: "coffee-pink", name: "Pink Bourbon in focus", flow: "coffees", group: "The coffees", order: { coffee: "pink" }, looks: CAROUSEL },
    { view: "coffee", id: "coffee-gayo", name: "Gayo in focus, a dark roast on black", flow: "coffees", group: "The coffees", order: { coffee: "gayo" }, library: WITH_GAYO, looks: CAROUSEL },
    { view: "coffee", id: "coffee-scan", name: "At the end: scan a bag", flow: "coffees", group: "The coffees", order: { viewing: END.scan }, looks: CAROUSEL },
    { view: "coffee", id: "coffee-library", name: "At the end: all coffees", flow: "coffees", group: "The coffees", order: { viewing: END.library }, looks: CAROUSEL },
    /* the library, in each look */
    { view: "library", name: "Three yours, six had before", flow: "coffees", group: "Library", from: "coffee" },
    { view: "library", id: "library-long", name: "All nine yours, Gayo in the order", flow: "coffees", group: "Library", from: "coffee", library: ALL_COFFEES.map((c) => c.id), order: { coffee: "gayo" } },
    /* a new bag */
    { view: "scan", name: "The camera", flow: "scan", group: "Camera", from: "coffee", looks: SCANNERS },
    { view: "scan-reading", name: "Reading the label", flow: "scan", group: "Reading", from: "scan", looks: SCANNERS },
    { view: "scan-found", name: "Kiambu AA, its recipe set", flow: "scan", group: "Found", from: "scan-reading", looks: SCANNERS },
    { view: "sentence", id: "used-sentence", name: "Kiambu AA in the sentence", flow: "scan", group: "Used", order: { coffee: SCANNED }, library: WITH_KIAMBU, looks: CAROUSEL },
    { view: "coffee", id: "used-carousel", name: "Kiambu AA joins your coffees", flow: "scan", group: "Used", order: { coffee: SCANNED }, library: WITH_KIAMBU, looks: CAROUSEL },
  ],
  Bottom,
}
