import type { ReactNode } from "react"
import { lerp, seg } from "../../../kit"
import { H, W } from "../../kit"

const base = import.meta.env.BASE_URL

/** The kit's Ground (one of his photographic grounds, drifting slowly), with the crop's place in the photo (`focus`,
    0–1 down it) so the words at the top can sit on its deeper part */
export function Ground({ src, t, from, to, drift = 0.05, focus = 0.5, children }: { src: string; t: number; from: number; to: number; drift?: number; focus?: number; children?: ReactNode }) {
  const p = seg(t, from, to)
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: "#111" }}>
      <img
        src={`${base}media/${src}`}
        alt=""
        draggable={false}
        style={{ position: "absolute", inset: -40, width: W + 80, height: H + 80, objectFit: "cover", objectPosition: `50% ${focus * 100}%`, transform: `scale(${lerp(1, 1 + drift, p)})` }}
      />
      {children}
    </div>
  )
}
