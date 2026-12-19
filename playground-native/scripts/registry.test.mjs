import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

const HUB = resolve(new URL('..', import.meta.url).pathname)
const registry = readFileSync(join(HUB, 'src/hub/registry.js'), 'utf8')
const sources = JSON.parse(readFileSync(join(HUB, 'scripts/sources.json'), 'utf8'))
const ids = [...registry.matchAll(/id: '([a-z-]+)'/g)].map((m) => m[1])

test('every card has a source, a loader for its own folder, and no duplicates', () => {
  assert.equal(ids.length, 5)
  assert.equal(new Set(ids).size, ids.length)
  for (const id of ids) {
    assert.ok(sources[id], `${id} missing from scripts/sources.json`)
    assert.ok(registry.includes(`require('../../prototypes/${id}/App')`), `${id}'s loader points elsewhere`)
  }
})

test("titles and taglines match each prototype's share.json", (t) => {
  for (const id of ids) {
    const share = resolve(HUB, sources[id], 'share.json')
    if (!existsSync(share)) {
      t.diagnostic(`${id}: source workspace not here, skipped`)
      continue
    }
    const { name, tagline } = JSON.parse(readFileSync(share, 'utf8'))
    assert.ok(registry.includes(`title: '${name}'`), `${id}: title should be "${name}"`)
    assert.ok(registry.includes(`tagline: '${tagline}'`), `${id}: tagline should be "${tagline}"`)
  }
})
