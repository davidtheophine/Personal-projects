// Your voice on the plate: Start mic, then Stop mic (with Record beside it, to download, once
// RECORDING is on again). A small pill in a corner with the rig's panels hidden (H), and the Wall's
// first control.
import { useEffect, useSyncExternalStore } from 'react'
import { RECORDING, session } from './session.js'

const subscribe = (fn) => session.subscribe(fn)

function MicGlyph() {
  return (
    <svg width="11" height="13" viewBox="0 0 11 13" aria-hidden="true">
      <rect x="3.25" y="0.75" width="4.5" height="7.5" rx="2.25" fill="currentColor" />
      <path d="M1.2 6.2a4.3 4.3 0 0 0 8.6 0M5.5 10.5v1.9M3.4 12.4h4.2" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
}

export default function LiveMic({ className = '', record = RECORDING }) {
  useSyncExternalStore(subscribe, () => session.version)
  const s = session
  const live = s.source.kind === 'mic' && s.playing
  // the recording's seconds tick on
  useEffect(() => {
    if (!s.recording) return undefined
    const t = setInterval(() => s.emit(true), 500)
    return () => clearInterval(t)
  }, [s.recording])
  const secs = s.recording ? Math.floor((performance.now() - s.recordedAt) / 1000) : 0
  return (
    <div className={`live-mic ${className}`.trim()} role="group" aria-label="Microphone">
      {live ? (
        <>
          {record ? (
            <button type="button" className={s.recording ? 'live-mic-btn rec on' : 'live-mic-btn rec'} onClick={() => (s.recording ? s.stopRecording() : s.record())} title="Record the mic, to download">
              <i aria-hidden="true" />
              {s.recording ? `Stop · ${secs} s` : 'Record'}
            </button>
          ) : null}
          <button type="button" className={record ? 'live-mic-btn' : 'live-mic-btn live'} onClick={() => s.pause()} title={record ? 'Stop the microphone' : undefined}>
            {record ? null : <i aria-hidden="true" />}
            Stop mic
          </button>
        </>
      ) : (
        <button type="button" className="live-mic-btn" onClick={() => s.play('mic')} title={record ? 'Your voice (or the room) on the plate' : undefined}>
          <MicGlyph />
          Start mic
        </button>
      )}
    </div>
  )
}
