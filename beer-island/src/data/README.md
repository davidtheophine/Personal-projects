# src/data

Where the bars are, and which one the bottle points at. Pure modules (tested in Node) plus one hook.

| file | what it does |
|---|---|
| `geo.js` | great-circle maths: `distanceMetres`, `bearing`, `wrap180`/`wrap360`, `shortestDelta`, `destination`, `walkMinutes` (5 km/h), `formatDistance` ("260 m" / "1.2 km") |
| `overpass.js` | the OpenStreetMap client: `buildQuery`, pure `parseOverpass(json, origin)`, `fetchNearbyBars` |
| `fixtures.js` | real Toronto bars and `FIXTURE_ORIGIN`, for when live data can't be had |
| `nearby.js` | pure: ranking, the locked target, re-measuring as you walk, arrival with hysteresis, fixture origin |
| `useNearbyBars.js` | the hook: permission → fix → bars → target → follow |
| `index.js` | the public API for the app |

## The bar object

`{ id, name, lat, lon, distance /* m */, bearing /* deg clockwise from true north */, kind }`,
nearest first, at most 12. `kind` (`'bar' | 'pub' | 'biergarten' | 'brewery'`) is an extra. The
needle angle is `shortestDelta(facing, target.bearing)` (0 = ahead, + = right).

## useNearbyBars({ enabled, demo })

→ `{ status, reason, origin, bars, target, arrived }`

- `status`: `'idle'` (not enabled) → `'locating'` → `'loading'` → `'ready'`, or `'fallback'` at
  any point. `reason` says why it fell back: `'demo'`, `'denied'` (includes the web without
  permission), `'no-fix'` (no position within 6 s: the Simulator with no location set),
  `'offline'` (every Overpass mirror failed and nothing is cached), `'none-nearby'` (nothing
  within 5 km). `ActivityBridge`/`Phone.jsx` test `status === 'denied'`, which never happens:
  that's `reason === 'denied'` here, alongside fixture bars.
- The **target** is the nearest bar when the bars arrive. It stays fixed until `enabled` goes
  false: walking past a nearer bar re-ranks `bars` but never swaps the target.
- Location: one shared permission request (`../sensors/locationPermission.js`; v1's two hooks
  raced theirs). A Balanced fix or the watcher's first fix, whichever lands first. Then
  `watchPositionAsync` (High, 3 m), started only **after** the permission is granted. v1 checked
  the permission at mount, before the prompt had been answered, so its watcher never started on
  first launch. Once a fix of ≤ 100 m exists, worse ones are ignored.
- `arrived`: within 25 m, and stays true until 40 m (the gap is wider than GPS wobble).
- **Fallback** uses the fixtures. Measured from you if you're within 5 km of `FIXTURE_ORIGIN` (so
  downtown, Overpass down still gives true distances and keeps following you). From anywhere
  else, and always in demo, measured from `FIXTURE_ORIGIN`.

## Overpass

- POST to `overpass-api.de`, then `overpass.kumi.systems`, with a `User-Agent` (Overpass answers
  406 without one, and I saw it refuse curl's default too). Native and Node send one. Browsers
  can't, so the web build sends the browser's own. `overpass.kumi.systems` is now a CNAME of
  `overpass.private.coffee`, so that host is not a third mirror.
- 8 s per endpoint (AbortController), 15 s for the whole call. An error page (Overpass sends
  HTML even for `[out:json]`) or a "runtime error" remark counts as a failure and moves on.
- Query: named `amenity~"^(bar|pub|biergarten)$"` **plus a separate `craft=brewery` clause**
  (breweries are tagged `craft`, not `amenity`), nodes and ways, `out center`. 1.5 km first,
  5 km only if that's empty. Cafés are one regex away.
- `parseOverpass`: drops unnamed places, places ways at their centre, de-duplicates a brewpub
  drawn twice (same name within 75 m, the pub node wins), keeps the nearest 12.
- Cache: in memory, keyed by origin rounded to ~110 m, fresh for 15 min. When every mirror fails,
  the last good answer from within 1 km is used (`source: 'cache'`).

**Live check, 2026-12-03: no live data yet.** Four runs from Node over about 30 minutes (three
through this client, all with the User-Agent) all failed server-side. The main instance answered
502 ("currently at capacity. All query workers are busy and the request queue is full") or ran
out the 8 s. The kumi/private.coffee server answered 200 with an error page ("runtime error:
open64: 2 No such file or directory /opt/osm/db//osm3s_osm_base": its database dispatcher was
down). The client did what it should: one request per mirror, a readable error (in 1.5 s, or 9 s
when the main instance hung), then fixtures. The query is v1's working form plus `["name"]` and the `craft` clause, but it has
not been seen returning data. To repeat the check:

```sh
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON -e "
const { fetchNearbyBars } = await import('./src/data/overpass.js')
const { FIXTURE_ORIGIN } = await import('./src/data/fixtures.js')
const { bars, source } = await fetchNearbyBars(FIXTURE_ORIGIN)
console.log(source); for (const b of bars.slice(0, 5)) console.log(Math.round(b.distance), 'm', b.name)"
```

## Fixtures

v1's fourteen bars around Queen & Spadina (real, from OpenStreetMap; © OpenStreetMap
contributors, ODbL) plus **The Wheat Sheaf Tavern & Grill** at King & Bathurst, the long-name
case. Names run 4 to 30 characters, distances 150 m to about 1 km. `FIXTURE_ORIGIN` moved from
v1's Queen & Spadina (40 m from the Horseshoe: a "1 min" demo sitting on the 40 m arrival line)
to **Queen & Bathurst**. From there the demo target is Tequila Bookworm, 150 m (2 min) to the
east-north-east, and the runner-up is 490 m away, so the target is unambiguous.

The Wheat Sheaf's position and name are from memory, not yet checked against OSM: the live check
never returned data (its OSM name may be just "The Wheat Sheaf Tavern"). The phone layer already
uses the same long name for layout tests.

## Test

`npm test` runs `geo.test.mjs` (v1's 22 ported to `node:test`, plus walk/format/wrap/destination),
`nearby.test.mjs` (ranking, hysteresis, a synthetic walk to the bar, no target swap, fixture
sanity) and `overpass.test.mjs` (`parseOverpass` on `overpass.fixture.json`; the network through an
injected `fetch`: User-Agent, mirror order, timeout abort, error pages, cache, stale cache,
caller abort, the deadline, widening).
