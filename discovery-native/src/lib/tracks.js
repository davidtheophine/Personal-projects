import { CATALOGUE } from '../data/catalogue.generated.js'
import { COLS, wrap } from './board.js'

// Track helpers for the player. Every Noise has one song per genre, so "another song in the
// same genre" means the most similar genre: the board is laid out by genre map position, so
// skip and back step to the neighbouring album along the same board row (wrapping around).
export function stepAlong(album, dir) {
  const row = Math.floor(album / COLS)
  return row * COLS + wrap((album % COLS) + dir, COLS)
}

// The song's real length when the catalogue has it; otherwise a stable, plausible one.
export function durationFor(album) {
  return CATALOGUE[album]?.duration || 150 + ((album * 7919 + 13) % 150)
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
