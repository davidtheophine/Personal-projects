// node count.mjs <key>: a track's events by instrument and per second, and any banned colour (round 2's rules)
const ROOT = "/Users/david.theophine/conductor/workspaces/personal-projects/london/internship-reel/keyframes"
const { build } = await import(`${ROOT}/node_modules/esbuild/lib/main.js`)
const { readFileSync, writeFileSync } = await import("node:fs")
const key = process.argv[2]
const out = `/tmp/reel-music/tools/.count-${key}.mjs`
await build({ entryPoints: [`${ROOT}/src/film/music/tracks/${key}.ts`], bundle: true, format: "esm", platform: "node", outfile: out, logLevel: "error" })
const mod = await import(out + "?" + Date.now())
const tr = Object.values(mod).find((v) => v && v.key === key)
const t = JSON.parse(readFileSync("/tmp/reel-music/times.json", "utf8"))
const ev = tr.music({ ...t, cue: (id) => t.cues.find((c) => c.id === id) })
const by = {}
for (const e of ev) by[e.inst ?? e.key] = (by[e.inst ?? e.key] || 0) + 1
console.log(`${tr.name}: ${ev.length} events · ${tr.mood}`)
console.log("  by instrument", JSON.stringify(by))
const ban = /pizz|marimba|glock|harp|^tri|logdrum|flute|clarinet|oboe|bassoon|solo/
console.log("  banned:", Object.keys(by).filter((k) => ban.test(k)).join(", ") || "none")
const onsets = [...new Set(ev.map((e) => e.at.toFixed(3)))].map(Number)
console.log("  events/s ", Array.from({ length: 17 }, (_, s) => ev.filter((e) => e.at >= s && e.at < s + 1).length).join(" "))
console.log("  attacks/s", Array.from({ length: 17 }, (_, s) => onsets.filter((a) => a >= s && a < s + 1).length).join(" "))
