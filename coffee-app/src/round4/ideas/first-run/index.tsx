import { motion } from "motion/react"
import { useEffect, useState, type ReactNode } from "react"
import { Bar, Fit, Key, Machine, R4, Segmented, Sentence, TopSheet, springOr } from "../../kit"
import type { IdeaImpl, R4Ctx } from "../../types"
import { ShapeDisplay } from "./display"
import { PhoneShape, SHAPE_COUNT } from "./shape"
import s from "./firstRun.module.css"

/**
 * Bring it close (pair-near, pair-found): connect the phone to the machine with no codes, then name its room. Two
 * ideas next to the pick (the pairing part's "Machine speaks"):
 *
 *   nearbyCard  A card rises: as Apple Home and AirPods pair. The phone notices the machine and a pale card rises from
 *               the foot over the dimmed app, holding his machine photo, "Ondo" and one Connect; the same card then
 *               asks the room and goes on to pair-connected.
 *   sameShape   Same shape on both: proof of the right machine without a code. The machine's own display and the
 *               phone draw one shape, built as a Contour is; "Does Ondo show this shape?", It matches | It doesn't;
 *               pair-found then names the room, the shape kept small as the pairing's seal.
 *
 * The pairing part draws these views over the whole phone (noSheet), so each idea draws the whole phone too: no
 * settings button and no per-cup circles before the machine is set up, as the first run has it.
 */

const ROOMS = ["Kitchen", "Living room", "Office"]
const roomOf = (r: string) => (ROOMS.includes(r) ? r : ROOMS[0])
const On = ({ children }: { children: ReactNode }) => <span className={s.on}>{children}</span>

const Chevron = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
    <path d="M15 6 9 12l6 6" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/** the machine's box, w wide, its body centred on x = cx and its lid at y = top (the photo's body: lid at 12.6 %, centre 48.5 %) */
const machineAt = (w: number, cx: number, top: number) => {
  const h = Math.round(w * 1.0055)
  return { w, h, x: Math.round(cx - 0.485 * w), y: Math.round(top - 0.126 * h) }
}

/* ======================================================================================= A card rises */

/** the card: 8 in from the phone's sides and foot; its bottom corners concentric with the phone's 24, its top 40 */
const CARD = { inset: 8, top: 414 }
const CARD_H = R4.H - CARD.inset - CARD.top
const CARD_W = R4.W - 2 * CARD.inset
/** the photo on the card: large while it's found, a step smaller while it asks the room */
const photoOn = (found: boolean) => (found ? machineAt(210, CARD_W / 2, 26) : machineAt(296, CARD_W / 2, 30))
/** the words under the photo (card units): the lid at 30 (or 26), the body's foot, 28 (or 16) below that */
const WORDS_NEAR = 280
const WORDS_FOUND = 199
/** the rooms, 20 under the words */
const ROOMS_TOP = 295
/** live: how long the phone listens before the card rises */
const NOTICE_MS = 1500

function NearbyCard(ctx: R4Ctx) {
  const { view, still, machine, go, setMachine } = ctx
  const found = view === "pair-found"
  // the card is up once the phone has noticed the machine (frozen: up already; back from the room: still up)
  const [risen, setRisen] = useState(still || found)
  useEffect(() => {
    if (risen || still) return
    const t = setTimeout(() => setRisen(true), NOTICE_MS)
    return () => clearTimeout(t)
  }, [risen, still])
  useEffect(() => {
    if (found) setRisen(true)
  }, [found])
  const up = risen || found
  const room = roomOf(machine.room)
  const spring = springOr(still)
  return (
    <>
      {/* the app behind: what it asked a moment ago, on black */}
      <div className={s.behind} aria-hidden={up || undefined}>
        <Sentence top={104}>
          Hold your phone near <On>{machine.name}</On>
        </Sentence>
        <p className={s.behindDetail}>Keep it close until it appears.</p>
      </div>
      <motion.button
        className={s.scrim}
        aria-label="Not now"
        tabIndex={up ? 0 : -1}
        onClick={() => go("pair-hello")}
        initial={false}
        animate={{ opacity: up ? 1 : 0 }}
        transition={still ? { duration: 0 } : { duration: 0.24, ease: "easeOut" }}
        style={{ pointerEvents: up ? "auto" : "none" }}
      />
      {/* the card and its bar rise together from the foot */}
      <motion.div className={s.lift} initial={false} animate={{ y: up ? 0 : CARD_H + 40 }} transition={spring}>
        <div className={s.card} style={{ top: CARD.top, height: CARD_H }} data-part="pair-card" role="dialog" aria-label={`${machine.name}, nearby`}>
          <Machine tall={false} still={still} box={photoOn(found)} />
          <motion.div className={s.cardWords} initial={false} animate={{ top: found ? WORDS_FOUND : WORDS_NEAR }} transition={spring}>
            <p className={s.cardTitle}>{machine.name}</p>
            <motion.p key={view} className={s.cardDetail} initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={spring}>
              {found ? "Which room is it in?" : "Next to this iPhone, and not set up yet."}
            </motion.p>
          </motion.div>
          {found && (
            <motion.div className={s.cardRooms} style={{ top: ROOMS_TOP }} initial={still ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
              <Segmented label="Room" ground="sheet" options={ROOMS.map((r) => ({ id: r, label: r }))} value={room} onChange={(r) => setMachine({ room: r })} />
            </motion.div>
          )}
        </div>
        {/* the bar at his 799, inside the card: its 16 in from the card's sides, as from the phone's elsewhere */}
        <div className={s.cardBar}>
          {found ? (
            <Bar
              label="Next"
              alarm={false}
              onPress={() => {
                setMachine({ paired: false })
                go("pair-connected")
              }}
            >
              <Key ground="sheet" onPress={() => go("pair-near")} label="Back" className={s.back}>
                <Chevron />
              </Key>
            </Bar>
          ) : (
            <Bar label="Connect" alarm={false} onPress={() => go("pair-found")}>
              <Key ground="sheet" onPress={() => go("pair-hello")}>
                Not now
              </Key>
            </Bar>
          )}
        </div>
      </motion.div>
    </>
  )
}

export const nearbyCard: IdeaImpl = {
  label: "A card rises",
  note: "The phone notices the machine: a pale card rises from the foot over the dimmed app, as Apple Home and AirPods do, with his machine photo, Ondo and one Connect; the same card then asks the room",
  Bottom: NearbyCard,
  noSheet: true,
}

/* ================================================================================== Same shape on both */

/** the machine large on a sheet with no circles: as tall as the sheet takes, its body centred, a touch above middle */
const heroBox = (sheetH: number) => {
  const h = Math.round(Math.max(380, Math.min(520, sheetH - 60)))
  const w = Math.round(h / 1.0055)
  return { w, h, x: Math.round(R4.W / 2 - 0.485 * w), y: Math.round((sheetH - h) / 2 - 4) }
}

function SameShape(ctx: R4Ctx) {
  const { view, still, machine, go, setMachine } = ctx
  const found = view === "pair-found"
  // the shape this pairing drew, and how many it showed that weren't yours (live; frozen: the first)
  const [session, setSession] = useState(0)
  const [missed, setMissed] = useState(0)
  const room = roomOf(machine.room)
  const h = ctx.sheetH
  const spring = springOr(still)
  const detail = found ? undefined : missed ? "That was another Ondo. Here’s the next one." : "The same shape on both means it’s yours."
  return (
    <>
      <TopSheet height={h} still={still}>
        <Machine tall={false} still={still} box={heroBox(h)} screen={<ShapeDisplay session={session} still={still} room={found ? room : undefined} />} />
      </TopSheet>
      <Fit>
        <motion.div key={view} initial={still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
          <div className={s.ask}>
            <Sentence className={s.askWords}>
              {found ? (
                <>
                  <span className={s.line}>Same shape.</span>
                  <span className={s.line}>Put it in the</span>
                  <On>{room}</On>
                </>
              ) : (
                <>
                  Does <On>{machine.name}</On> show this shape?
                </>
              )}
            </Sentence>
            <PhoneShape session={session} size={found ? 96 : 136} still={still} className={s.phoneShape} />
          </div>
          {detail && <p className={s.detail}>{detail}</p>}
          {found && (
            <div className={s.extra}>
              <Segmented label="Room" options={ROOMS.map((r) => ({ id: r, label: r }))} value={room} onChange={(r) => setMachine({ room: r })} />
            </div>
          )}
        </motion.div>
      </Fit>
      {found ? (
        <Bar
          label="Connect"
          alarm={false}
          onPress={() => {
            setMachine({ paired: false })
            go("pair-connected")
          }}
        >
          <Key onPress={() => go("pair-near")} label="Back" className={s.back}>
            <Chevron />
          </Key>
        </Bar>
      ) : (
        <Bar label="It matches" alarm={false} onPress={() => go("pair-found")}>
          <Key
            onPress={() => {
              setSession((x) => (x + 1) % SHAPE_COUNT)
              setMissed((x) => x + 1)
            }}
          >
            It doesn’t
          </Key>
        </Bar>
      )}
    </>
  )
}

export const sameShape: IdeaImpl = {
  label: "Same shape on both",
  note: "Proof without a code: the machine's own display and the phone draw one shape, built as a Contour is, and you say whether they match; then you name its room, the shape kept as the pairing's seal",
  Bottom: SameShape,
  noSheet: true,
}
