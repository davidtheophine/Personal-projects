import { beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  buildQuery,
  clearOverpassCache,
  ENDPOINTS,
  fetchNearbyBars,
  parseOverpass,
  placesFromOverpass,
  USER_AGENT,
} from './overpass.js'
import { destination } from './geo.js'

const FIXTURE = JSON.parse(readFileSync(new URL('./overpass.fixture.json', import.meta.url), 'utf8'))
const QUEEN_AND_SPADINA = { lat: 43.6487, lon: -79.396 }

describe('buildQuery', () => {
  it('asks for named bars, pubs and biergartens, plus craft=brewery, as nodes and ways with centres', () => {
    const q = buildQuery(QUEEN_AND_SPADINA, 1500)
    assert.match(q, /^\[out:json\]\[timeout:\d+\];/)
    for (const type of ['node', 'way']) {
      assert.ok(q.includes(`${type}(around:1500,43.648700,-79.396000)["amenity"~"^(bar|pub|biergarten)$"]["name"];`), type)
      assert.ok(q.includes(`${type}(around:1500,43.648700,-79.396000)["craft"="brewery"]["name"];`), type)
    }
    assert.match(q, /out center;$/)
  })
})

describe('parseOverpass (fixture JSON)', () => {
  const bars = parseOverpass(FIXTURE, QUEEN_AND_SPADINA)

  it('returns the nearest 12, nearest first, every one a complete bar', () => {
    assert.equal(bars.length, 12)
    assert.equal(bars[0].name, 'Horseshoe Tavern')
    for (let i = 1; i < bars.length; i++) assert.ok(bars[i - 1].distance <= bars[i].distance)
    for (const b of bars) {
      assert.deepEqual(Object.keys(b).sort(), ['bearing', 'distance', 'id', 'kind', 'lat', 'lon', 'name'])
      assert.ok([b.lat, b.lon, b.distance, b.bearing].every(Number.isFinite))
    }
    assert.ok(Math.abs(bars[0].distance - 40) < 2, `Horseshoe at ${bars[0].distance} m`)
  })

  it('drops unnamed, blank-named, non-bar and coordinate-less elements', () => {
    const names = placesFromOverpass(FIXTURE).map((p) => p.name)
    assert.equal(names.length, 18)
    for (const gone of ['   ', 'Not A Bar Espresso', 'Pub Without A Centre']) assert.ok(!names.includes(gone), gone)
    assert.ok(!placesFromOverpass(FIXTURE).some((p) => p.id === 'n7000000001'))
  })

  it('places ways (and relations) at their centre, with typed ids', () => {
    const all = placesFromOverpass(FIXTURE)
    const bull = all.find((p) => p.name === 'The Black Bull')
    assert.deepEqual([bull.id, bull.lat, bull.lon], ['w26000001', 43.649601, -79.393261])
    assert.equal(all.find((p) => p.name === 'Steam Whistle Brewing').id, 'r7000000005')
  })

  it('keeps one of a brewpub drawn twice (POI node + brewery building), preferring the pub node', () => {
    const hops = placesFromOverpass(FIXTURE).filter((p) => /^bar hop brew/i.test(p.name))
    assert.equal(hops.length, 1)
    assert.deepEqual([hops[0].id, hops[0].kind], ['n4431124089', 'pub'])
  })

  it('tags breweries and biergartens by kind', () => {
    const all = placesFromOverpass(FIXTURE)
    assert.equal(all.find((p) => p.name === 'Bellwoods Brewery').kind, 'brewery')
    assert.equal(all.find((p) => p.name === 'Steam Whistle Biergarten').kind, 'biergarten')
  })

  it('honours `limit` and survives junk', () => {
    assert.equal(parseOverpass(FIXTURE, QUEEN_AND_SPADINA, { limit: 3 }).length, 3)
    for (const junk of [null, {}, { elements: null }, { elements: [null, 7, { type: 'node' }] }]) {
      assert.deepEqual(parseOverpass(junk, QUEEN_AND_SPADINA), [])
    }
  })
})

// --- the network, with a fake fetch -----------------------------------------------------------

const ok = (json) => async () => ({ ok: true, status: 200, text: async () => JSON.stringify(json) })
const status = (code, body = '') => async () => ({ ok: false, status: code, text: async () => body })
const xml = (body) => async () => ({ ok: true, status: 200, text: async () => body })
const hang = () => (_url, init) =>
  new Promise((_, reject) => {
    init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })))
  })
function fakeFetch(...handlers) {
  const calls = []
  const impl = (url, init) => {
    calls.push({ url, init })
    return handlers[Math.min(calls.length - 1, handlers.length - 1)](url, init)
  }
  impl.calls = calls
  return impl
}

describe('fetchNearbyBars', () => {
  beforeEach(() => clearOverpassCache())

  it('POSTs the query as a form, with a User-Agent (Overpass 406s without one)', async () => {
    const fetch = fakeFetch(ok(FIXTURE))
    const res = await fetchNearbyBars(QUEEN_AND_SPADINA, { fetch })
    assert.equal(res.source, 'overpass')
    assert.equal(res.bars.length, 12)
    const { url, init } = fetch.calls[0]
    assert.equal(url, ENDPOINTS[0])
    assert.equal(init.method, 'POST')
    assert.equal(init.headers['User-Agent'], USER_AGENT)
    assert.match(init.headers['Content-Type'], /^application\/x-www-form-urlencoded/)
    assert.equal(decodeURIComponent(init.body.replace(/^data=/, '')), buildQuery(QUEEN_AND_SPADINA, 1500))
  })

  it('answers a second ask for the same spot from memory', async () => {
    const fetch = fakeFetch(ok(FIXTURE))
    await fetchNearbyBars(QUEEN_AND_SPADINA, { fetch })
    const again = await fetchNearbyBars({ lat: 43.64872, lon: -79.39603 }, { fetch })
    assert.equal(fetch.calls.length, 1)
    assert.equal(again.source, 'cache')
    assert.equal(again.bars[0].name, 'Horseshoe Tavern')
  })

  it('moves on to the mirror after an HTTP error', async () => {
    const fetch = fakeFetch(status(429), ok(FIXTURE))
    const res = await fetchNearbyBars(QUEEN_AND_SPADINA, { fetch })
    assert.deepEqual(fetch.calls.map((c) => c.url), ENDPOINTS.slice(0, 2))
    assert.equal(res.source, 'overpass')
  })

  it("reads Overpass's XML error page (sent even for [out:json]) and moves on", async () => {
    // what overpass.kumi.systems actually sent on 2026-12-03, trimmed
    const page = '<?xml version="1.0" encoding="UTF-8"?>\n<html><head><title>OSM3S Response</title></head><body>\n<p>The data included in this document is from www.openstreetmap.org. The data is made available under ODbL.</p>\n<p><strong style="color:#FF0000">Error</strong>: runtime error: open64: 2 No such file or directory /opt/osm/db//osm3s_osm_base Dispatcher_Client::1 </p>\n</body></html>'
    const fetch = fakeFetch(status(502, '<html><body><h1>502 Bad Gateway</h1></body></html>'), xml(page))
    await assert.rejects(fetchNearbyBars(QUEEN_AND_SPADINA, { fetch }), (err) => {
      assert.match(err.message, /overpass-api\.de: HTTP 502: 502 Bad Gateway/)
      assert.match(err.message, /overpass\.kumi\.systems: not JSON: runtime error: open64: 2 No such file or directory \/opt\/osm\/db\/\/osm3s_osm_base/)
      return true
    })
  })

  it('aborts a hung endpoint after the timeout and tries the mirror', async () => {
    const fetch = fakeFetch(hang(), ok(FIXTURE))
    const t0 = Date.now()
    const res = await fetchNearbyBars(QUEEN_AND_SPADINA, { fetch, timeoutMs: 40 })
    assert.ok(Date.now() - t0 < 1000)
    assert.equal(fetch.calls[0].init.signal.aborted, true)
    assert.equal(fetch.calls[1].url, ENDPOINTS[1])
    assert.equal(res.bars.length, 12)
  })

  it("doesn't wait out a hung server: the mirror starts alongside it after hedgeMs and wins", async () => {
    const fetch = fakeFetch(hang(), ok(FIXTURE))
    const t0 = Date.now()
    const res = await fetchNearbyBars(QUEEN_AND_SPADINA, { fetch, timeoutMs: 3000, hedgeMs: 60 })
    const took = Date.now() - t0
    assert.ok(took >= 55 && took < 600, `answered after ${took} ms`)
    assert.equal(fetch.calls[1].url, ENDPOINTS[1])
    assert.equal(fetch.calls[0].init.signal.aborted, true, 'the hung one is cancelled')
    assert.equal(res.source, 'overpass')
    assert.equal(res.bars.length, 12)
  })

  it('a healthy main server answers alone (the mirror is never asked)', async () => {
    const slowOk = (json, ms) => () => new Promise((r) => setTimeout(() => r({ ok: true, status: 200, text: async () => JSON.stringify(json) }), ms))
    const fetch = fakeFetch(slowOk(FIXTURE, 20), ok(FIXTURE))
    await fetchNearbyBars(QUEEN_AND_SPADINA, { fetch, hedgeMs: 200 })
    await new Promise((r) => setTimeout(r, 260))
    assert.equal(fetch.calls.length, 1)
  })

  it('treats a 200 with a runtime-error remark as a failure', async () => {
    const busy = { remark: 'runtime error: Query timed out in "query" at line 3 after 9 seconds.', elements: [] }
    const fetch = fakeFetch(ok(busy), ok(FIXTURE))
    const res = await fetchNearbyBars(QUEEN_AND_SPADINA, { fetch })
    assert.equal(fetch.calls.length, 2)
    assert.equal(res.bars.length, 12)
  })

  it('throws when every mirror fails and nothing is cached, naming them', async () => {
    const fetch = fakeFetch(status(504), hang())
    await assert.rejects(fetchNearbyBars(QUEEN_AND_SPADINA, { fetch, timeoutMs: 30 }), (err) => {
      assert.match(err.message, /overpass-api\.de: HTTP 504/)
      assert.match(err.message, /overpass\.kumi\.systems: timed out after 30 ms/)
      return true
    })
    assert.equal(fetch.calls.length, ENDPOINTS.length, 'no retry at the wider radius when the servers are down')
  })

  it('gives up on time: hung mirrors share one overall deadline', async () => {
    const fetch = fakeFetch(hang())
    const t0 = Date.now()
    await assert.rejects(fetchNearbyBars(QUEEN_AND_SPADINA, { fetch, timeoutMs: 1000, deadlineMs: 300 }), /out of time|timed out/)
    assert.ok(Date.now() - t0 < 700, `took ${Date.now() - t0} ms`)
  })

  it('falls back to the last good answer from within a kilometre when the mirrors fail', async () => {
    await fetchNearbyBars(QUEEN_AND_SPADINA, { fetch: fakeFetch(ok(FIXTURE)), now: () => 0 })
    const moved = destination(QUEEN_AND_SPADINA, 180, 400)
    const res = await fetchNearbyBars(moved, { fetch: fakeFetch(status(503)), now: () => 10 * 3600e3 })
    assert.equal(res.source, 'cache')
    assert.ok(res.bars[0].distance < 400, 're-ranked from where you are now')
    const far = destination(QUEEN_AND_SPADINA, 180, 3000)
    await assert.rejects(fetchNearbyBars(far, { fetch: fakeFetch(status(503)) }))
  })

  it('stops at once when the caller aborts', async () => {
    const ctrl = new AbortController()
    const fetch = fakeFetch(hang(), ok(FIXTURE))
    const pending = fetchNearbyBars(QUEEN_AND_SPADINA, { fetch, signal: ctrl.signal })
    setTimeout(() => ctrl.abort(), 10)
    await assert.rejects(pending, { name: 'AbortError' })
    assert.equal(fetch.calls.length, 1)
  })

  it('widens to 5 km only when the walkable radius is genuinely empty', async () => {
    const fetch = fakeFetch(ok({ elements: [] }), ok(FIXTURE))
    const res = await fetchNearbyBars(QUEEN_AND_SPADINA, { fetch })
    assert.match(decodeURIComponent(fetch.calls[1].init.body), /around:5000,/)
    assert.equal(res.bars.length, 12)
    clearOverpassCache()
    const nothing = await fetchNearbyBars(QUEEN_AND_SPADINA, { fetch: fakeFetch(ok({ elements: [] })) })
    assert.deepEqual(nothing, { bars: [], source: 'overpass' })
  })
})
