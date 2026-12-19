import { useEffect, useLayoutEffect, useRef, useState } from "react"

/**
 * The sentence's size, stepped down only when it would run into what's under it (the longest name, Pink Bourbon
 * Thermal Shock, with 8 cups). His size, 40, holds for every other order. Measured before paint, and again once Inter
 * has loaded (the fallback sets wider and taller, and `document.fonts.ready` can resolve before Inter starts loading,
 * so it asks for the face itself). Figma: the text layer's size is a number variable `sentence/size` (40 · 34 · 30),
 * set by hand for the long name.
 */
export const SIZES = [40, 34, 30]

export function useFit(text: string, room: number, sizes: number[] = SIZES) {
  const ref = useRef<HTMLSpanElement>(null)
  const [fonts, setFonts] = useState(0)
  const key = `${text}/${room}/${fonts}`
  const [fit, setFit] = useState({ key, i: 0 })
  const i = fit.key === key ? fit.i : 0
  useEffect(() => {
    let on = true
    const f = document.fonts
    if (!f) return
    Promise.all(sizes.map((z) => f.load(`500 ${z}px Inter`))).then(() => on && setFonts((n) => n + 1))
    return () => {
      on = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (el.offsetHeight > room + 0.5 && i < sizes.length - 1) setFit({ key, i: i + 1 })
    else if (fit.key !== key) setFit({ key, i })
  })
  return { ref, size: sizes[i] }
}
