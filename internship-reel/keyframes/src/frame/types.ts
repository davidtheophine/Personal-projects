import type { ComponentType } from "react"

/**
 * What a prototype tells the frame (src/prototype.tsx): its versions, each version's screens grouped by moment, and
 * the choices that change them. The frame draws the rest: the sidebar, the tabs, the phone or the browser window,
 * Back and Next, the pills at the panel's foot, comments, Present and the canvas.
 */
export type Prototype = {
  /** The page's title, and the sidebar card's unless a version names its own */
  title: string
  /** A line under the title: what it's for, or whose work it grew from */
  credit?: string
  /** The icon in the sidebar card's top corner (a name in src/frame/icons.ts) */
  mark?: string
  /** Who comments when nobody has typed a name: set it and the comment box never asks for one */
  commenter?: string
  /** Oldest first: each is a tab, and a bare address opens the last one */
  versions: Version[]
  /**
   * What the sidebar lists: each version's screens (the default), or the versions themselves, newest first, as its only
   * list ("rounds"), with no version tabs in the bar. For films and motion, whose screens are moments the player's
   * timeline already lists (David, Dec 22: "just have the iterations, like the different rounds, on the sidebar")
   */
  sidebar?: "screens" | "rounds"
}

export type Version = {
  /** In the address (?tab=v1), and what its comments are filed under: keep it once there are comments */
  id: string
  /** The tab's name */
  label: string
  /** The sidebar card's title and credit on this tab, if not the prototype's */
  title?: string
  credit?: string
  /** The tab's icon (a name in src/frame/icons.ts) */
  icon?: string
  /**
   * What the screens are shown on: an iPhone (the default), or a desktop browser window. A desktop version's screens
   * are places in one app, a page of its own (`app`) that the window loads in an iframe, so its styles, popovers and
   * breakpoints stay its own; it reads its picks and moves through src/frame/bridge.ts
   */
  device?: "phone" | "desktop"
  /** A desktop version's app: the page the window loads ("app.html" if left out) */
  app?: string
  /** A desktop version's address bar: what goes before the route ("example.com/app") */
  address?: string
  /** The screens, grouped by moment (the sidebar's groups); Back, Next, ← and → go through them in this order */
  groups: Group[]
  choices?: Choice[]
  /**
   * The same version on the other device: a desktop version's phone app, or a phone version's web one. It isn't a tab
   * of its own: the version's tab stands for both, and the view switcher offers the window and the phone side by side,
   * before Screen only. Its id is its own, in the address (?tab=) and on its comments. A screen with the same id on
   * both opens in place when you switch
   */
  twin?: Version
  /**
   * The round's canvas: a page of its own (a desktop version) that lays the round out to compare, every look or every
   * flow at once. It isn't a tab of its own: the round's tab stands for both, and Canvas in the bar turns it on and off,
   * in place of the iterations' canvas. Its id is its own, in the address (?tab=) and on its comments (GUIDE.md,
   * "A round's canvas")
   */
  canvas?: Version
  /**
   * The version's iterations, each a set of picks layered over its own: the canvas shows each as a live phone or
   * window beside the prototype, and Open puts one on the stage. Claude Code adds them when asked for iterations,
   * behind an ordinary, visible "Iteration" choice, so comments left on one are filed under its pick
   */
  iterations?: Iteration[]
  /** The sidebar's name for the screens list, if not "Screens" ("Account types") */
  screensLabel?: string
  /**
   * Lists the version's iterations in the sidebar as well as on the canvas: a trackless switch above the list moves it
   * between the screens and the iterations, newest first, picking an iteration applies its picks, and the version opens
   * on its latest (the last listed: add new ones at the end)
   */
  sidebarIterations?: boolean
}

export type Iteration = {
  id: string
  label: string
  /** a line on what it tries */
  note?: string
  /** the choices it sets (choice id → option id), over the version's */
  picks: Picks
  /**
   * A variant of one component (GUIDE.md, "Variants on the canvas"): a CSS selector for that component in the screen.
   * Its card on the canvas shows just the component, at its own size, beside the others; Open on the stage still shows
   * the whole screen with its picks
   */
  focus?: string
}

/** A moment's screens */
export type Group = { title: string; screens: Screen[] }

export type Screen = {
  /** The address's hash (#home) and the comments' name for it: keep it once there are comments */
  id: string
  /** Its name in the sidebar */
  label: string
  /** A phone screen: what it draws */
  component?: ComponentType<ScreenProps>
  /**
   * A desktop screen: where in the app it opens, as the app's hash route ("/settings?tab=billing"). As the app moves
   * on, the sidebar marks the screen whose route matches best
   */
  route?: string
}

/** What a screen gets: the picks beside the phone, and a way to another screen (the sidebar follows) */
export type ScreenProps = {
  picks: Picks
  go: (id: string) => void
  /** The screen on show, by id: one component can draw several (an app with its own navigation) */
  screen: string
  /**
   * The screen moved on by itself (an app with its own navigation): the sidebar and the address mark this one, without
   * starting it afresh. Only a screen drawn by the same component stays mounted through it
   */
  follow: (id: string) => void
}

/** Each choice's pick, by its id */
export type Picks = Record<string, string>

/**
 * One of the pills at the panel's foot: a labelled menu of options. A choice with the id `theme` and the options
 * `light` and `dark` sets the screens' theme (data-theme on .phone).
 */
export type Choice = {
  id: string
  /** The pill's label */
  label: string
  /** The name the comments know it by, if not its label (so a renamed pill keeps its comments) */
  name?: string
  options: { id: string; label: string }[]
  /** Picked at the start, and always in presentation unless `present` */
  default: string
  /** Offered in presentation too (a screen's Light / Dark) */
  present?: boolean
  /** Changes only the look: a comment left on one option shows on the others */
  themeOnly?: boolean
  /** Only on these screens (by id); every screen if left out */
  screens?: string[]
}
