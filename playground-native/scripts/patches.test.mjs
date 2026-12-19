import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { test } from 'node:test'

const HUB = resolve(new URL('..', import.meta.url).pathname)

test("every patch still applies to a fresh copy of its prototype", () => {
  const r = spawnSync(process.execPath, ['scripts/import.mjs', '--check'], { cwd: HUB, encoding: 'utf8' })
  assert.equal(r.status, 0, r.stdout + r.stderr)
})
