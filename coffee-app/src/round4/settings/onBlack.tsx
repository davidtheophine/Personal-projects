import type { ReactNode } from "react"
import { Avatar, Word } from "../kit"
import type { R4Ctx } from "../types"
import {
  CARE_WORDS,
  CareBar,
  CloseBar,
  DescaleBar,
  DescaleWords,
  Detail,
  DoneBar,
  DoneWords,
  Forget,
  FULL,
  MachineFacts,
  NameSentence,
  RoomPicker,
  Row,
  RunBar,
  StageLine,
  Statement,
  Switches,
  W,
  cupsWord,
  isDue,
  isLow,
  leftAt,
  nextBrew,
  stageAt,
  useFill,
  useNotifs,
  useRun,
  type Supply,
} from "./shared"
import s from "./settings.module.css"

/**
 * Said in words: a page on black, no photo. The machine's state is his sentence at 40 ("Ondo in the Kitchen has water
 * for 6 cups and beans for 14"), its white words the ones you can act on; the rest is a short list over the bar. Care
 * shows the level as one big figure over a row of cups; the descale, its time left big over the three stages.
 */

function Page({ ctx, gear, top, foot, anchor, bar }: { ctx: R4Ctx; gear?: boolean; top: ReactNode; foot?: ReactNode; anchor?: boolean; bar: ReactNode }) {
  return (
    <div className={s.page} data-part="settings-page" data-look="on-black">
      {gear && <Avatar ground="black" onPress={() => ctx.go("settings")} />}
      <div className={s.pageTop}>
        {top}
        {foot && !anchor && <div className={s.pageFlow}>{foot}</div>}
      </div>
      {foot && anchor && <div className={s.pageFoot}>{foot}</div>}
      {bar}
    </div>
  )
}

/** a white word you act on, with the punctuation after it kept on its line */
const Act = ({ onPress, children, tail }: { onPress: () => void; children: ReactNode; tail?: string }) => (
  <span className={s.keep}>
    <Word onPress={onPress}>{children}</Word>
    {tail}
  </span>
)

/** the machine's state as the sentence: what it needs said first, then what it has, then the descale */
function StateSentence({ ctx }: { ctx: R4Ctx }) {
  const { machine: m, go } = ctx
  const lowW = isLow(ctx, "water")
  const lowB = isLow(ctx, "beans")
  const due = isDue(m)
  const water = (tail?: string) => (
    <Act onPress={() => go("care-water")} tail={tail}>
      {cupsWord(m.water)}
    </Act>
  )
  const beans = (tail?: string) => (
    <Act onPress={() => go("care-beans")} tail={tail}>
      {m.beans === 1 ? "1 cup" : String(m.beans)}
    </Act>
  )
  const end = due ? "." : undefined
  return (
    <Statement>
      <Word onPress={() => go("machine")}>{m.name}</Word> in the <Word onPress={() => go("machine")}>{m.room}</Word>{" "}
      {lowW && lowB ? (
        <>
          needs <Act onPress={() => go("care-water")}>water</Act> and <Act onPress={() => go("care-beans")} tail={end}>beans</Act>
        </>
      ) : lowW ? (
        <>
          needs <Act onPress={() => go("care-water")}>water</Act> and has beans for {beans(end)}
        </>
      ) : lowB ? (
        <>
          needs <Act onPress={() => go("care-beans")}>beans</Act> and has water for {water(end)}
        </>
      ) : (
        <>
          has water for {water()} and beans for {beans(end)}
        </>
      )}
      {due ? (
        <>
          {" "}
          It's time to <Act onPress={() => go("descale")}>descale</Act>
        </>
      ) : (
        <>
          , and descales in <Act onPress={() => go("descale")}>{m.descaleIn} brews</Act>
        </>
      )}
    </Statement>
  )
}

/* ---------- care: the level as one big figure over a row of cups ---------- */

export function Cups({ level, full }: { level: number; full: number }) {
  return (
    <div className={s.cupsBlock}>
      <div className={s.bigFigure} aria-live="polite">
        <span className={s.num}>{level}</span>
        <span className={s.bigOf}>of {full} cups</span>
      </div>
      <div className={s.cells} data-many={full > 8 || undefined}>
        {Array.from({ length: full }, (_, i) => (
          <span key={i} data-on={i < level || undefined} />
        ))}
      </div>
    </div>
  )
}

function Care({ ctx, k }: { ctx: R4Ctx; k: Supply }) {
  const { level, isFull } = useFill(ctx, k)
  const t = CARE_WORDS[k]
  return (
    <Page
      ctx={ctx}
      gear
      top={
        <>
          <Statement>{isFull ? t.done : t.todo}</Statement>
          <Detail className={s.gapS}>{t.how}</Detail>
        </>
      }
      foot={<Cups level={level} full={FULL[k]} />}
      anchor
      bar={<CareBar ctx={ctx} k={k} />}
    />
  )
}

function Run({ ctx }: { ctx: R4Ctx }) {
  const p = useRun(ctx)
  return (
    <Page
      ctx={ctx}
      gear
      top={
        <Statement>
          <W>{stageAt(p).stage.verb}</W>
        </Statement>
      }
      foot={
        <>
          <div className={s.bigFigure} data-time>
            <span className={s.num}>{leftAt(p)}</span>
            <span className={s.bigOf}>left</span>
          </div>
          <StageLine p={p} />
        </>
      }
      anchor
      bar={<RunBar ctx={ctx} />}
    />
  )
}

function SettingsPage({ ctx }: { ctx: R4Ctx }) {
  const { count } = useNotifs()
  return (
    <Page
      ctx={ctx}
      top={<StateSentence ctx={ctx} />}
      foot={
        <div className={s.rows}>
          <Row label="Coffees" value={String(ctx.library.length)} onPress={() => ctx.go("library")} />
          <Row label="Your brews" value={nextBrew(ctx)} onPress={() => ctx.go("brews")} />
          <Row label="Notifications" value={count ? `${count} on` : "Off"} onPress={() => ctx.go("notifications")} />
          <Row label="What the taste means" onPress={() => ctx.go("taste-guide")} />
        </div>
      }
      bar={<CloseBar ctx={ctx} />}
    />
  )
}

export function OnBlack(ctx: R4Ctx) {
  switch (ctx.view) {
    case "machine":
      return (
        <Page
          ctx={ctx}
          top={
            <>
              <NameSentence ctx={ctx} />
              <RoomPicker ctx={ctx} />
            </>
          }
          foot={
            <>
              <MachineFacts />
              <Forget ctx={ctx} />
            </>
          }
          bar={<CloseBar ctx={ctx} />}
        />
      )
    case "notifications":
      return <Page ctx={ctx} top={<Statement><W>Tell me when</W></Statement>} foot={<Switches />} bar={<CloseBar ctx={ctx} />} />
    case "care-water":
      return <Care ctx={ctx} k="water" key="water" />
    case "care-beans":
      return <Care ctx={ctx} k="beans" key="beans" />
    case "descale":
      return <Page ctx={ctx} gear top={<DescaleWords ctx={ctx} />} bar={<DescaleBar ctx={ctx} />} />
    case "descale-run":
      return <Run ctx={ctx} />
    case "descale-done":
      return <Page ctx={ctx} gear top={<DoneWords ctx={ctx} />} bar={<DoneBar ctx={ctx} />} />
    default:
      return <SettingsPage ctx={ctx} />
  }
}
