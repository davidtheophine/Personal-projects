import { describe, it, expect } from "vitest"
import { coverRect, type Box } from "./geometry"

describe("coverRect", () => {
  const box: Box = { x: 0, y: 0, w: 200, h: 200 }

  it("cover-fits a wide source and centers it", () => {
    // source 100x50 into 200x200: scale = max(2, 4) = 4 -> 400x200
    const r = coverRect(100, 50, box)
    expect(r.w).toBeCloseTo(400)
    expect(r.h).toBeCloseTo(200)
    expect(r.x).toBeCloseTo(-100) // (200-400)/2
    expect(r.y).toBeCloseTo(0)
  })

  it("applies extra zoom", () => {
    const r = coverRect(200, 200, box, 2)
    expect(r.w).toBeCloseTo(400)
    expect(r.h).toBeCloseTo(400)
    expect(r.x).toBeCloseTo(-100)
  })

  it("pans by a normalized offset of the box", () => {
    const r = coverRect(200, 200, box, 1, 0.25, -0.1)
    // base fit is 200x200 centered at 0,0; offset shifts by 0.25*200, -0.1*200
    expect(r.x).toBeCloseTo(50)
    expect(r.y).toBeCloseTo(-20)
  })
})
