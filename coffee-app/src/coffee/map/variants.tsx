import type { ComponentType } from "react"
import type { MarkProps } from "../types"
import { MapView, type Look } from "./MapView"

/** A mark in one of the map's looks (the variants he votes on; the chosen one is `Mark`) */
function markOf(look: Look): ComponentType<MarkProps> {
  function MapMark({ coffee, size, w, h, dark }: MarkProps) {
    return <MapView coffee={coffee} size={size} w={w} h={h} dark={dark} look={look} />
  }
  MapMark.displayName = `MapMark(${look})`
  return MapMark
}

export const PointMark = markOf("point")
export const TerritoryMark = markOf("territories")
