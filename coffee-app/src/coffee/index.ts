import { direction as radar } from "./radar"
import { direction as wheel } from "./wheel"
import { direction as sliders } from "./sliders"
import { direction as blob } from "./blob"
import { direction as map } from "./map"
import { direction as colour } from "./colour"
import { direction as contour } from "./contour"
import { direction as aura } from "./aura"
import type { CoffeeDirection } from "./types"

/** The coffee track's directions, in the canvas's order, under round 2's four Home rows. Ids are for keeps */
export const CV_DIRECTIONS: CoffeeDirection[] = [radar, wheel, sliders, blob, map, colour, contour, aura]
