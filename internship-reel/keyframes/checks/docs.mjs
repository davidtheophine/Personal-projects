#!/usr/bin/env node
// The docs' cross-references: every section of GUIDE.md a file names (GUIDE.md, "Versions") is one of its headings,
// so a renamed section can't leave AGENTS.md or a comment in the code pointing at nothing.
//
// Usage: npm run check, or alone: node checks/docs.mjs
import fs from "node:fs"
import path from "node:path"
import { ROOT } from "./lib.mjs"

const guide = fs.readFileSync(path.join(ROOT, "GUIDE.md"), "utf8")
const headings = new Set([...guide.matchAll(/^#{1,4} (.+)$/gm)].map((m) => m[1].trim()))
const files = ["AGENTS.md", "README.md", "GUIDE.md", "prototype.config.ts", "vite.config.ts", "vite-prototype-files.ts"]
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]))
files.push(...walk(path.join(ROOT, "src")).filter((f) => /\.(tsx?|css|json)$/.test(f)).map((f) => path.relative(ROOT, f)))

const missing = []
let cited = 0
for (const f of files) {
  const p = path.join(ROOT, f)
  if (!fs.existsSync(p)) continue
  // GUIDE.md, "Heading" or GUIDE.md "Heading" (straight or curly quotes)
  for (const m of fs.readFileSync(p, "utf8").matchAll(/GUIDE\.md,? ["“]([^"”]+)["”]/g)) {
    cited++
    if (!headings.has(m[1])) missing.push(`${f}: GUIDE.md, "${m[1]}"`)
  }
}
console.log(missing.length ? `Sections of GUIDE.md that aren't there:\n- ${missing.join("\n- ")}` : `All ${cited} references to GUIDE.md's sections are there`)
process.exit(missing.length ? 1 : 0)
