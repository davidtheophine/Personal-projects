import { describe, it, expect } from "vitest"
import { kebab, makeId } from "./id"

describe("kebab", () => {
  it("lowercases and hyphenates", () => {
    expect(kebab("David Theophine")).toBe("david-theophine")
  })
  it("strips punctuation and collapses spaces", () => {
    expect(kebab("Orlando   Qui!")).toBe("orlando-qui")
  })
  it("handles underscores and trims stray hyphens", () => {
    expect(kebab("  A_B ")).toBe("a-b")
  })
})

describe("makeId", () => {
  it("produces 8-char ids that differ", () => {
    const a = makeId()
    const b = makeId()
    expect(a).toHaveLength(8)
    expect(a).not.toBe(b)
  })
})
