import { BEATS } from "./film/Post1"
import { PRS_DEFAULT, REEL } from "./film/reel/Reel"
import { REEL3 } from "./film/reel/Reel3"
import { POSTS, SHOTS } from "./private/content"
import type { Choice, Prototype } from "./frame/types"

/**
 * The keyframes of "May to December", four posts about my internship, as a storyboard to comment on before any of
 * it becomes video. One desktop version: each screen is a shot (app.html draws it, src/reel/), the pills pick the
 * direction, the moment in the shot, the aspect and the audience. The round's canvas lays every shot out in all three
 * directions, with every cut as a pair of stills.
 *
 * Once he has commented, keep the ids: the round's, the canvas's, the shots' and the pills' words.
 */
const moment: Choice = {
  id: "moment",
  label: "Moment",
  options: [
    { id: "in", label: "In" },
    { id: "hold", label: "Hold" },
    { id: "out", label: "Out" },
  ],
  default: "hold",
  present: true,
}
const audience: Choice = {
  id: "audience",
  label: "Audience",
  options: [
    { id: "public", label: "Public" },
    { id: "internal", label: "Internal" },
  ],
  default: "public",
  present: true,
}

/** Round 3 opens on Internal: he reviews the real screens; the Public cut softens the unreleased ones */
const audienceR3: Choice = { ...audience, default: "internal" }

/** The 35 pull requests beat, in versions (Reel.tsx PRS_VERSIONS): his "what could be something else … there?" */
const prsVersion: Choice = {
  id: "prs",
  label: "35 PRs",
  options: [
    { id: "timeline", label: "Timeline" },
    { id: "orb", label: "Orb" },
  ],
  default: PRS_DEFAULT,
  present: true,
}

export const PROTOTYPE: Prototype = {
  title: "May to December",
  credit: "Keyframes for four posts about my internship, on Leo Fernandez’s frame",
  mark: "play",
  // a film: the sidebar lists the rounds only; each round's moments are on its player's timeline
  sidebar: "rounds",
  versions: [
    {
      id: "r1",
      label: "Round 1",
      icon: "play",
      device: "desktop",
      address: "may-to-december",
      screensLabel: "Shots",
      groups: POSTS.map((p) => ({
        title: `${p.n} ${p.name}`,
        screens: SHOTS.filter((s) => s.post === p.n).map((s) => ({ id: s.id, label: s.label, route: `/shot/${s.id}` })),
      })),
      choices: [
        {
          id: "direction",
          label: "Direction",
          options: [
            { id: "calendar", label: "The calendar" },
            { id: "fields", label: "Colour fields" },
            { id: "changelog", label: "The changelog" },
          ],
          default: "calendar",
          present: true,
        },
        moment,
        {
          id: "aspect",
          label: "Aspect",
          options: [
            { id: "16x9", label: "16:9" },
            { id: "4x5", label: "4:5" },
          ],
          default: "16x9",
          present: true,
        },
        audience,
      ],
      canvas: {
        id: "r1-canvas",
        label: "Round 1 canvas",
        device: "desktop",
        address: "may-to-december",
        groups: [{ title: "Round 1", screens: [{ id: "storyboard", label: "Storyboard and cuts", route: "/canvas" }] }],
        choices: [moment, audience],
      },
    },
    {
      // round 2: each post as one continuous take, to play and scrub; its screens are the keyframes
      id: "r2",
      label: "Round 2",
      icon: "play",
      device: "desktop",
      address: "may-to-december/film",
      screensLabel: "Keyframes",
      groups: [
        { title: "1 Shipped", screens: BEATS.map((b) => ({ id: b.id, label: b.label, route: `/film/1?t=${b.t}` })) },
        { title: "Footage", screens: [{ id: "library", label: "Library", route: "/library" }] },
      ],
      choices: [audience],
    },
    {
      id: "r3",
      label: "Round 3",
      icon: "play",
      device: "desktop",
      address: "may-to-december/film",
      screensLabel: "Keyframes",
      groups: [
        { title: "The film", screens: REEL3.beats.map((b) => ({ id: b.id, label: b.label, route: `/film/reel3?t=${b.t}` })) },
        { title: "Footage", screens: [{ id: "r3-library", label: "Library", route: "/library" }] },
      ],
      choices: [audienceR3],
    },
    {
      id: "r4",
      label: "Round 4",
      icon: "play",
      device: "desktop",
      address: "may-to-december/film",
      screensLabel: "Keyframes",
      groups: [
        { title: "The film", screens: REEL.beats.map((b) => ({ id: b.id, label: b.label, route: `/film/reel?t=${b.t}` })) },
        { title: "Footage", screens: [{ id: "r4-library", label: "Library", route: "/library" }] },
      ],
      choices: [audienceR3, prsVersion],
    },
  ],
}
