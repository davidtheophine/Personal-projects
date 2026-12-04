import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join, dirname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

// A worklet captures the module functions it calls when it is defined, in source order. A
// helper declared further down the file is still undefined at that moment, so on the UI
// thread the call throws "undefined is not a function" — while Node, which hoists function
// declarations, runs it fine. (paintOrder → meanZ did exactly this.) So: in every module, a
// worklet may only call module-level functions declared above it.
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const files = ['src/lib', 'src/render', 'src/look'].flatMap((d) =>
  readdirSync(join(root, d))
    .filter((f) => /\.js$/.test(f))
    .map((f) => join(root, d, f)),
)

test('worklets only call module functions declared above them', () => {
  for (const file of files) {
    const src = readFileSync(file, 'utf8')
    const decls = [...src.matchAll(/^(?:export )?function (\w+)\s*\(/gm)].map((m) => ({ name: m[1], at: m.index }))
    for (let i = 0; i < decls.length; i++) {
      const body = src.slice(decls[i].at, i + 1 < decls.length ? decls[i + 1].at : src.length)
      if (!body.includes("'worklet'")) continue
      for (const later of decls.slice(i + 1)) {
        assert.ok(!new RegExp(`\\b${later.name}\\(`).test(body), `${relative(root, file)}: ${decls[i].name} calls ${later.name}, declared below it`)
      }
    }
  }
})

// A worklet's closure is what its BODY reads: a default parameter's value isn't captured, so
// `function f(x = PANEL) { 'worklet' … }` throws "Property 'PANEL' doesn't exist" on the UI
// thread (sheetFold.js did this). Defaults may only be literals or the function's own parameters.
test('worklet defaults never read module constants', () => {
  for (const file of files) {
    const src = readFileSync(file, 'utf8')
    for (const m of src.matchAll(/^(?:export )?function (\w+)\s*\(([^)]*)\)\s*\{\s*'worklet'/gm)) {
      // the parameters, split at the top level (an object literal's commas aren't theirs)
      const params = []
      let depth = 0
      let cur = ''
      for (const ch of m[2]) {
        if ('{[('.includes(ch)) depth++
        if ('}])'.includes(ch)) depth--
        if (ch === ',' && depth === 0) {
          params.push(cur.trim())
          cur = ''
        } else cur += ch
      }
      if (cur.trim()) params.push(cur.trim())
      const names = params.map((p) => p.split('=')[0].trim())
      for (const p of params) {
        if (!p.includes('=')) continue
        // the default's value, less any object literal's keys
        const value = p.slice(p.indexOf('=') + 1).trim().replace(/[A-Za-z_$][\w$]*\s*:/g, '')
        const ids = value.match(/[A-Za-z_$][\w$]*/g) || []
        for (const id of ids) {
          if (['true', 'false', 'null', 'undefined', 'Infinity', 'NaN'].includes(id) || names.includes(id)) continue
          assert.fail(`${relative(root, file)}: ${m[1]}'s default "${p}" reads ${id}, which a worklet doesn't capture`)
        }
      }
    }
  }
})
