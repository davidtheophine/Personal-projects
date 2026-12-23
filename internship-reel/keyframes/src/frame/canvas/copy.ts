import type { Picks, Version } from "../types"
import { PROTOTYPE_NAME } from "../store"

/** Text on the clipboard, inside the click that asked for it (the clipboard needs the gesture); false if refused */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    /* refused: the older way */
  }
  try {
    const ta = document.createElement("textarea")
    ta.value = text
    ta.setAttribute("readonly", "")
    Object.assign(ta.style, { position: "fixed", top: "0", left: "0", opacity: "0" })
    document.body.append(ta)
    ta.select()
    const ok = document.execCommand("copy")
    ta.remove()
    return ok
  } catch {
    return false
  }
}

const flat = (v: string) => v.replace(/[\r\n\t]+/g, " ").trim()
/** The picks as the pills name them: "Layout=Tiles|Theme=Light" */
export function picksLine(version: Version, picks: Picks) {
  return (version.choices ?? []).map((c) => `${c.name ?? c.label}=${c.options.find((o) => o.id === (picks[c.id] ?? c.default))?.label ?? picks[c.id] ?? c.default}`).join("|")
}

/**
 * Make it a version: a prompt for the Claude Code David already has open, as the design harness hands work over (the
 * clipboard, not a live link). It names the prototype, the version, screen and picks, and what to do
 * (GUIDE.md, "Versions"), so a paste is enough
 */
export function versionPrompt(title: string, version: Version, screen: string, picks: Picks, it: { id: string; label: string }) {
  return [
    `In the prototype “${flat(title)}” (package \`${PROTOTYPE_NAME}\`, made from the prototype harness: follow its AGENTS.md).`,
    `Version: ${flat(version.id)} · Screen: ${flat(screen)} · Picks: ${flat(picksLine(version, picks)) || "defaults"}`,
    `Make the iteration “${flat(it.label)}” (${it.id}) a new version tab, as GUIDE.md's Versions section says: a version after the current ones, with the screens copied into it and the iteration's picks as its design. Keep the current version, its ids and its comments as they are.`,
    "Then run `npm run check`.",
  ].join("\n")
}
