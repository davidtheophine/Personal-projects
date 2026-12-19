import type { ReactNode } from "react"
import { motion, useReducedMotion } from "motion/react"
import { MotionSpec, PhoneShot, Spec } from "../../board/Board"
import { BAGS, STAGES } from "../../brew/data"
import { useBrew } from "../../brew/useBrew"
import type { Bag, Brew, StateId } from "../../brew/types"
import type { FrameSpec } from "../types"
import { brewColour, Disc, Glyph, Pouch, RUBY, RUBY_DARK, StatusBar } from "./art"
import { BagCard, BrewButton, Cups, GlassCircle, LevelPill, LevelPills, RoomTile, StrengthPill, Toggle } from "./controls"
import { Glass, ProgressiveBlur } from "./glass"
import { Machine } from "./machine"
import { Dock, Phone, readyAt } from "./Phone"
import h from "./home.module.css"
import b from "./board.module.css"

const GROUND = "#F2F2F4"
const hex = (rgb: string) => "#" + (rgb.match(/\d+/g) ?? []).map((n) => (+n).toString(16).padStart(2, "0")).join("").toUpperCase()

/** A brew frozen in a state (and nudged), for frames that need one the State pill can't set */
function WithBrew({ state = "ready", patch, children }: { state?: StateId; patch?: Partial<Brew>; children: (brew: Brew) => ReactNode }) {
  const brew = useBrew(state, { still: true })
  return <>{children({ ...brew, ...patch })}</>
}

const Root = ({ children, className = "", dark }: { children: ReactNode; className?: string; dark?: boolean }) => (
  <div className={`${h.root} ${b.frame} ${dark ? b.dark : ""} ${className}`}>{children}</div>
)
const Cell = ({ children, spec, className = "" }: { children: ReactNode; spec: ReactNode; className?: string }) => (
  <div className={`${b.cell} ${className}`}>
    <div className={b.cellStage}>{children}</div>
    <Spec>{spec}</Spec>
  </div>
)

/* ---------- Controls ---------- */
function BrewControl() {
  return (
    <Root className={b.grid2}>
      <WithBrew>
        {(brew) => (
          <Cell spec={<><span className="bd-spec-title">Rest</span><span>h-pill 56 · fill ondo/ruby · Body 17 semibold white</span><span className="bd-spec-figma">Glass (prominent) on ruby: refraction .2 depth 6 frost 0 · drop 0 8 22 ruby 22%</span></>}>
            <div className={b.dockBox}><Dock brew={brew} bag={BAGS.geisha} /></div>
          </Cell>
        )}
      </WithBrew>
      <Cell spec={<><span className="bd-spec-title">Pressed</span><span>scale .97 · fill #9E1631</span><span className="bd-spec-figma">spring 987 / 63, on pointer-down</span></>}>
        <div className={b.dockBox}>
          <div className={h.dock}>
            <span className={h.dockRow}>
              <GlassCircle glyph="sliders" size={56} label="Taste and cups" />
              <BrewButton label="Brew 4 cups" pressed w={302} />
            </span>
          </div>
        </div>
      </Cell>
      <WithBrew state="water">
        {(brew) => (
          <Cell spec={<><span className="bd-spec-title">Can't, and why</span><span>fill/quiet · the button says why, with the water mark · tap Water to clear it</span></>}>
            <div className={b.dockBox}><Dock brew={brew} bag={BAGS.geisha} /></div>
          </Cell>
        )}
      </WithBrew>
      <WithBrew state="brewing">
        {(brew) => (
          <Cell spec={<><span className="bd-spec-title">Brewing</span><span>the action steps down to a quiet Stop · the ring runs</span><span className="bd-spec-figma">Glass regular, frost 6</span></>}>
            <div className={b.dockBox}><Dock brew={brew} bag={BAGS.hambela} /></div>
          </Cell>
        )}
      </WithBrew>
    </Root>
  )
}

function TasteControl() {
  const vals: [number, string, boolean?][] = [
    [0, "Brighter"],
    [0.25, "A touch brighter", true],
    [0.5, "Balanced"],
    [1, "Richer"],
  ]
  return (
    <Root className={b.row}>
      {vals.map(([v, w, held]) => (
        <Cell
          key={w}
          spec={
            <>
              <span className="bd-spec-title">{held ? "Held: scale 1.03, drag 1:1" : w}</span>
              <span>fill {Math.round((0.2 + v * 0.8) * 100)}% · {hex(brewColour(v))}</span>
            </>
          }
        >
          <div className={b.taste}>
            <span className={b.tasteHead}>
              <b>{w}</b>
              <span>2 cups</span>
            </span>
            <span className={h.scaleWord}>Richer</span>
            <StrengthPill value={v} w={112} h={244} still held={held} />
            <span className={h.scaleWord}>Brighter</span>
          </div>
        </Cell>
      ))}
    </Root>
  )
}

function CupsControl() {
  return (
    <Root className={b.row}>
      <Cell spec={<><span className="bd-spec-title">Water for 4</span><span>5–8 open, ringed, marked with the water drop</span></>}>
        <Cups cups={2} water={4} />
      </Cell>
      <Cell spec={<><span className="bd-spec-title">Pressed · full tank</span><span>scale .92 · fill/quiet 22%</span><span className="bd-spec-figma">spring 987 / 63</span></>}>
        <Cups cups={6} water={8} pressed={3} />
      </Cell>
    </Root>
  )
}

/** A crop of a real Ondo screen, at 1×: the glass sits where the app puts it, over what it really floats over */
const Crop = ({ children, over, x = 0, fill }: { children?: ReactNode; over?: ReactNode; x?: number; fill?: string }) => (
  <div className={b.crop} style={{ background: fill }}>
    <div className={b.cropScreen} style={{ left: -x }}>
      {children}
    </div>
    {over}
  </div>
)

function ButtonsNav() {
  return (
    <Root className={b.navFrame}>
      <div className={b.navRow}>
        <Cell spec={<><span className="bd-spec-title">Toolbar</span><span>Glass 100×44 over the Kitchen page as it scrolls</span></>}>
          <Crop
            over={
              <>
                <ProgressiveBlur side="top" height={84} max={14} tint="rgba(242,242,244,.7)" />
                <div className={h.toolbar} style={{ top: 12, right: 12 }}>
                  <Glass w={100} h={44} className={h.cluster}>
                    <button type="button" aria-label="Add">
                      <Glyph name="plus" size={21} />
                    </button>
                    <button type="button" aria-label="More">
                      <Glyph name="more" size={21} />
                    </button>
                  </Glass>
                </div>
              </>
            }
          >
            <div className={b.cropPage} style={{ top: 26, gap: 16 }}>
              <span className={b.cropPills}>
                <LevelPill glyph="drop" name="Water" value="4 cups" />
                <LevelPill glyph="bean" name="Beans" value="6 cups" />
              </span>
              <WithBrew>{(brew) => <RoomTile brew={brew} />}</WithBrew>
            </div>
          </Crop>
        </Cell>
        <Cell spec={<><span className="bd-spec-title">Back · More</span><span>Glass clear 44 over a bag's art · More pressed</span></>}>
          <Crop fill={BAGS.pink.label.colour}>
            <span className={b.cropArt}>
              <Pouch bag={BAGS.pink} width={240} />
            </span>
            <span className={b.cropCorner} style={{ left: 12 }}>
              <GlassCircle glyph="back" size={44} label="Back" tone="clear" />
            </span>
            <span className={b.cropCorner} style={{ left: 144 }}>
              <GlassCircle glyph="more" size={44} label="More" tone="clear" pressed />
            </span>
          </Crop>
        </Cell>
        <Cell spec={<><span className="bd-spec-title">Close</span><span>Glass 36 on the Brew sheet's header, Home dimmed behind</span></>}>
          <Crop
            fill="#B9B9BC"
            over={
              <div className={b.cropSheet}>
                <span className={h.grabber} />
                <span className={b.cropSheetHead}>
                  <Disc size={36} mode="ready" />
                  <span className={h.sheetTitle}>
                    <b>Ondo</b>
                    <span>Richer</span>
                  </span>
                  <GlassCircle glyph="close" size={36} label="Close" />
                </span>
                <span className={b.cropPill}>
                  <StrengthPill value={1} w={124} h={268} still />
                </span>
              </div>
            }
          />
        </Cell>
        <Cell spec={<><span className="bd-spec-title">Quiet Stop · switch</span><span>fill/quiet inside the brewing dock · ruby when a schedule is on</span></>}>
          <Crop
            over={
              <>
                <div className={b.cropSchedule}>
                  <span className={h.scheduleTime}>7:00</span>
                  <Toggle on />
                </div>
                <WithBrew state="brewing">
                  {(brew) => (
                    <span className={b.cropDock}>
                      <Glass w={174} h={64} className={h.dockBrewing}>
                        <Disc size={32} mode="brewing" progress={brew.progress} />
                        <span className={h.dockText}>
                          <b className={h.tnum}>{brew.timeLeft}</b>
                        </span>
                        <button type="button" className={h.quiet}>
                          Stop
                        </button>
                      </Glass>
                    </span>
                  )}
                </WithBrew>
              </>
            }
          >
            <div className={b.cropBagWell}>
              <Pouch bag={BAGS.hambela} width={112} />
            </div>
          </Crop>
        </Cell>
      </div>
      <div className={b.navBar}>
        <div className={b.navBarScroll}>
          <span className={b.navBarWords}>Kitchen</span>
          <WithBrew>{(brew) => <div style={{ width: 370 }}><LevelPills brew={brew} /></div>}</WithBrew>
        </div>
        <ProgressiveBlur side="top" height={96} max={16} tint="rgba(242,242,244,.7)" />
        <span className={b.navBarTitle}>Kitchen</span>
        <span className={b.navBarRight}>
          <GlassCircle glyph="more" size={44} label="More" />
        </span>
      </div>
      <div className={b.navSpec}>
        <Spec>
          <span className="bd-spec-title">Nav bar, scrolled</span>
          <span>the large title rises into it · the page runs under and melts</span>
          <span className="bd-spec-figma">progressive background blur 16 → 0 over 96, top down · Glass refraction .5 depth 14 frost 6</span>
        </Spec>
      </div>
    </Root>
  )
}

/* ---------- Status ---------- */
function Levels() {
  return (
    <Root className={b.levels}>
      <div className={b.levelsCol}>
        <Cell spec={<><span className="bd-spec-title">Normal</span><span>white capsule 52 · icon ink/2 · counts in cups, tabular</span></>}>
          <WithBrew>{(brew) => <div style={{ width: 370 }}><LevelPills brew={brew} /></div>}</WithBrew>
        </Cell>
        <Cell spec={<><span className="bd-spec-title">Low</span><span>the one state hue, on its icon and its word · tap Water when it's back</span></>}>
          <div className={h.pills} style={{ width: 370 }}>
            <LevelPill glyph="drop" name="Water" value="Under a cup" attention />
            <LevelPill glyph="bean" name="Beans" value="1 cup left" attention />
            <LevelPill glyph="care" name="Descale" value="Now" attention />
          </div>
        </Cell>
      </div>
      <Cell spec={<><span className="bd-spec-title">On the machine</span><span>the tank shows its water; low, its ring lights blue</span></>}>
        <span style={{ display: "flex", gap: 20, alignItems: "flex-end" }}>
          <Machine width={112} water={0.73} beans={0.32} />
          <Machine width={112} water={0.13} beans={0.32} ring="attention" />
        </span>
      </Cell>
    </Root>
  )
}

function BagCards() {
  return (
    <Root className={b.stack}>
      {(["geisha", "hambela", "pink"] as const).map((id) => (
        <Cell key={id} spec={<><span className="bd-spec-title">{BAGS[id].dialIn.word}</span><span>{BAGS[id].dialIn.tastings} tasting{BAGS[id].dialIn.tastings === 1 ? "" : "s"} · label {BAGS[id].label.colour} only on the bag</span></>}>
          <div style={{ width: 370 }}>
            <BagCard bag={BAGS[id]} />
          </div>
        </Cell>
      ))}
    </Root>
  )
}

function RoomTiles() {
  const states: [StateId, string, string][] = [
    ["ready", "Ready", "tile/on · white, lifted · disc white"],
    ["brewing", "Brewing", "on · the ring runs · Hero 56 ruby"],
    ["scheduled", "Asleep till 7:00", "tile/off · recessed into the page"],
    ["water", "Needs water", "on · disc and ring go blue"],
  ]
  return (
    <Root className={b.tiles}>
      <div className={b.grid2tight}>
        {states.map(([st, name, spec], i) => (
          <WithBrew key={st} state={st}>
            {(brew) => (
              <Cell spec={<><span className="bd-spec-title">{name}</span><span>{spec}</span></>}>
                <div style={{ width: 370 }}>
                  <RoomTile brew={brew} bag={[BAGS.geisha, BAGS.hambela, BAGS.pink, BAGS.geisha][i]} />
                </div>
              </Cell>
            )}
          </WithBrew>
        ))}
      </div>
      <Cell spec={<><span className="bd-spec-title">In the Kitchen, among the lights</span><span>small tile 177×64 · the same disc, the same ring</span></>}>
        <div className={b.kitchen}>
          <WithBrew state="brewing">{(brew) => <RoomTile brew={brew} bag={BAGS.hambela} compact />}</WithBrew>
          <OtherTile glyph="pendant" name="Pendants" state="70%" on />
          <OtherTile glyph="bulb" name="Counter" state="Off" />
          <OtherTile glyph="blind" name="Blinds" state="Open" on />
        </div>
      </Cell>
    </Root>
  )
}

function OtherTile({ glyph, name, state, on }: { glyph: "pendant" | "bulb" | "blind"; name: string; state: string; on?: boolean }) {
  return (
    <span className={`${h.tileSmall} ${on ? h.tileOn : h.tileOff}`}>
      <span className={h.disc} style={{ width: 46, height: 46 }}>
        <span className={h.discFace} style={{ width: 36, height: 36, background: on ? "#fff" : "rgba(120,120,128,.16)", boxShadow: on ? "0 0 0 .5px rgba(0,0,0,.06), 0 1px 2px rgba(0,0,0,.08)" : undefined }}>
          <Glyph name={glyph} size={20} color={on ? "#000" : "rgba(60,60,67,.55)"} />
        </span>
      </span>
      <span className={h.tileSmallText}>
        <b>{name}</b>
        <span>{state}</span>
      </span>
    </span>
  )
}

/* ---------- Moments ---------- */
function Pairing() {
  return (
    <Root className={b.row} dark>
      <Cell spec={<><span className="bd-spec-title">1 · Searching</span><span>scan the code on the machine; it looks nearby at once</span></>}>
        <div className={b.pairCard}>
          <span className={b.pairTop}>
            <span />
            <GlassCircle glyph="close" size={36} label="Close" />
          </span>
          <div className={b.viewfinder}>
            <div className={b.machineBack}>
              <div className={b.sticker}>
                <SetupCode />
                <span className={b.stickerDigits}>318 27 641</span>
              </div>
            </div>
            {[0, 1, 2, 3].map((i) => (
              <i key={i} className={b.bracket} data-c={i} />
            ))}
          </div>
          <b className={b.pairTitle}>Add Ondo</b>
          <p className={b.pairText}>Scan the code on the back of the machine, under the tank.</p>
          <span className={b.searching}>
            <Spinner /> Looking for Ondo nearby
          </span>
          <span className={b.pairLink}>Enter the code instead</span>
        </div>
      </Cell>
      <Cell spec={<><span className="bd-spec-title">2 · Found "Ondo · Kitchen"</span><span>name it and pick its room, one step</span></>}>
        <div className={b.pairCard}>
          <span className={b.pairTop}>
            <span />
            <GlassCircle glyph="close" size={36} label="Close" />
          </span>
          <div className={b.found}>
            <Machine width={118} water={0.73} beans={0.6} ring="lit" progress={1} />
          </div>
          <b className={b.pairTitle}>Ondo · Kitchen</b>
          <p className={b.pairText}>Found. Its ring is lit: this is the one on your counter.</p>
          <div className={b.field}>
            <span>Name</span>
            <b>Ondo</b>
          </div>
          <div className={b.rooms}>
            {["Kitchen", "Dining Room", "Office"].map((r, i) => (
              <span key={r} className={`${b.room} ${i === 0 ? b.roomOn : ""}`}>
                {i === 0 && <Glyph name="check" size={14} color="#fff" />}
                {r}
              </span>
            ))}
          </div>
          <div className={b.pairFoot}>
            <BrewButton label="Add to Kitchen" w="100%" />
          </div>
        </div>
      </Cell>
      <Cell spec={<><span className="bd-spec-title">3 · Connected</span><span>it lands as a tile in its room, ready</span></>}>
        <div className={b.pairCard}>
          <span className={b.pairTop}>
            <span />
            <GlassCircle glyph="close" size={36} label="Close" />
          </span>
          <span className={b.added}>
            <Glyph name="check" size={16} color="#000" /> Added to Kitchen
          </span>
          <div className={b.addedTile}>
            <WithBrew>{(brew) => <RoomTile brew={brew} bag={BAGS.geisha} />}</WithBrew>
          </div>
          <p className={b.pairText} style={{ marginTop: 18 }}>
            It's in your Home too: say "Brew coffee in the Kitchen", or add it to Control Center.
          </p>
          <div className={b.pairFoot}>
            <button type="button" className={`${h.quiet} ${b.wide}`}>
              Done
            </button>
          </div>
        </div>
      </Cell>
    </Root>
  )
}

function SetupCode() {
  // a deterministic 2D code (the machine's own setup code)
  const n = 21
  const cells: ReactNode[] = []
  let x = 7
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      x = (x * 1103515245 + 12345) & 0x7fffffff
      const finder = (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7)
      if (finder) continue
      if (x % 7 < 3) cells.push(<rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" />)
    }
  const finder = (fx: number, fy: number) => (
    <g key={`${fx}${fy}`}>
      <rect x={fx} y={fy} width="7" height="7" />
      <rect x={fx + 1} y={fy + 1} width="5" height="5" fill="#fff" />
      <rect x={fx + 2} y={fy + 2} width="3" height="3" />
    </g>
  )
  return (
    <svg width="74" height="74" viewBox="0 0 21 21" shapeRendering="crispEdges" fill="#000">
      {cells}
      {finder(0, 0)}
      {finder(14, 0)}
      {finder(0, 14)}
    </svg>
  )
}

function Spinner({ dark }: { dark?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x="7.2" y="1" width="1.6" height="4" rx="0.8" fill={dark ? "#fff" : "#000"} opacity={0.18 + (i / 8) * 0.7} transform={`rotate(${i * 45} 8 8)`} />
      ))}
    </svg>
  )
}

/** The brew's four stages as one bar, each its true length; filled to where it is */
function StageBar({ progress, dark }: { progress: number; dark?: boolean }) {
  const total = STAGES.reduce((a, x) => a + x.seconds, 0)
  let acc = 0
  return (
    <span className={b.stages}>
      {STAGES.map((st) => {
        const start = acc / total
        acc += st.seconds
        const end = acc / total
        const f = Math.max(0, Math.min(1, (progress - start) / (end - start)))
        return (
          <span key={st.id} className={b.stage} style={{ flex: st.seconds, background: dark ? "rgba(255,255,255,.16)" : "rgba(120,120,128,.16)" }}>
            <i style={{ width: `${f * 100}%`, background: dark ? RUBY_DARK : RUBY }} />
          </span>
        )
      })}
    </span>
  )
}

function LiveActivity() {
  return (
    <WithBrew state="brewing">
      {(brew) => (
        <Root className={b.laFrame}>
          <div className={b.lock}>
            <StatusBar dark />
            <span className={b.lockDate}>Wednesday 16 December</span>
            <span className={b.lockTime}>9:41</span>
            <div className={b.laSlot}>
              <Glass w={370} h={164} r={28} tone="dark" frost={18} className={b.la}>
                <span className={b.laTop}>
                  <Disc size={40} mode="brewing" progress={brew.progress} dark />
                  <span className={b.laTitle}>
                    <b>Pouring</b>
                    <span>
                      {brew.stageDetail} · Hambela, {brew.cups} cups
                    </span>
                  </span>
                  <span className={b.laTime}>{brew.timeLeft}</span>
                </span>
                <StageBar progress={brew.progress} dark />
                <span className={b.laFoot}>
                  <span>Ready about {readyAt(brew.secondsLeft)}</span>
                  <span className={b.laStop}>
                    <Glyph name="stop" size={14} color="#fff" /> Stop
                  </span>
                </span>
              </Glass>
            </div>
            <span className={b.lockButtons}>
              <span>
                <Glyph name="bulb" size={20} color="#fff" />
              </span>
              <span>
                <Glyph name="scan" size={20} color="#fff" />
              </span>
            </span>
            <span className={h.homeIndicator} style={{ background: "#fff" }} />
          </div>
          <div className={b.islands}>
            <Cell spec={<><span className="bd-spec-title">Island · compact</span><span>leading: the ring · trailing: time left, ruby-on-dark</span></>}>
              <div className={b.islandStage}>
                <span className={b.islandCompact}>
                  <Disc size={20} mode="brewing" progress={brew.progress} dark />
                  <span className={b.islandCamera} />
                  <span className={b.islandTime}>{brew.timeLeft}</span>
                </span>
              </div>
            </Cell>
            <Cell spec={<><span className="bd-spec-title">Island · minimal</span><span>beside another activity: the ring alone</span></>}>
              <div className={b.islandStage}>
                <span className={b.islandPill} />
                <span className={b.islandMinimal}>
                  <Disc size={20} mode="brewing" progress={brew.progress} dark />
                </span>
              </div>
            </Cell>
            <Cell spec={<><span className="bd-spec-title">Island · expanded</span><span>long-press · the stages, and Stop</span></>}>
              <div className={b.islandStage} style={{ height: 214 }}>
                <span className={b.islandExpanded}>
                  <span className={b.laTop}>
                    <Disc size={40} mode="brewing" progress={brew.progress} dark />
                    <span className={b.laTitle}>
                      <b>Pouring</b>
                      <span>{brew.stageDetail}</span>
                    </span>
                    <span className={b.laTime}>{brew.timeLeft}</span>
                  </span>
                  <StageBar progress={brew.progress} dark />
                  <span className={b.laFoot}>
                    <span>Hambela · {brew.cups} cups</span>
                    <span className={b.laStop}>
                      <Glyph name="stop" size={14} color="#fff" /> Stop
                    </span>
                  </span>
                </span>
              </div>
            </Cell>
          </div>
        </Root>
      )}
    </WithBrew>
  )
}

function ControlCenter() {
  return (
    <WithBrew state="brewing">
      {(brew) => (
        <Root className={b.cc}>
          <div className={b.ccWall}>
            <div className={b.ccGrid}>
              <Cell spec={<><span className="bd-spec-title">Ready</span><span>2×1 · tap to brew the usual</span></>}>
                <Glass w={168} h={72} r={36} tone="dark" frost={20} className={b.ccWide}>
                  <span className={b.ccDisc} style={{ background: "rgba(255,255,255,.16)" }}>
                    <Glyph name="ondo" size={22} color="#fff" />
                  </span>
                  <span className={b.ccText}>
                    <b>Ondo</b>
                    <span>2 cups</span>
                  </span>
                </Glass>
              </Cell>
              <Cell spec={<><span className="bd-spec-title">Brewing</span><span>the tile goes white, as Home's on tiles</span></>}>
                <div className={b.ccWideOn}>
                  <Disc size={40} mode="brewing" progress={brew.progress} />
                  <span className={b.ccText} style={{ color: "#000" }}>
                    <b>Ondo</b>
                    <span style={{ color: "rgba(60,60,67,.6)" }}>{brew.timeLeft} left</span>
                  </span>
                </div>
              </Cell>
              <Cell spec={<><span className="bd-spec-title">1×1</span><span>off · on</span></>}>
                <span style={{ display: "flex", gap: 14 }}>
                  <Glass w={72} h={72} tone="dark" frost={20}>
                    <Glyph name="ondo" size={26} color="#fff" />
                  </Glass>
                  <span className={b.ccSmallOn}>
                    <Disc size={44} mode="brewing" progress={brew.progress} />
                  </span>
                </span>
              </Cell>
            </div>
          </div>
        </Root>
      )}
    </WithBrew>
  )
}

function TasteCheck() {
  return (
    <Root className={b.row}>
      <WithBrew patch={{ phase: "done", progress: 1 }}>
        {(brew) => (
          <Cell spec={<><span className="bd-spec-title">Ready to pour</span><span>the dock asks, once, and is easy to ignore</span></>}>
            <div className={b.checkBox}>
              <div style={{ position: "absolute", left: 16, right: 16, top: 16 }}>
                <RoomTile brew={brew} bag={BAGS.pink} />
              </div>
              <Dock brew={brew} bag={BAGS.pink} />
            </div>
          </Cell>
        )}
      </WithBrew>
      <WithBrew patch={{ strength: 0.75, strengthWord: "A touch richer" }}>
        {(brew) => (
          <Cell spec={<><span className="bd-spec-title">Answered: Richer</span><span>the next cup moves a step; the pill shows where</span></>}>
            <div className={b.checkBox}>
              <div className={b.answered}>
                <StrengthPill value={brew.strength} w={84} h={180} still />
                <span className={b.answeredText}>
                  <b>Next one a touch richer</b>
                  <span>Pink Bourbon learns: 1 of 3 tastings</span>
                  <span className={h.tnum}>93 → 94 °C · 1:16 → 1:15.5</span>
                </span>
              </div>
              <span className={b.toast}>
                <Glass w={260} h={48} className={b.toastGlass}>
                  <Glyph name="check" size={16} /> Saved for Pink Bourbon
                </Glass>
              </span>
            </div>
          </Cell>
        )}
      </WithBrew>
    </Root>
  )
}

function AppIcon() {
  return (
    <Root className={b.row}>
      {(["light", "dark", "tinted"] as const).map((m) => (
        <Cell key={m} spec={<><span className="bd-spec-title">{m[0].toUpperCase() + m.slice(1)}</span><span>{m === "light" ? "the front control, its ring lit ruby" : m === "dark" ? "ruby-on-dark ring" : "one ink, the system's tint"}</span></>}>
          <span className={b.iconCol}>
            <Icon mode={m} size={120} />
            <span className={b.iconRow}>
              <Icon mode={m} size={60} />
              <span className={b.iconLabel} style={{ color: m === "light" ? "#000" : "#fff" }}>
                Ondo
              </span>
            </span>
          </span>
        </Cell>
      ))}
    </Root>
  )
}

function Icon({ mode, size }: { mode: "light" | "dark" | "tinted"; size: number }) {
  const ring = mode === "light" ? RUBY : mode === "dark" ? RUBY_DARK : "#d8d8dc"
  const ground = mode === "light" ? "linear-gradient(180deg,#ffffff,#e9e9ec)" : mode === "dark" ? "linear-gradient(180deg,#2a2a2d,#0e0e10)" : "linear-gradient(180deg,#3a3a3d,#1c1c1e)"
  const knob = mode === "light" ? "linear-gradient(160deg,#ffffff,#d4d4d9)" : mode === "dark" ? "linear-gradient(160deg,#5a5a5e,#2a2a2d)" : "linear-gradient(160deg,#6a6a6e,#3a3a3d)"
  return (
    <span className={b.icon} style={{ width: size, height: size, borderRadius: size * 0.225, background: ground }}>
      <span className={b.iconRing} style={{ width: size * 0.62, height: size * 0.62, boxShadow: `inset 0 0 0 ${size * 0.028}px ${ring}` }}>
        <span className={b.iconKnob} style={{ width: size * 0.47, height: size * 0.47, background: knob }} />
      </span>
    </span>
  )
}

/* ---------- Foundations ---------- */
function TypeFrame() {
  const rows: [string, string, React.CSSProperties, string][] = [
    ["Large Title", "Kitchen", { font: "700 34px/41px var(--sf)", letterSpacing: 0.4 }, "SF Pro Display 34/41 · Bold · +0.40"],
    ["Hero", "3:12", { font: "500 56px/60px var(--sf)", letterSpacing: -1.2, color: RUBY, fontVariantNumeric: "tabular-nums" }, "SF Pro Display 56/60 · Medium · −1.2 · tabular"],
    ["Title 2", "In the hopper", { font: "700 22px/28px var(--sf)", letterSpacing: -0.26 }, "SF Pro Display 22/28 · Bold · −0.26"],
    ["Headline", "Pink Bourbon Thermal Shock", { font: "600 17px/22px var(--sf)", letterSpacing: -0.43 }, "SF Pro Text 17/22 · Semibold · −0.43"],
    ["Subhead", "A touch brighter · 2 cups", { font: "400 15px/20px var(--sf)", letterSpacing: -0.23, color: "rgba(60,60,67,.6)" }, "SF Pro Text 15/20 · Regular · −0.23 · ink/2"],
    ["Footnote", "94 °C · 1:16.5 · Medium-fine", { font: "400 13px/18px var(--sf)", letterSpacing: -0.08, color: "rgba(60,60,67,.6)", fontVariantNumeric: "tabular-nums" }, "SF Pro Text 13/18 · Regular · −0.08 · tabular"],
  ]
  return (
    <Root className={b.typeFrame}>
      {rows.map(([name, sample, style, spec]) => (
        <div key={name} className={b.typeRow}>
          <span className={b.typeName}>{name}</span>
          <span style={style}>{sample}</span>
          <span className={b.typeSpec}>{spec}</span>
        </div>
      ))}
    </Root>
  )
}

function ColourFrame() {
  const sw: [string, string, string, boolean?][] = [
    ["ondo/ruby", "#B81D3A", "Ondo's colour: filter coffee held to the light"],
    ["ondo/ruby-on-dark", "#FF5470", "the Lock Screen, the Island", true],
    ["state/attention", "#0A7CFF", "needs your hand: water, beans, descale"],
    ["ink/1", "#000000", "titles, values, actions"],
    ["ink/2", "rgba(60,60,67,.6)", "state lines"],
    ["ground", "#F2F2F4", "the room page"],
    ["tile/on", "#FFFFFF", "working: opaque, lifted"],
    ["tile/off", "#E5E5E8", "asleep: recessed"],
  ]
  return (
    <Root className={b.colourFrame}>
      <div className={b.swatches}>
        {sw.map(([name, v, job]) => (
          <span key={name} className={b.swatch}>
            <span className={b.chip} style={{ background: v }} />
            <b>{name}</b>
            <span className={h.tnum}>{v}</span>
            <span>{job}</span>
          </span>
        ))}
      </div>
      <div className={b.ramp}>
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <span key={v} className={b.rampStep}>
            <span className={b.rampChip} style={{ background: brewColour(v) }}>
              <i />
            </span>
            <b>{["Brighter", "A touch brighter", "Balanced", "A touch richer", "Richer"][v * 4]}</b>
            <span className={h.tnum}>{hex(brewColour(v))}</span>
          </span>
        ))}
        <Spec>
          <span className="bd-spec-title">brew/* · the coffee itself</span>
          <span>the strength pill's liquid and the carafe · never a UI colour</span>
        </Spec>
      </div>
    </Root>
  )
}

function Materials() {
  return (
    <Root className={b.materials}>
      <div className={b.matStage}>
        <div className={b.matContent}>
          <Pouch bag={BAGS.geisha} width={120} />
          <Pouch bag={BAGS.pink} width={120} />
          <Pouch bag={BAGS.hambela} width={120} />
        </div>
        <div className={b.matGlass}>
          <Glass w={150} h={64}>
            <b className={b.matLabel}>Regular</b>
          </Glass>
          <Glass w={150} h={64} tone="clear">
            <b className={b.matLabel}>Clear</b>
          </Glass>
          <Glass w={150} h={64} tone="dark" frost={14}>
            <b className={b.matLabel} style={{ color: "#fff" }}>
              Dark
            </b>
          </Glass>
        </div>
      </div>
      <Spec>
        <span className="bd-spec-title">Glass · controls over content only</span>
        <span>regular: fill white 46% · clear 16% · dark black 38%</span>
        <span className="bd-spec-figma">Glass light −45° 80% · refraction .5 · depth 14 · dispersion 0 · frost 6 (dark 14)</span>
      </Spec>
      <div className={b.matRow}>
        <Cell spec={<><span className="bd-spec-title">tile/on</span><span className="bd-spec-figma">drop 0 .5 1 / 8% + 0 6 20 / 6%</span></>}>
          <span className={b.matTile} style={{ background: "#fff", boxShadow: "0 0 0 .5px rgba(0,0,0,.04), 0 .5px 1px rgba(0,0,0,.08), 0 6px 20px rgba(0,0,0,.06)" }} />
        </Cell>
        <Cell spec={<><span className="bd-spec-title">tile/off</span><span className="bd-spec-figma">fill #E5E5E8 · inner shadow 0 .5 1 / 6%</span></>}>
          <span className={b.matTile} style={{ background: "#E5E5E8", boxShadow: "inset 0 .5px 1px rgba(0,0,0,.06)" }} />
        </Cell>
        <Cell spec={<><span className="bd-spec-title">brew/* liquid</span><span className="bd-spec-figma">linear: surface white 28% → 0 over 14</span></>}>
          <StrengthPill value={0.6} w={84} h={110} still />
        </Cell>
        <Cell spec={<><span className="bd-spec-title">sheet + scrim</span><span className="bd-spec-figma">scrim black 24% · drop 0 −12 40 / 10%</span></>}>
          <span className={b.matSheet}>
            <span />
          </span>
        </Cell>
      </div>
    </Root>
  )
}

function MotionFrame() {
  const reduce = useReducedMotion()
  return (
    <Root className={b.motionFrame}>
      <MotionSpec title="Press" timing="on pointer-down · spring 987 / 63" easing="response .2 · damping 1" figma="Motion: scale 1 → .97, spring">
        <motion.span
          className={h.primary}
          style={{ width: 200, height: 56, flex: "none" }}
          animate={reduce ? undefined : { scale: [1, 0.97, 0.97, 1, 1], backgroundColor: [RUBY, "#9E1631", "#9E1631", RUBY, RUBY] }}
          transition={{ duration: 1.8, times: [0, 0.06, 0.3, 0.4, 1], repeat: Infinity, ease: "easeOut" }}
        >
          Brew 2 cups
        </motion.span>
      </MotionSpec>
      <MotionSpec title="Fill settles on a word" timing="drag 1:1 · release: spring 632 / 50" easing="response .25 · damping 1" figma="Motion: height, fill colour (brew/*), spring">
        <FillLoop />
      </MotionSpec>
      <MotionSpec title="Sheet rises" timing="spring 224 / 26 · scrim 250 ms" easing="response .42 · damping .86" figma="Motion: y 760 → 0, spring; scrim opacity">
        <div className={b.sheetLoop}>
          <motion.div className={b.sheetLoopSheet} animate={reduce ? { opacity: [0, 1, 1, 0] } : { y: [190, 0, 0, 190] }} transition={reduce ? { duration: 3, repeat: Infinity } : { duration: 3, times: [0, 0.18, 0.75, 0.9], repeat: Infinity, ease: [0.2, 1.1, 0.3, 1] }}>
            <span className={b.sheetLoopPill} />
          </motion.div>
        </div>
      </MotionSpec>
    </Root>
  )
}

function FillLoop() {
  const reduce = useReducedMotion()
  const hs = ["57%", "78%", "78%", "35%", "35%", "57%"]
  return (
    <span className={h.pill} style={{ width: 84, height: 180, borderRadius: 28 }}>
      <motion.span
        className={h.pillFill}
        animate={reduce ? undefined : { height: hs, backgroundColor: [brewColour(0.5), brewColour(0.75), brewColour(0.75), brewColour(0.25), brewColour(0.25), brewColour(0.5)] }}
        transition={{ duration: 4, times: [0, 0.12, 0.4, 0.52, 0.8, 0.92], repeat: Infinity, type: "tween", ease: [0.25, 1, 0.5, 1] }}
        style={{ height: "57%", display: "block" }}
      >
        <span className={h.pillSurface} />
      </motion.span>
    </span>
  )
}

/* ---------- the row ---------- */
const phone = (state: StateId, bag: Bag, screen: "home" | "brew" = "home") => () => <PhoneShot Phone={Phone} state={state} bag={bag} screen={screen} />

export const frames: FrameSpec[] = [
  { id: "home-ready", name: "Home · Ready", group: "Screens", w: 402, h: 874, render: phone("ready", BAGS.geisha) },
  { id: "home-brewing", name: "Home · Brewing", group: "Screens", w: 402, h: 874, render: phone("brewing", BAGS.hambela) },
  { id: "brew-sheet", name: "Brew sheet", group: "Screens", w: 402, h: 874, render: phone("ready", BAGS.pink, "brew") },
  { id: "home-water", name: "Home · Needs water", group: "Screens", w: 402, h: 874, render: phone("water", BAGS.geisha) },
  { id: "home-scheduled", name: "Home · Asleep till 7:00", group: "Screens", w: 402, h: 874, render: phone("scheduled", BAGS.hambela) },

  { id: "brew-control", name: "Brew control", group: "Controls", w: 840, h: 480, fill: GROUND, render: () => <BrewControl /> },
  { id: "taste-control", name: "Taste · Brighter ↔ Richer", group: "Controls", w: 720, h: 470, fill: "#FFFFFF", render: () => <TasteControl /> },
  { id: "cups-control", name: "Cups", group: "Controls", w: 700, h: 260, fill: "#FFFFFF", render: () => <CupsControl /> },
  { id: "buttons-nav", name: "Buttons and navigation", group: "Controls", w: 900, h: 520, fill: GROUND, render: () => <ButtonsNav /> },

  { id: "levels", name: "Levels", group: "Status", w: 680, h: 300, fill: GROUND, render: () => <Levels /> },
  { id: "bag-cards", name: "Bag cards", group: "Status", w: 420, h: 640, fill: GROUND, render: () => <BagCards /> },
  { id: "room-tile", name: "Room tile", group: "Status", w: 820, h: 640, fill: GROUND, render: () => <RoomTiles /> },

  { id: "pairing", name: "Pairing", group: "Moments", w: 1280, h: 760, fill: "#1C1C1E", render: () => <Pairing /> },
  { id: "live-activity", name: "Live Activity", group: "Moments", w: 900, h: 874, fill: "#FFFFFF", render: () => <LiveActivity /> },
  { id: "control-center", name: "Control Center", group: "Moments", w: 640, h: 300, fill: "#000", render: () => <ControlCenter /> },
  { id: "taste-check", name: "Taste check", group: "Moments", w: 912, h: 470, fill: "#FFFFFF", render: () => <TasteCheck /> },
  { id: "app-icon", name: "App icon", group: "Moments", w: 640, h: 300, fill: "#FFFFFF", render: () => <AppIcon /> },

  { id: "type", name: "Type", group: "Foundations", w: 760, h: 470, fill: "#FFFFFF", render: () => <TypeFrame /> },
  { id: "colour", name: "Colour", group: "Foundations", w: 840, h: 470, fill: "#FFFFFF", render: () => <ColourFrame /> },
  { id: "materials", name: "Materials", group: "Foundations", w: 760, h: 560, fill: GROUND, render: () => <Materials /> },
  { id: "motion", name: "Motion", group: "Foundations", w: 900, h: 340, fill: "#FFFFFF", render: () => <MotionFrame /> },
]
