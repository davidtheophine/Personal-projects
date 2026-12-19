#!/usr/bin/env node
// Publish the app as an EAS Update that the App Store's Expo Go can open, and
// print a QR link to send people.
//
//   npm run share                      (message defaults to today's date)
//   npm run share -- "calmer waves"
//
// One-time setup, before the first run: `npx eas-cli@latest init` creates the
// project on your Expo account and writes its id into app.json.
//
// Why an update and not the dev-server QR: on a physical iPhone, Expo Go opens
// a project from a development server only when Expo Go is signed in to the
// same Expo account as the CLI serving it. Published updates are exempt, so
// anyone with Expo Go can open this one. See AGENTS.md, "Sharing it".

import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const appJsonUrl = new URL('../app.json', import.meta.url)
const app = JSON.parse(readFileSync(appJsonUrl, 'utf8'))
const expo = app.expo

const projectId = expo.extra?.eas?.projectId
if (!projectId) {
  console.error('This project is not linked to Expo yet: run `npx eas-cli@latest init` first.')
  process.exit(1)
}

// Expo Go loads only updates whose runtime version is its own SDK's, e.g.
// "exposdk:58.0.0". The `sdkVersion` policy resolves to exactly that, and moves
// with the next SDK upgrade, so nothing here needs editing then.
const updatesUrl = `https://u.expo.dev/${projectId}`
let changed = false
if (expo.updates?.url !== updatesUrl) {
  expo.updates = { ...(expo.updates ?? {}), url: updatesUrl }
  changed = true
}
if (expo.runtimeVersion?.policy !== 'sdkVersion') {
  expo.runtimeVersion = { policy: 'sdkVersion' }
  changed = true
}
if (changed) {
  writeFileSync(appJsonUrl, `${JSON.stringify(app, null, 2)}\n`)
  console.log('app.json: set updates.url and the sdkVersion runtime policy')
}

const sdkMajor = JSON.parse(
  readFileSync(new URL('../node_modules/expo/package.json', import.meta.url), 'utf8'),
).version.split('.')[0]
const runtimeVersion = `exposdk:${sdkMajor}.0.0`
const message = process.argv[2] ?? `Sand Drawing ${new Date().toISOString().slice(0, 10)}`

// The `preview` channel is what the QR points at. Republishing to it is how
// changes reach people: they get the new version the next time they open it.
try {
  execFileSync(
    'npx',
    ['--yes', 'eas-cli@latest', 'update', '--channel', 'preview', '--environment', 'preview', '--message', message],
    { stdio: 'inherit' },
  )
} catch (e) {
  // eas-cli has already said what went wrong; leave share.json as it was
  process.exit(typeof e.status === 'number' ? e.status : 1)
}

// The QR (for someone looking at a screen) and the link it encodes (for someone
// already on their phone, who cannot scan their own screen). The link's shape
// is what qr.expo.dev itself returns with `format=url` for Expo Go.
const query = new URLSearchParams({ projectId, runtimeVersion, channel: 'preview' })
const qr = `https://qr.expo.dev/eas-update?${query}`
const expoGoUrl = `exp://u.expo.dev/${projectId}?runtime-version=${encodeURIComponent(runtimeVersion)}&channel-name=preview`

// share.json is this project's entry for a page listing all the prototypes:
// the descriptive fields are written by hand, the rest is refreshed here on
// every publish so the page never points at a stale SDK or project.
const manifestUrl = new URL('../share.json', import.meta.url)
let manifest = {}
try {
  manifest = JSON.parse(readFileSync(manifestUrl, 'utf8'))
} catch {
  // First publish without a hand-written manifest: start one.
}
Object.assign(manifest, {
  sdk: Number(sdkMajor),
  runtimeVersion,
  channel: 'preview',
  projectId,
  expoGoUrl,
  qr,
  publishedAt: new Date().toISOString(),
})
writeFileSync(manifestUrl, `${JSON.stringify(manifest, null, 2)}\n`)

console.log(`
Share this — open it to see the QR, then send the image or the link:
  ${qr}

On an iPhone: install Expo Go from the App Store, point the Camera at the QR,
tap "Open in Expo Go". No Expo account needed. Someone already on their phone
can tap this instead:
  ${expoGoUrl}

share.json updated for the prototypes page.
`)
