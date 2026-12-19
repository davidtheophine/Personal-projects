import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  ARRIVE_ENTER_M,
  ARRIVE_EXIT_M,
  fixtureBars,
  fixtureOrigin,
  follow,
  lockTarget,
  measure,
  nearestBar,
  nextArrived,
  rankBars,
} from './nearby.js'
import { FIXTURE_BARS, FIXTURE_ORIGIN } from './fixtures.js'
import { bearing, destination, distanceMetres } from './geo.js'

const isBar = (b) =>
  typeof b.id === 'string' &&
  typeof b.name === 'string' &&
  b.name.length > 0 &&
  [b.lat, b.lon, b.distance, b.bearing].every(Number.isFinite) &&
  b.bearing >= 0 &&
  b.bearing < 360

describe('rankBars / measure', () => {
  it('measures every place from the origin and sorts nearest first', () => {
    const ranked = rankBars(FIXTURE_BARS, FIXTURE_ORIGIN, 50)
    assert.equal(ranked.length, FIXTURE_BARS.length)
    for (const b of ranked) assert.ok(isBar(b), JSON.stringify(b))
    for (let i = 1; i < ranked.length; i++) assert.ok(ranked[i - 1].distance <= ranked[i].distance)
    const b = ranked[3]
    assert.equal(b.distance, distanceMetres(FIXTURE_ORIGIN, b))
    assert.equal(b.bearing, bearing(FIXTURE_ORIGIN, b))
  })

  it('keeps at most `limit`, 12 by default, and breaks ties by name', () => {
    assert.equal(rankBars(FIXTURE_BARS, FIXTURE_ORIGIN).length, 12)
    const p = { lat: 43.65, lon: -79.4 }
    const tied = rankBars([{ ...p, id: 'b', name: 'Bravo' }, { ...p, id: 'a', name: 'Alpha' }], FIXTURE_ORIGIN)
    assert.deepEqual(tied.map((t) => t.name), ['Alpha', 'Bravo'])
  })

  it('does not mutate its input', () => {
    const before = JSON.stringify(FIXTURE_BARS)
    rankBars(FIXTURE_BARS, { lat: 43.7, lon: -79.4 })
    measure(FIXTURE_BARS[0], FIXTURE_ORIGIN)
    assert.equal(JSON.stringify(FIXTURE_BARS), before)
  })
})

describe('nearestBar', () => {
  it('finds the nearest in an unsorted list, null for none', () => {
    const bars = [{ id: 'a', distance: 300 }, { id: 'b', distance: 40 }, { id: 'c', distance: 90 }]
    assert.equal(nearestBar(bars).id, 'b')
    assert.equal(nearestBar([]), null)
    assert.equal(nearestBar(null), null)
  })
})

describe('nextArrived (hysteresis)', () => {
  it('arrives inside 25 m and only leaves past 40 m', () => {
    assert.equal(ARRIVE_ENTER_M, 25)
    assert.equal(ARRIVE_EXIT_M, 40)
    const walk = [120, 60, 30, 25.5, 25, 32, 39.9, 40, 41, 35, 26, 24.9]
    const seen = []
    let arrived = false
    for (const d of walk) seen.push((arrived = nextArrived(arrived, d)))
    assert.deepEqual(seen, [false, false, false, false, true, true, true, true, false, false, false, true])
  })

  it('keeps its state on a missing distance', () => {
    assert.equal(nextArrived(true, NaN), true)
    assert.equal(nextArrived(false, undefined), false)
  })
})

describe('fixtures', () => {
  it('are real-looking, varied, and include the long name for layout', () => {
    const names = FIXTURE_BARS.map((b) => b.name)
    assert.equal(new Set(FIXTURE_BARS.map((b) => b.id)).size, FIXTURE_BARS.length, 'unique ids')
    assert.ok(names.includes('The Wheat Sheaf Tavern & Grill'))
    assert.ok(Math.min(...names.map((n) => n.length)) <= 6, 'a short name')
    assert.ok(Math.max(...names.map((n) => n.length)) >= 28, 'a long name')
    const d = FIXTURE_BARS.map((b) => distanceMetres(FIXTURE_ORIGIN, b))
    assert.ok(Math.min(...d) < 250 && Math.max(...d) > 600, `distances ${Math.min(...d)}..${Math.max(...d)}`)
    for (const b of FIXTURE_BARS) assert.ok(distanceMetres(FIXTURE_ORIGIN, b) < 1500, `${b.name} is downtown`)
  })

  it('fixtureBars ranks them from where you stand', () => {
    const bars = fixtureBars()
    assert.equal(bars.length, 12)
    assert.ok(bars.every(isBar))
  })

  it('fixtureOrigin uses a downtown position as is, and pretends from anywhere else', () => {
    assert.equal(fixtureOrigin(null), FIXTURE_ORIGIN)
    const kingAndBathurst = { lat: 43.6438, lon: -79.4027 }
    assert.deepEqual(fixtureOrigin(kingAndBathurst), kingAndBathurst)
    assert.equal(fixtureOrigin({ lat: 51.5072, lon: -0.1276 }), FIXTURE_ORIGIN) // London
    assert.equal(fixtureOrigin({ lat: NaN, lon: 0 }), FIXTURE_ORIGIN)
  })
})

describe('lockTarget / follow (a walk to the bar)', () => {
  it('locks the nearest bar as the target', () => {
    const s = lockTarget(FIXTURE_BARS, FIXTURE_ORIGIN)
    assert.equal(s.target.id, s.bars[0].id)
    assert.ok(isBar(s.target))
    assert.equal(s.arrived, s.target.distance <= ARRIVE_ENTER_M)
  })

  it('walks up to the target: distance falls, bearing holds, arrival trips at 25 m', () => {
    const start = destination(FIXTURE_ORIGIN, 200, 300) // 300 m south-south-west of the corner
    let s = lockTarget(FIXTURE_BARS, start)
    const target = s.target
    const firstDistance = target.distance
    let pos = start
    let arrivedAt = null
    for (let step = 0; step < 200 && arrivedAt == null; step++) {
      pos = destination(pos, bearing(pos, target), 5)
      s = follow(s, pos)
      assert.equal(s.target.id, target.id)
      if (s.arrived) arrivedAt = s.target.distance
    }
    assert.ok(firstDistance > 100)
    assert.ok(arrivedAt != null && arrivedAt <= ARRIVE_ENTER_M && arrivedAt > ARRIVE_ENTER_M - 5, `arrived at ${arrivedAt}`)
    // wander off: still "arrived" at 35 m, gone again past 40 m
    const away = (m) => follow(s, destination(target, 90, m))
    s = away(35)
    assert.equal(s.arrived, true)
    s = away(45)
    assert.equal(s.arrived, false)
  })

  it('never swaps the target mid-walk, even when another bar becomes nearer', () => {
    let s = lockTarget(FIXTURE_BARS, FIXTURE_ORIGIN)
    const locked = s.target.id
    const other = s.bars[s.bars.length - 1] // the furthest bar
    s = follow(s, destination(other, 0, 10)) // stand right next to it
    assert.equal(s.bars[0].id, other.id, 'the list re-ranks')
    assert.equal(s.target.id, locked, 'the target does not')
    assert.ok(s.target.distance > 100)
  })
})
