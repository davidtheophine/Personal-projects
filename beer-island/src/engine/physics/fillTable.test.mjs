import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FillTable, cavitySlices, segmentArea, solveOffset, totalVolume, volumeBelow } from './fillTable.js'
import { cavityVolume } from '../profile.js'

test('segment area: empty, half and full', () => {
  assert.equal(segmentArea(2, -3), 0)
  assert.ok(Math.abs(segmentArea(2, 0) - (Math.PI * 4) / 2) < 1e-9)
  assert.ok(Math.abs(segmentArea(2, 2) - Math.PI * 4) < 1e-9)
})

for (const kind of ['longneck', 'tallclear', 'steinie', 'heritage', 'belgian', 'euro', 'swingtop']) {
  test(`${kind}: the cavity holds a real bottle's worth (330–420 mL, or ~0.5 L for the Euro)`, () => {
    const ml = cavityVolume(kind) / 1000
    const [lo, hi] = kind === 'euro' ? [490, 560] : [330, 420]
    assert.ok(ml > lo && ml < hi, `${ml} mL`)
  })

  test(`${kind}: the solved plane holds exactly the fill, at every tilt`, () => {
    const sl = cavitySlices(kind)
    const V = totalVolume(sl)
    for (const fill of [0.3, 0.55, 0.72, 0.9]) {
      for (let deg = 0; deg <= 180; deg += 15) {
        const psi = (deg * Math.PI) / 180
        const d = solveOffset(sl, psi, fill, V)
        const v = volumeBelow(sl, psi, d)
        assert.ok(Math.abs(v / V - fill) < 0.002, `${kind} fill ${fill} at ${deg}°: ${v / V}`)
      }
    }
  })

  test(`${kind}: the interpolated table matches the exact solve between degrees`, () => {
    const t = new FillTable(kind, 0.72)
    for (const deg of [0.5, 13.3, 47.7, 90.2, 133.9, 179.4]) {
      const psi = (deg * Math.PI) / 180
      const n = [Math.sin(psi), Math.cos(psi), 0]
      const exact = solveOffset(t.sl, psi, 0.72, t.vTotal)
      assert.ok(Math.abs(t.offset(n) - exact) < 0.3, `${deg}°: ${t.offset(n)} vs ${exact}`)
    }
  })
}

test('the table is the same for any azimuth (the bottle is round)', () => {
  const t = new FillTable('longneck', 0.6)
  const psi = 1.1
  const a = t.offset([Math.sin(psi), Math.cos(psi), 0])
  const b = t.offset([0, Math.cos(psi), Math.sin(psi)])
  assert.ok(Math.abs(a - b) < 1e-9)
})

test('tables are cached per kind and fill, and match a fresh build', () => {
  const a = FillTable.get('steinie', 0.7)
  assert.equal(FillTable.get('steinie', 0.7), a)
  assert.notEqual(FillTable.get('steinie', 0.71), a)
  const fresh = new FillTable('steinie', 0.7)
  for (let i = 0; i < fresh.steps; i += 15) assert.equal(a.table[i], fresh.table[i])
  assert.equal(cavitySlices('euro', 200), cavitySlices('euro', 200))
})
