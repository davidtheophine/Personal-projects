import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join, dirname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

// Spreading a StyleSheet member that React Native no longer exports is silently
// `{...undefined}`: the bundle builds, but the layout it was meant to set never applies.
// (`absoluteFillObject` went this way: the grid collapsed to zero height and rendered black.)
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const rnExports = readFileSync(join(root, 'node_modules/react-native/Libraries/StyleSheet/StyleSheetExports.js'), 'utf8')

function sources(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = join(dir, d.name)
    if (d.isDirectory()) return sources(p)
    return /\.(js|jsx)$/.test(d.name) ? [p] : []
  })
}

test('every StyleSheet member the app uses exists in the installed React Native', () => {
  for (const file of [join(root, 'App.js'), ...sources(join(root, 'src'))]) {
    for (const [, name] of readFileSync(file, 'utf8').matchAll(/StyleSheet\.(\w+)/g)) {
      const exported = new RegExp(`^\\s*(get\\s+)?${name}\\b`, 'm').test(rnExports)
      assert.ok(exported, `StyleSheet.${name} in ${relative(root, file)} isn't exported by react-native, so it's undefined at runtime`)
    }
  }
})
