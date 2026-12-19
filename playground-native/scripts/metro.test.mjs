import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

const HUB = resolve(new URL('..', import.meta.url).pathname)
const require = createRequire(join(HUB, 'package.json'))
const config = require('./metro.config.js')
const SHIM = join(HUB, 'src', 'hub', 'shims', 'safe-area-context.js')

const resolveFrom = (origin, name) =>
  config.resolver.resolveRequest(
    { originModulePath: join(HUB, origin), resolveRequest: () => ({ type: 'default' }) },
    name,
    'ios',
  )

test("a prototype's safe-area import gets the passthrough shim", () => {
  assert.deepEqual(resolveFrom('prototypes/letter-shelf/App.js', 'react-native-safe-area-context'), {
    type: 'sourceFile',
    filePath: SHIM,
  })
  assert.equal(resolveFrom('prototypes/sand-drawing/src/components/SandView.jsx', 'react-native-safe-area-context').filePath, SHIM)
})

test('the hub itself, and the shim, get the real package', () => {
  assert.deepEqual(resolveFrom('App.js', 'react-native-safe-area-context'), { type: 'default' })
  assert.deepEqual(resolveFrom('src/hub/shims/safe-area-context.js', 'react-native-safe-area-context'), { type: 'default' })
})

test('nothing else is redirected', () => {
  assert.deepEqual(resolveFrom('prototypes/island-dj/App.js', 'react-native'), { type: 'default' })
})
