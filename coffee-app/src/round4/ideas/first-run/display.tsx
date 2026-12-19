import { ShapeRings } from "./shape"
import s from "./firstRun.module.css"

/**
 * The machine's own display while it pairs by shape, in the display's units (112 × 137, as the pairing part and the
 * brewing screens draw it: a 12 inset, the name at the top left in Inter Medium 7, the figure in the middle, a quiet
 * foot). One SVG that scales with the box.
 *
 *   ask    the shape, big in the middle: what the phone shows too
 *   room   the shape smaller at the top, the room under it as you pick it (pair-found)
 */
const DW = 112
const DH = 137
const X = 12
const RIGHT = DW - X

/** the room on two lines when it won't fit one at 18 (Living room) */
const roomLines = (room: string) => (room.length > 8 ? room.split(" ") : [room])

export function ShapeDisplay({ session, still, room }: { session: number; still: boolean; room?: string }) {
  const label = room ? `The machine: the same shape; room ${room}` : "The machine: the pairing shape"
  return (
    <svg className={s.display} viewBox={`0 0 ${DW} ${DH}`} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label={label}>
      <text x={X} y={20} className={s.dLabel}>
        Ondo
      </text>
      <text x={RIGHT} y={20} textAnchor="end" className={`${s.dLabel} ${s.dDim}`}>
        {room ? "Same shape" : "Pairing"}
      </text>
      {room ? (
        <>
          <ShapeRings session={session} box={{ x: X, y: 30, w: 44, h: 44 }} weight={0.62} still={still} />
          {roomLines(room).map((line, i) => (
            <text key={i} x={X - 0.6} y={DH - 16 - (roomLines(room).length - 1 - i) * 19} className={s.dRoom}>
              {line}
            </text>
          ))}
        </>
      ) : (
        <ShapeRings session={session} box={{ x: X, y: 34, w: RIGHT - X, h: 88 }} weight={0.72} still={still} />
      )}
    </svg>
  )
}
