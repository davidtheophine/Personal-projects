// Bundling smoke test, plus the checks that `expo export` alone cannot catch.
//
// `expo export` proves every module RESOLVES. It never evaluates one, so a module whose
// top level throws on Hermes bundles perfectly and then dies the instant a device loads it.
// That is exactly how three@0.186 got in: its CommonJS entry is a deprecation shim that
// calls `process.emitWarning`, a Node-only API, and @react-three/fiber's published bundle
// does `require("three")`. Clean export, red screen on the phone.
//
// So: export, then assert the known Node-only landmines are absent from the artifact.
//
//   node scripts/verify-bundle.mjs
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const BUNDLE_DIR = 'dist/_expo/static/js/ios'

// Strings that must not survive into the bundle, and why.
const FORBIDDEN = [
  {
    needle: 'THREE_CJS_DEPRECATED',
    why: "three's CommonJS entry is in the graph. It calls process.emitWarning, which\n" +
      '      Hermes does not have, so it throws at module-evaluation time and takes\n' +
      '      @react-three/fiber down with it. metro.config.js should be redirecting\n' +
      "      `three` to build/three.module.js — check that the resolver is still wired up.",
  },
]

console.log('› expo export')
execFileSync('npx', ['expo', 'export', '--platform', 'ios'], { stdio: 'inherit' })

const bundles = readdirSync(BUNDLE_DIR).filter((f) => f.endsWith('.hbc') || f.endsWith('.js'))
if (bundles.length === 0) {
  console.error(`FAIL: no bundle in ${BUNDLE_DIR}`)
  process.exit(1)
}

let failed = false
for (const file of bundles) {
  // latin1 so the Hermes string table reads as searchable text
  const text = readFileSync(join(BUNDLE_DIR, file), 'latin1')
  console.log(`\n› scanning ${file} (${(text.length / 1e6).toFixed(1)} MB)`)
  for (const { needle, why } of FORBIDDEN) {
    if (text.includes(needle)) {
      console.error(`  FAIL  found "${needle}"\n      ${why}`)
      failed = true
    } else {
      console.log(`  ok    no "${needle}"`)
    }
  }
}

if (failed) {
  console.error('\nVERIFY_FAIL')
  process.exit(1)
}
console.log('\nVERIFY_OK')
