// The tracks still being written: each slot a file of its own (a.js … f.js, so they can be written side by
// side), its default export a track ({ key: 'draft-<slot>', name, buses, harp?, tune?, music(E) }, as
// score.js's ALL) or null. None is imported here, so a draft half-written never touches the rig, the export
// or another draft: scripts/film-draft.mjs, rendering draft-<slot>, serves this module as that slot alone.
export const DRAFTS = []
