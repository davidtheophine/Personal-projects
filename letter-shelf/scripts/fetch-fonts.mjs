// Downloads the studio's typefaces from the official Google Fonts repository into
// assets/fonts/ (all SIL OFL or Apache licensed, so they can be committed), with their licences.
//   node scripts/fetch-fonts.mjs
import { mkdir, writeFile, access } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'assets/fonts')

// id → [repo directory, which .ttf files to keep]
const FONTS = {
  inter: ['ofl/inter', (f) => /^Inter\[.*\]\.ttf$/.test(f)],
  instrumentsans: ['ofl/instrumentsans', (f) => /^InstrumentSans\[.*\]\.ttf$/.test(f)],
  spacegrotesk: ['ofl/spacegrotesk', (f) => /^SpaceGrotesk\[.*\]\.ttf$/.test(f)],
  fraunces: ['ofl/fraunces', (f) => /^Fraunces\[.*\]\.ttf$/.test(f)],
  ebgaramond: ['ofl/ebgaramond', (f) => /^EBGaramond\[.*\]\.ttf$/.test(f)],
  instrumentserif: ['ofl/instrumentserif', (f) => /^InstrumentSerif-(Regular|Italic)\.ttf$/.test(f)],
  librecaslontext: ['ofl/librecaslontext', (f) => /^LibreCaslonText-(Regular|Italic|Bold)\.ttf$/.test(f) || /^LibreCaslonText\[.*\]\.ttf$/.test(f)],
  dmserifdisplay: ['ofl/dmserifdisplay', (f) => /^DMSerifDisplay-Regular\.ttf$/.test(f)],
  ibmplexmono: ['ofl/ibmplexmono', (f) => /^IBMPlexMono-(Regular|Medium|SemiBold)\.ttf$/.test(f)],
  specialelite: ['apache/specialelite', (f) => /\.ttf$/.test(f)],
  courierprime: ['ofl/courierprime', (f) => /^CourierPrime-(Regular|Bold)\.ttf$/.test(f)],
  oswald: ['ofl/oswald', (f) => /^Oswald\[.*\]\.ttf$/.test(f)],
  caveat: ['ofl/caveat', (f) => /^Caveat\[.*\]\.ttf$/.test(f)],
  homemadeapple: ['apache/homemadeapple', (f) => /\.ttf$/.test(f)],
  reeniebeanie: ['ofl/reeniebeanie', (f) => /\.ttf$/.test(f)],
  mrssaintdelafield: ['ofl/mrssaintdelafield', (f) => /\.ttf$/.test(f)],
}

const api = (dir) => `https://api.github.com/repos/google/fonts/contents/${dir}`
await mkdir(join(out, 'licenses'), { recursive: true })
const manifest = {}
for (const [id, [dir, keep]] of Object.entries(FONTS)) {
  const res = await fetch(api(dir), { headers: { 'User-Agent': 'letter-shelf-font-fetch' } })
  if (!res.ok) {
    console.error(`✗ ${id}: ${res.status}`)
    continue
  }
  const items = await res.json()
  const files = items.filter((i) => i.type === 'file' && keep(i.name))
  const licence = items.find((i) => /^(OFL|LICENSE)\.txt$/.test(i.name))
  manifest[id] = []
  for (const f of files) {
    const dest = join(out, f.name)
    try {
      await access(dest)
    } catch {
      const bin = await fetch(f.download_url)
      await writeFile(dest, Buffer.from(await bin.arrayBuffer()))
    }
    manifest[id].push(f.name)
  }
  if (licence) {
    const txt = await (await fetch(licence.download_url)).text()
    await writeFile(join(out, 'licenses', `${id}-${licence.name}`), txt)
  }
  console.log(`✓ ${id}: ${manifest[id].join(', ') || 'no match'}`)
}
await writeFile(join(out, 'fonts.json'), JSON.stringify(manifest, null, 2) + '\n')
