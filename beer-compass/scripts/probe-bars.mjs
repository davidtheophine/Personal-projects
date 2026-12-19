// Verifies the Overpass client against the live API (there is no way to unit-test someone
// else's server). Prints what the app would actually show.
//
//   node scripts/probe-bars.mjs [lat] [lon]
import { fetchNearbyBars } from '../../beer-compass-native/src/data/overpass.js'
import { formatDistance, walkMinutes } from '../../beer-compass-native/src/lib/geo.js'

const lat = Number(process.argv[2] || 43.6487)
const lon = Number(process.argv[3] || -79.396)

const { bars, source } = await fetchNearbyBars({ lat, lon })
console.log(`source: ${source}  results: ${bars.length}`)
for (const b of bars) {
  const tag = [b.kind, b.cuisine, b.patio && 'patio'].filter(Boolean).join(' · ')
  console.log(`  ${formatDistance(b.metres).padStart(8)}  ${String(walkMinutes(b.metres)).padStart(2)} min  ${b.name}  (${tag})`)
}
if (!bars.length) {
  console.error('PROBE_FAIL: no bars from either the API or the fixtures')
  process.exit(1)
}
console.log('PROBE_OK')
