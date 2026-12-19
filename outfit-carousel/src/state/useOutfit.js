import { useCallback, useMemo, useState } from 'react'
import { CATALOG } from '../catalog.js'
import { RAILS } from '../config.js'

// Worn item per slot, plus the derived total. Updated only when a selected index
// actually changes -- never per frame.
export function useOutfit() {
  const [indices, setIndices] = useState(() =>
    Object.fromEntries(RAILS.map((r) => [r.id, Math.floor(CATALOG[r.id].length / 2)])),
  )

  const select = useCallback((railId, index) => {
    setIndices((prev) => (prev[railId] === index ? prev : { ...prev, [railId]: index }))
  }, [])

  const worn = useMemo(
    () => Object.fromEntries(RAILS.map((r) => [r.id, CATALOG[r.id][indices[r.id]] ?? null])),
    [indices],
  )

  const total = useMemo(
    () => Object.values(worn).reduce((sum, item) => sum + (item?.price ?? 0), 0),
    [worn],
  )

  return { worn, total, indices, select }
}
