#!/usr/bin/env node
// Copy each prototype into prototypes/<id>/ and apply the hub's patches.
//
//   npm run import                         every prototype
//   npm run import -- island-dj pointillist  just those
//   npm run import -- --save-patch <id>    write patches/<id>.patch from your
//                                          edits to prototypes/<id>/
//   npm run import -- --check              dry-run every patch against a
//                                          fresh copy (used by npm run check)
//
// What is copied: App.js, src/ (minus *.test.mjs) and assets/. Never index.js:
// it calls registerRootComponent, which belongs to the hub. The original in
// its own workspace stays the source of truth; prototypes/ is gitignored, so
// re-run this whenever a prototype changes.
//
// Patches are fixes that only matter because the hub mounts and unmounts a
// prototype (audio that keeps playing, a camera object that leaks, caches that
// re-download). Text changes live in patches/<id>.patch (unified diff, -p1);
// whole-file overrides (e.g. an edited PNG) live in patches/<id>/files/; the
// generated ones (GENERATED below) are made on first import.

import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const HUB = resolve(new URL('..', import.meta.url).pathname)
const SOURCES = JSON.parse(readFileSync(join(HUB, 'scripts/sources.json'), 'utf8'))
const IDS = Object.keys(SOURCES).filter((k) => !k.startsWith('/'))
const COPY = ['App.js', 'src', 'assets']
const EXCLUDE = ['*.test.mjs', '.DS_Store']
// Binary files never go into a text patch; overrides cover them.
const DIFF_EXCLUDE = ['*.png', '*.jpg', '*.jpeg', '*.ttf', '*.otf', '.source.json', '.DS_Store']

function sourceOf(id) {
  const rel = SOURCES[id]
  if (!rel) throw new Error(`unknown prototype "${id}" (known: ${IDS.join(', ')})`)
  return resolve(HUB, rel)
}

function copyPristine(id, dest) {
  const src = sourceOf(id)
  if (!existsSync(join(src, 'App.js'))) {
    throw new Error(`${id}: no App.js at ${src} (workspace moved or archived?)`)
  }
  rmSync(dest, { recursive: true, force: true })
  execFileSync('mkdir', ['-p', dest])
  const parts = COPY.map((p) => join(src, p)).filter((p) => existsSync(p))
  execFileSync('rsync', ['-a', ...EXCLUDE.flatMap((e) => ['--exclude', e]), ...parts, `${dest}/`])
  return src
}

function git(src, args) {
  const r = spawnSync('git', ['-C', src, ...args], { encoding: 'utf8' })
  return r.status === 0 ? r.stdout.trim() : null
}

function applyPatch(id, dest, { dryRun = false } = {}) {
  const patch = join(HUB, 'patches', `${id}.patch`)
  const files = join(HUB, 'patches', id, 'files')
  const notes = []
  if (existsSync(patch)) {
    const r = spawnSync(
      'patch',
      ['-p1', '--forward', '--batch', '--no-backup-if-mismatch', ...(dryRun ? ['--dry-run'] : []), '-d', dest, '-i', patch],
      { encoding: 'utf8' },
    )
    if (r.status !== 0) {
      throw new Error(`${id}: patches/${id}.patch no longer applies:\n${r.stdout}${r.stderr}`)
    }
    const hunks = (r.stdout.match(/^patching file /gm) ?? []).length
    notes.push(`patch: ${hunks} file${hunks === 1 ? '' : 's'}`)
  }
  if (existsSync(files) && !dryRun) {
    execFileSync('rsync', ['-a', '--exclude', '.DS_Store', `${files}/`, `${dest}/`])
    notes.push('file overrides')
  }
  return notes
}

// Generated overrides: made from the prototype's own files the first time
// they're needed (they're gitignored; the scripts are the record).
const GENERATED = {
  'island-dj': { file: 'patches/island-dj/files/assets/home.png', script: 'scripts/island-dj-home.mjs' },
}

function importOne(id) {
  const gen = GENERATED[id]
  if (gen && !existsSync(join(HUB, gen.file))) execFileSync(process.execPath, [join(HUB, gen.script)], { stdio: 'inherit' })
  const dest = join(HUB, 'prototypes', id)
  const src = copyPristine(id, dest)
  const notes = applyPatch(id, dest)
  const folder = SOURCES[id].split('/').pop()
  const dirty = git(src, ['status', '--porcelain', '--', '.'])
  const meta = {
    id,
    from: SOURCES[id],
    head: git(src, ['rev-parse', '--short', 'HEAD']),
    uncommittedChanges: dirty ? dirty.split('\n').length : 0,
    importedAt: new Date().toISOString(),
  }
  writeFileSync(join(dest, '.source.json'), `${JSON.stringify(meta, null, 2)}\n`)
  console.log(`${id.padEnd(15)} ← ${folder} @ ${meta.head}${meta.uncommittedChanges ? ` (+${meta.uncommittedChanges} uncommitted)` : ''}${notes.length ? `  [${notes.join(', ')}]` : ''}`)
}

function savePatch(id) {
  const dest = join(HUB, 'prototypes', id)
  if (!existsSync(dest)) throw new Error(`${id}: nothing imported yet; run npm run import -- ${id}`)
  const tmp = mkdtempSync(join(tmpdir(), `playground-${id}-`))
  try {
    copyPristine(id, join(tmp, 'a'))
    execFileSync('rsync', ['-a', '--exclude', '.source.json', `${dest}/`, `${join(tmp, 'b')}/`])
    const r = spawnSync('diff', ['-ruN', ...DIFF_EXCLUDE.flatMap((e) => ['-x', e]), 'a', 'b'], {
      cwd: tmp,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    })
    if (r.status > 1) throw new Error(`${id}: diff failed: ${r.stderr}`)
    const out = join(HUB, 'patches', `${id}.patch`)
    if (r.status === 0) {
      rmSync(out, { force: true })
      console.log(`${id}: no text changes; removed patches/${id}.patch`)
    } else {
      // Strip diff's timestamps so the patch only changes when the content does.
      const body = r.stdout.replace(/^((?:---|\+\+\+) [^\t\n]+)\t.*$/gm, '$1')
      writeFileSync(out, body)
      const files = (body.match(/^\+\+\+ /gm) ?? []).length
      console.log(`${id}: wrote patches/${id}.patch (${files} file${files === 1 ? '' : 's'})`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

function checkAll() {
  let failed = 0
  for (const id of IDS) {
    if (!existsSync(join(HUB, 'patches', `${id}.patch`))) continue
    const tmp = mkdtempSync(join(tmpdir(), `playground-check-${id}-`))
    try {
      copyPristine(id, tmp)
      const notes = applyPatch(id, tmp, { dryRun: true })
      console.log(`${id.padEnd(15)} ok (${notes.join(', ')})`)
    } catch (e) {
      failed++
      console.error(e.message)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  }
  return failed
}

const args = process.argv.slice(2)
try {
  if (args[0] === '--save-patch') {
    for (const id of args.slice(1)) savePatch(id)
  } else if (args[0] === '--check') {
    process.exitCode = checkAll() ? 1 : 0
  } else {
    for (const id of args.length ? args : IDS) importOne(id)
  }
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
