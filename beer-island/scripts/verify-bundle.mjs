// Bundling smoke test, plus the checks `expo export` alone can't make.
//
// `expo export` proves every module RESOLVES; it never evaluates one. A module whose top level
// throws on Hermes bundles perfectly and dies the moment a phone loads it. That's how three's
// CommonJS shim (it calls `process.emitWarning`, which Hermes lacks) red-screened Beer Compass
// v1. So: export, then assert the known landmines are absent from the bundle.
//
//   node scripts/verify-bundle.mjs
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const BUNDLE_DIR = 'dist/_expo/static/js/ios'
const FORBIDDEN = [
  {
    needle: 'THREE_CJS_DEPRECATED',
    why: "three's CommonJS entry is in the graph; it throws on Hermes. metro.config.js should redirect `three` to build/three.module.js.",
  },
  { needle: 'require("three")` is deprecated', why: 'same as above (the shim message itself)' },
]

console.log('› expo export --platform ios')
execFileSync('npx', ['expo', 'export', '--platform', 'ios'], { stdio: 'inherit' })
const bundles = readdirSync(BUNDLE_DIR).filter((f) => f.endsWith('.hbc') || f.endsWith('.js'))
if (!bundles.length) {
  console.error(`FAIL: no bundle in ${BUNDLE_DIR}`)
  process.exit(1)
}
let failed = false
for (const file of bundles) {
  const text = readFileSync(join(BUNDLE_DIR, file), 'latin1') // latin1: the Hermes string table reads as text
  console.log(`\n› scanning ${file} (${(text.length / 1e6).toFixed(1)} MB)`)
  for (const { needle, why } of FORBIDDEN) {
    if (text.includes(needle)) {
      console.error(`  FAIL  found "${needle}"\n        ${why}`)
      failed = true
    } else console.log(`  ok    no "${needle}"`)
  }
  for (const want of ['BottleEngine', 'surfaceCross', 'PROF_DY']) {
    if (!text.includes(want)) {
      console.error(`  FAIL  "${want}" missing: is the engine in the bundle?`)
      failed = true
    } else console.log(`  ok    has "${want}"`)
  }
}
if (failed) {
  console.error('\nVERIFY_FAIL')
  process.exit(1)
}
console.log('\nVERIFY_OK')
