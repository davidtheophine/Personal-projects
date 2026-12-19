import assert from 'node:assert/strict'
import { test } from 'node:test'

// devLinks.js imports react/react-native; test the parser by extracting it.
import { readFileSync } from 'node:fs'
const src = readFileSync(new URL('./devLinks.js', import.meta.url), 'utf8')
const body = src.slice(src.indexOf('export function parseHubLinks'))
const parseHubLinks = new Function(`${body.replace('export ', '')}; return parseHubLinks`)()

test('reads only hub* keys from a launch URL', () => {
  assert.deepEqual(parseHubLinks('exp://127.0.0.1:8093/--/?hub=letter-shelf&hubCover&open=0.4'), {
    hub: 'letter-shelf',
    hubCover: '',
  })
})

test("ignores Expo Go's own update URL", () => {
  assert.deepEqual(
    parseHubLinks('exp://u.expo.dev/abc?runtime-version=exposdk%3A58.0.0&channel-name=preview'),
    {},
  )
})

test('decodes values and survives a bad escape', () => {
  assert.deepEqual(parseHubLinks('x?hubFreeze=open%3A0.5&hubAt=%E0'), { hubFreeze: 'open:0.5', hubAt: '%E0' })
  assert.deepEqual(parseHubLinks(null), {})
})
