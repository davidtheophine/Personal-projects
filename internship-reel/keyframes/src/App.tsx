import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { PROTOTYPE } from "./prototype"
import { CommentLayer, CommentsPage, CommentToggle, openComment, useComments } from "./frame/Comments"
import type { Comment, VersionRules } from "./frame/Comments"
import { Frame, Icon, RoundsNav, SideNav } from "./frame/Frame"
import type { SideIteration, SideSwitch } from "./frame/Frame"
import { Stage } from "./frame/Stage"
import { Board } from "./frame/canvas/Board"
import { CanvasBoundary } from "./frame/canvas/Boundary"
import { BROWSER_KEY, commentStore } from "./frame/store"
import { Toast, toastHistory } from "./frame/toast"
import type { Picks, Version } from "./frame/types"

/**
 * The prototype in its frame: the version's screens in the sidebar card; the versions and Comments as tabs in the
 * panel's bar, with Present and Comment on its right; the version's stage filling the panel. What the prototype is
 * lives in src/prototype.tsx: this file draws any prototype.
 *
 * The address: ?tab= names the version (or comments), and the hash the screen, so a link opens where it was copied. A
 * bare address opens the latest version on its first screen. ?mode=present (Present's link, to share) is the
 * presentation: that version alone, no tabs, every choice at its default but the ones marked `present`.
 *
 * A version can have a twin, the same version on the other device (web and phone): one tab stands for both, and the view
 * switcher moves between them, in the presentation too. ?tab= names whichever is on show.
 *
 * A version with iterations has the canvas too (src/frame/canvas/): Canvas in the bar shows them live around the
 * prototype. Comments are off while it's open, and it's never presented.
 *
 * A round can have a canvas of its own instead (Version.canvas), a page laying the round out: the round's tab stands
 * for both, and Canvas in the bar turns it on and off. It stays on as you go from round to round, each opening on its
 * own canvas, and off again you're back on the screen you left. ?tab= names whichever is on show.
 */
const params = new URLSearchParams(window.location.search)
const PRESENT = params.get("mode") === "present"
/** The tabs: each version, oldest first */
const VERSIONS = PROTOTYPE.versions
/**
 * Every version: the tabs, and the twins and canvases behind them (a twin is the same version on the other device; a
 * canvas, the round laid out on a page)
 */
const ALL = VERSIONS.flatMap((v) => [v, ...(v.twin ? [v.twin] : []), ...(v.canvas ? [v.canvas] : [])])
const LATEST = VERSIONS[VERSIONS.length - 1]
const COMMENTS = "comments"
/** The sidebar lists the rounds, not a round's screens (Prototype.sidebar), newest first. The checks set
    window.__frameSidebar to drive either sidebar whatever the prototype picked (checks/lib.mjs) */
const BY_ROUNDS = ((window as Window & { __frameSidebar?: string }).__frameSidebar ?? PROTOTYPE.sidebar) === "rounds"
const ROUNDS = [...VERSIONS].reverse().map((v) => ({ id: v.id, label: v.label }))
document.title = PROTOTYPE.title

const versionOf = (tab: string): Version | undefined => ALL.find((v) => v.id === tab)
/** The tab a version is shown under: its own, or the one it's the twin or the canvas of */
const tabOf = (v: Version) => VERSIONS.find((t) => t.id === v.id || t.twin?.id === v.id || t.canvas?.id === v.id) ?? v
/** A round's canvas (Version.canvas) rather than a version of the prototype */
const isCanvas = (v: Version | undefined) => !!v && tabOf(v).canvas?.id === v.id
const deviceOf = (v: Version) => v.device ?? "phone"
/** The version on the other device, if it has one: its twin, or the tab it's the twin of */
const partnerOf = (v: Version): Version | undefined => v.twin ?? VERSIONS.find((t) => t.twin?.id === v.id)
/** What the comments call a version: a pair is named by its device too ("V1 · Mobile") */
const labelOf = (v: Version) => {
  const tab = VERSIONS.find((t) => t.id === v.id || t.twin?.id === v.id) ?? v
  return tab.twin ? `${tab.label} · ${deviceOf(v) === "desktop" ? "Web" : "Mobile"}` : v.label
}
const screensOf = (v: Version) => v.groups.flatMap((g) => g.screens)
/** The screen `want` if the version has it, else `then` if it has that (the one it was last on), else its first */
const screenIn = (v: Version, want: string, then?: string) => {
  const ids = screensOf(v).map((s) => s.id)
  return ids.includes(want) ? want : then && ids.includes(then) ? then : ids[0]
}
const hashScreen = () => decodeURIComponent(window.location.hash.slice(1))

/** The iteration a version opens on: its latest, the last listed (David, Dec 4), when it lists them in the sidebar */
const latestIteration = (v: Version) => (v.sidebarIterations && v.iterations?.length ? v.iterations[v.iterations.length - 1] : undefined)
/**
 * A pick's value before anyone picks: the latest iteration's (an iteration-only pick such as `iteration` has no pill),
 * else its choice's default, else the first iteration's
 */
const defaultIteration = (v: Version, key: string) =>
  latestIteration(v)?.picks[key] ?? v.choices?.find((c) => c.id === key)?.default ?? v.iterations?.[0]?.picks[key]
const defaultsOf = (v: Version): Picks => ({ ...Object.fromEntries((v.choices ?? []).map((c) => [c.id, c.default])), ...(latestIteration(v)?.picks ?? {}) })
/** The rules the comments know a version of a screen by: the pills' names, each one's default, and the theme-only ones */
const rulesOf = (v: Version): VersionRules => ({
  defaults: Object.fromEntries((v.choices ?? []).map((c) => [c.name ?? c.label, c.options.find((o) => o.id === c.default)?.label ?? c.default])),
  themeOnly: (v.choices ?? []).filter((c) => c.themeOnly).map((c) => c.name ?? c.label),
})
/** The address with another screen, or (a pick in the tabs) another tab too */
const address = (screen: string | null, tab?: string) => {
  const q = new URLSearchParams(window.location.search)
  if (tab) q.set("tab", tab)
  const search = q.toString()
  return `${window.location.pathname}${search ? `?${search}` : ""}${screen ? `#${encodeURIComponent(screen)}` : window.location.hash}`
}

// What the prototype is, in plain words, for the checks (checks/smoke.mjs, desktop.mjs): its versions (the tabs, each
// with its twin and its canvas), screens, choices and iterations, and where its comments are kept
const describe = (v: Version) => ({
  id: v.id,
  label: v.label,
  device: deviceOf(v),
  screens: screensOf(v).map((s) => s.id),
  routes: screensOf(v).map((s) => s.route ?? null),
  choices: (v.choices ?? []).map((c) => ({
    id: c.id,
    name: c.name ?? c.label,
    label: c.label,
    options: c.options.map((o) => o.label),
    optionIds: c.options.map((o) => o.id),
    default: c.options.find((o) => o.id === c.default)?.label ?? c.default,
    present: !!c.present,
    themeOnly: !!c.themeOnly,
    screens: c.screens ?? null,
  })),
  iterations: (v.iterations ?? []).map((it) => ({ id: it.id, label: it.label, picks: it.picks, focus: it.focus ?? null })),
})
;(window as Window & { __prototype?: unknown }).__prototype = {
  title: PROTOTYPE.title,
  commenter: PROTOTYPE.commenter?.trim() || null,
  comments: { where: commentStore.where, key: BROWSER_KEY },
  toasts: toastHistory,
  versions: VERSIONS.map((v) => ({ ...describe(v), twin: v.twin ? describe(v.twin) : null, canvas: v.canvas ? describe(v.canvas) : null })),
}

function initialTab() {
  const t = params.get("tab") ?? ""
  return versionOf(t) || (t === COMMENTS && !PRESENT) ? t : LATEST.id
}

/** Present: this version's presentation in a new tab, from the screen on show (the latest's from the comments): a link to share */
function PresentButton({ tab, screen }: { tab: string; screen: string }) {
  const v = versionOf(tab)
  const q = new URLSearchParams({ mode: "present", tab: v?.id ?? LATEST.id })
  const href = `${window.location.pathname}?${q}${v ? `#${encodeURIComponent(screen)}` : ""}`
  return (
    <a className="frame-tab present-link" href={href} target="_blank" rel="noreferrer" title="Opens the presentation in a new tab: a link to share">
      <Icon name="play" size={12} />
      Present
    </a>
  )
}

export function App() {
  const [tab, setTab] = useState(initialTab)
  const [screen, setScreen] = useState(() => screenIn(versionOf(initialTab()) ?? LATEST, hashScreen()))
  const version = versionOf(tab)
  // a pick in the sidebar starts its screen afresh, even the one on show
  const [visit, setVisit] = useState(0)
  // each version's picks, kept while you look at another
  const [picks, setPicks] = useState<Record<string, Picks>>(() => Object.fromEntries(ALL.map((v) => [v.id, defaultsOf(v)])))
  // comments: all of them, comment mode, and how many are open on the screen on show
  const { comments, loaded, where, save, remove } = useComments()
  const [commenting, setCommenting] = useState(false)
  const [hereCount, setHereCount] = useState(0)
  const onCount = useCallback((n: number) => setHereCount(n), [])
  // a desktop version's page (an iframe): the comment layer reads its document; on a phone tab the layer reads this page
  const frame = useRef<HTMLIFrameElement>(null)
  // the canvas, asked for in the bar and kept from tab to tab: a round's own (Version.canvas) is a version, on show in
  // the prototype's place; otherwise the iterations' board opens while the version on show has iterations to put on it
  const [canvasAsked, setCanvas] = useState(() => isCanvas(versionOf(initialTab())))
  const round = version && tabOf(version)
  const onCanvas = isCanvas(version)
  const boardOn = canvasAsked && !PRESENT && !round?.canvas && !!version?.iterations?.length
  // where each version was left, to come back to: its screen, and each tab's version of the prototype (it or its twin)
  const lastScreen = useRef<Record<string, string>>({})
  const lastShown = useRef<Record<string, string>>({})
  useEffect(() => {
    if (!version) return
    lastScreen.current[version.id] = screen
    if (!isCanvas(version)) lastShown.current[tabOf(version).id] = version.id
  }, [version, screen])

  // the address always names the screen on show (the comments file a pin under it); a bare one stays on the latest
  // version, whichever that is, until a tab is picked
  useEffect(() => {
    if (version && hashScreen() !== screen) history.replaceState(null, "", address(screen))
  }, [screen, version])
  const show = useCallback((id: string) => {
    setScreen(id)
    setVisit((n) => n + 1)
  }, [])
  // a link pasted into this tab, or Back in the browser: its screen, if this version has it
  const tabNow = useRef(tab)
  tabNow.current = tab
  useEffect(() => {
    const onHash = () => {
      const v = versionOf(tabNow.current)
      if (v) show(screenIn(v, hashScreen()))
    }
    window.addEventListener("hashchange", onHash)
    return () => window.removeEventListener("hashchange", onHash)
  }, [show])

  /** Another tab: a version opens on the same screen if it has one, else on the one it was left on, else its first */
  const pick = (t: string, at?: string) => {
    const v = versionOf(t)
    const id = v ? screenIn(v, at ?? screen, lastScreen.current[v.id]) : null
    setTab(t)
    setCommenting(false)
    if (id) show(id)
    history.replaceState(null, "", address(id, t))
  }
  /**
   * A tab: on its canvas while the canvas is on and it has one; else on the device on show if it has a twin there
   * (from a canvas, on the version of it last on show)
   */
  const pickTab = (v: Version) => {
    if (canvasAsked && v.canvas && !PRESENT) return pick(v.canvas.id)
    if (onCanvas) return pick(lastShown.current[v.id] ?? v.id)
    const twin = v.twin && version && deviceOf(v) !== deviceOf(version) && deviceOf(v.twin) === deviceOf(version) ? v.twin : v
    pick(twin.id)
  }
  /** Canvas in the bar: the round's own on or off, each side on the screen it was left on; else the iterations' board */
  const toggleCanvas = () => {
    setCommenting(false)
    setCanvas(!(onCanvas || boardOn))
    if (!round?.canvas) return
    const to = onCanvas ? lastShown.current[round.id] ?? round.id : round.canvas.id
    pick(to, lastScreen.current[to])
  }
  /** The same version on the other device, keeping the picks the two share (the theme, say) */
  const partner = version && partnerOf(version)
  const toTwin = partner && version ? () => {
    const shared = Object.fromEntries((partner.choices ?? []).flatMap((c) => {
      const mine = picks[version.id]?.[c.id]
      return mine && c.options.some((o) => o.id === mine) ? [[c.id, mine]] : []
    }))
    setPicks((p) => ({ ...p, [partner.id]: { ...p[partner.id], ...shared } }))
    pick(partner.id)
  } : undefined
  // Show on page: its version, then its screen, then its thread (the canvas on for one left on a round's canvas, off
  // for the rest: the board has no comments)
  const goTo = (c: Comment) => {
    const v = versionOf(c.tab)
    if (!v) return
    setCanvas(isCanvas(v))
    pick(c.tab, c.href.replace(/^#/, ""))
    openComment(c.id)
  }
  const onPick = (choice: string, option: string) => {
    if (version) setPicks((p) => ({ ...p, [version.id]: { ...p[version.id], [choice]: option } }))
  }

  const rules = useMemo(() => (version ? rulesOf(version) : { defaults: {}, themeOnly: [] }), [version])
  // the screens, by moment
  const groups = useMemo(() => version?.groups.map((g) => ({ title: g.title, items: g.screens.map((s) => ({ id: s.id, label: s.label })) })) ?? [], [version])

  // The sidebar's list: the screens, or the version's iterations when it lists them there (sidebarIterations: a pick
  // applies one), newest first (David, Dec 9: "top to bottom latest to oldest")
  const [navSide, setNavSide] = useState<"screens" | "iterations">("screens")
  const iterationPicks = version ? picks[version.id] ?? {} : {}
  const ownIterations = version?.sidebarIterations ? version.iterations ?? [] : []
  const iterationRows: SideIteration[] = !version ? [] : ownIterations.map((it) => ({
    id: `iteration:${it.id}`, label: it.label, note: it.note,
    onPick: () => setPicks((p) => ({ ...p, [version.id]: { ...p[version.id], ...it.picks } })),
  })).reverse()
  const onIteration = ownIterations.find((it) => Object.entries(it.picks).every(([k, val]) => (iterationPicks[k] ?? defaultIteration(version!, k)) === val))
  const sideSwitch: SideSwitch | undefined = iterationRows.length
    ? { side: navSide, onSide: setNavSide, iterations: iterationRows, current: onIteration ? `iteration:${onIteration.id}` : undefined }
    : undefined
  const open = comments.filter((c) => !c.resolved).length
  const tabs = PRESENT ? null : (
    <nav className="frame-tabs" aria-label="Versions">
      {!BY_ROUNDS && VERSIONS.map((v) => (
        <button key={v.id} type="button" className="frame-tab" aria-current={round?.id === v.id ? "page" : undefined} title={v.title ?? PROTOTYPE.title} onClick={() => pickTab(v)}>
          <Icon name={(tab === v.twin?.id ? v.twin.icon : v.icon) ?? "stack"} size={12} />
          {v.label}
        </button>
      ))}
      <button type="button" className="frame-tab" aria-current={tab === COMMENTS ? "page" : undefined} title="Every comment left on the prototype" onClick={() => pick(COMMENTS)}>
        <Icon name="messages" size={12} />
        Comments
        {open > 0 && <span className="frame-count cm-tab-count">{open}</span>}
      </button>
    </nav>
  )
  const right = (
    <>
      {!PRESENT && <PresentButton tab={tab} screen={screen} />}
      {version && !boardOn && <CommentToggle on={commenting} count={hereCount} onClick={() => setCommenting((m) => !m)} />}
      {version && !PRESENT && (!!round?.canvas || !!version.iterations?.length) && (
        <button type="button" className="frame-tab hx-canvas-toggle" aria-pressed={onCanvas || boardOn}
          title={round?.canvas ? "The canvas: this round laid out on one page, on or off" : "The canvas: this version's iterations, live around the prototype"} onClick={toggleCanvas}>
          <Icon name="screen-wide" size={12} />
          Canvas
        </button>
      )}
    </>
  )
  // a version's choices sit in the panel with the prototype (StageChoices.tsx): under the phone or the desktop window;
  // never in the sidebar card (David, Nov 19)
  return (
    <>
      <Frame
        title={version ? (version.title ?? PROTOTYPE.title) : "Comments"}
        credit={version ? (version.credit ?? PROTOTYPE.credit) : "Every comment left on the prototype"}
        mark={PROTOTYPE.mark}
        nav={BY_ROUNDS ? <RoundsNav rounds={ROUNDS} current={version ? round?.id : undefined} onPick={(id) => { const v = VERSIONS.find((x) => x.id === id); if (v) pickTab(v) }} />
          : !version ? <p className="frame-empty-note">Every comment, by screen. Show on page opens one where it was left.</p> : <SideNav groups={groups} current={screen} onPick={show} label={version.screensLabel} switcher={sideSwitch} />}
        navLabel={BY_ROUNDS ? "Rounds" : sideSwitch?.side === "iterations" ? "Iterations" : (version?.screensLabel ?? "Screens")}
        tabs={tabs}
        right={right}
        views={!!version}
        device={version?.device}
        toTwin={toTwin}
        fullScreen={!!version}
      >
        {version && boardOn ? (
          <CanvasBoundary>
            <Board version={version} screen={screen} picks={picks[version.id]} present={PRESENT} onPick={onPick} onClose={() => setCanvas(false)} title={version.title ?? PROTOTYPE.title}
              stage={<Stage version={version} screen={screen} visit={visit} picks={picks[version.id]} present={PRESENT} go={show} follow={setScreen} frameRef={frame} onPick={onPick} onBoard />} />
          </CanvasBoundary>
        ) : version ? (
          <Stage version={version} screen={screen} visit={visit} picks={picks[version.id]} present={PRESENT} go={show} follow={setScreen} frameRef={frame} onPick={onPick} />
        ) : (
          <div className="frame-scroll">
            <CommentsPage comments={comments} loaded={loaded} where={where} save={save} remove={remove} onGo={goTo} tabs={ALL.map((v) => ({ id: v.id, label: labelOf(v) }))} />
          </div>
        )}
      </Frame>
      {version && !boardOn && <CommentLayer tab={tab} frame={frame} rules={rules} stamp={`${screen}|${visit}|${JSON.stringify(picks[version.id])}`} comments={comments} save={save} remove={remove} mode={commenting} setMode={setCommenting} onCount={onCount} />}
      <Toast />
    </>
  )
}
