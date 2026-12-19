import { describe, it, expect, beforeEach } from "vitest"
import {
  seedIfEmpty,
  listCards,
  getCard,
  saveCard,
  claimCard,
  isMine,
  addDescription,
  listDescriptions,
  resetAll,
} from "./cards"

beforeEach(async () => {
  localStorage.clear()
  await resetAll()
})

describe("seedIfEmpty", () => {
  it("creates 15 placeholder cards once", async () => {
    await seedIfEmpty()
    const cards = await listCards()
    expect(cards).toHaveLength(15)
    // idempotent
    await seedIfEmpty()
    expect(await listCards()).toHaveLength(15)
  })

  it("gives every card a unique slug", async () => {
    await seedIfEmpty()
    const cards = await listCards()
    const slugs = new Set(cards.map((c) => c.slug))
    expect(slugs.size).toBe(cards.length)
  })
})

describe("claim + edit", () => {
  it("marks a card claimed and mine", async () => {
    await seedIfEmpty()
    const [first] = await listCards()
    expect(isMine(first.slug)).toBe(false)
    await claimCard(first.slug)
    expect(isMine(first.slug)).toBe(true)
    const reloaded = await getCard(first.slug)
    expect(reloaded?.claimed).toBe(true)
  })

  it("persists edits via saveCard", async () => {
    await seedIfEmpty()
    const [first] = await listCards()
    await saveCard({ ...first, fields: { ...first.fields, tagline: "hello world" } })
    const reloaded = await getCard(first.slug)
    expect(reloaded?.fields.tagline).toBe("hello world")
  })
})

describe("descriptions", () => {
  it("appends words to a card", async () => {
    await seedIfEmpty()
    const [first] = await listCards()
    await addDescription(first.id, "legend", "Sam")
    await addDescription(first.id, "kind")
    const words = await listDescriptions(first.id)
    expect(words.map((w) => w.text)).toEqual(["legend", "kind"])
    expect(words[0].author).toBe("Sam")
    expect(words[1].author).toBeNull()
  })
})
