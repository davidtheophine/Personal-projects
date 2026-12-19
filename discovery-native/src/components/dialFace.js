import { Skia, matchFont } from '@shopify/react-native-skia'
import { DIAL, REGIONS } from '../data/regions.generated.js'
import { dialLayout } from '../lib/dial.js'
import { FAB } from '../config.js'

// How the globe's region dial is set: its names in SF, measured once, their places along the
// dial (lib/dial.js) and ready-to-draw text. Shared by the dial's touch handling (RegionDial)
// and its drawing (the explore grid's canvas, over the focus glass).
//
// The focus glass keeps one size on the globe (resizing it as the dial stepped could leave it
// blank on the phone), so every name sits in the same slot: DIAL_INNER, the widest name, which a
// long name like Regional Mexican keeps narrow by taking two lines.
export const DIAL_SIZE = 16 // pt
export const DIAL_FONT = matchFont({ fontFamily: '.AppleSystemUIFont', fontSize: DIAL_SIZE, fontWeight: '600' })
const widthOf = (text) => DIAL_FONT.getGlyphWidths(DIAL_FONT.getGlyphIDs(text)).reduce((a, w) => a + w, 0)

// each name's lines: one, or two split at its first space if it's wider than FAB.dialSplit
export const DIAL_TEXT = DIAL.map((i) => {
  const name = REGIONS[i].name
  const at = name.indexOf(' ')
  const parts = widthOf(name) > FAB.dialSplit && at > 0 ? [name.slice(0, at), name.slice(at + 1)] : [name]
  return parts.map((text, n) => ({
    blob: Skia.TextBlob.MakeFromText(text, DIAL_FONT),
    width: widthOf(text),
    dy: (n - (parts.length - 1) / 2) * FAB.dialLine, // from the line's middle
  }))
})
export const DIAL_INNER = Math.max(...DIAL_TEXT.map((lines) => Math.max(...lines.map((l) => l.width))))
export const DIAL_LAYOUT = dialLayout(
  DIAL_TEXT.map(() => DIAL_INNER),
  FAB.dialGap,
)
export const DIAL_PLACE = [] // where each region sits on the dial
DIAL.forEach((region, k) => (DIAL_PLACE[region] = k))
