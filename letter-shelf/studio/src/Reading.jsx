// The Reading view's notes: the letter as it's read, the open sheet the open and close leaves it
// on, and the long letters to try it with.

import { MAIL } from '@app/src/data/mail.js'
import { wordCount } from '@app/src/look/typeset.js'

const LONG = MAIL.filter((m) => m.long || wordCount(m) > 180)

export default function ReadingControls({ mailId, onLetter, style }) {
  return (
    <div className="motion-controls reading-controls" style={style}>
      <h2>Reading</h2>
      <p>The letter as it lies once it's open: a sheet of paper across the screen, its handle pressed into its top, running on past the foot of the screen. Drag it or scroll over it: the page slides up as a whole, and stops when its last lines are in view, the paper still reaching the foot.</p>
      <h3>Long letters</h3>
      <div className="read-letters">
        {LONG.map((m) => (
          <button key={m.id} aria-pressed={mailId === m.id} onClick={() => onLetter(m.id)}>
            <span>{m.from.split(' ')[0]}</span>
            <span className="faint">{wordCount(m)} words</span>
          </button>
        ))}
      </div>
    </div>
  )
}
