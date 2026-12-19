import { CATALOGUE } from './catalogue.generated.js'
import { START_ARTIST } from './curated.js'

// Every album on the grid (see scripts/build-catalogue.mjs): its genre, a representative
// artist and song, and its position on the Every Noise genre map (x, y 0..1). Indexed in
// board order, so album i sits in board cell i.
export const GENRE_POINTS = CATALOGUE.map(({ genre, artist, song, x, y }) => ({ name: genre, artist, song, x, y }))

// Plain [x,y] array for use inside reanimated worklets (serializable).
export const POINT_XY = GENRE_POINTS.map((g) => [g.x, g.y])

// The album the grid opens on: Frank Ocean · White Ferrari.
export const INITIAL_ALBUM = Math.max(
  0,
  GENRE_POINTS.findIndex((g) => g.artist === START_ARTIST),
)
