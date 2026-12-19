// What the plate hears: a song from the shelf (or a search), or the visitor's mic, one at a time. The
// keys and the display talk to this; it talks to the rig's session. Every change to the session runs
// in turn (a queue), and a newer press cancels an older one still loading, so a quick Mic after Play
// never ends with both.
//
//   sound.togglePlay()    the song: pause, resume where it was, or the first on the shelf
//   sound.toggleMic()     listen, or stop listening (a paused song waits where it was)
//   sound.next(±1)        the next or previous song in the queue, playing
//   sound.playSong(song, index, list)  a song from a list (the shelf, or a search's songs): that list
//                         becomes the queue, so next is the song under it (David, 2026-12-16)
//   sound.playSong(song)  a song from anywhere (a search), playing
//   sound.seek(t, final)  the song's playhead, seconds (dragging the progress line)
//   sound.get()           { state, song, index, message, note, time, duration, db }
//   sound.subscribe(fn)
//
// States: 'idle' (nothing yet), 'loading', 'playing', 'paused', 'away' (it stopped while the page was
// in the background; Play goes on), 'mic', 'message' (something's wrong: `message` says what).
import { session } from '../patterns/session.js'
import { fetchSong, freshen, shelf } from './songs.js'

export const WORDS = {
  idle: 'Pick a song, or use your mic',
  loading: 'Loading…',
  listening: 'Listening',
  mic: 'Your microphone',
  away: 'Paused while you were away',
  blocked: 'Your mic is blocked. Allow it for this site in your browser’s settings.',
  nomic: 'No mic found. Plug one in, or pick a song.',
  busy: 'Your mic is busy in another app. Close it there, or pick a song.',
  micAway: 'The mic stopped while you were away. Press Mic to listen again.',
  offline: 'Can’t reach Apple Music. Your mic still works.',
  noSound: 'Sound can’t start in this browser.',
  broken: 'That song won’t play. Try another.',
}

const SEEK_EVERY = 120 // ms between seeks while the progress line is dragged

class Sound {
  constructor() {
    this.shelf = shelf
    this.list = shelf // the queue: the list the song came from: next and back step through it, and a clip's end
    this.index = -1 // the song in the display's place in the queue (-1: none)
    this.song = null
    this.state = 'idle'
    this.message = ''
    this.time = 0
    this.duration = 0
    this.db = null
    this.gen = 0
    this.queue = Promise.resolve()
    this.subs = new Set()
    this.snap = null
    this.seekAt = 0
    this.played = null // { song, index }: the last song that played (Play goes on with it)
    session.audio.lateToPlate = true // the figure lands with the sound you hear (Bluetooth too)
    if (typeof window === 'undefined') return
    // the audio device opens on the first touch anywhere (it holds the page a moment), so a key's
    // click only has to start the sound: the Writer's fix for iOS
    const first = () => session.prepare()?.then(() => this.watch(), () => {})
    window.addEventListener('pointerdown', first, { once: true, capture: true })
    window.addEventListener('keydown', first, { once: true, capture: true })
    document.addEventListener('visibilitychange', () => this.onVisible())
    setTimeout(() => freshen().catch(() => {}), 1500) // fresh preview links, out of the way
    this.timer = setInterval(() => this.tick(), 100)
  }

  // --- for React --------------------------------------------------------------------------------
  subscribe = (fn) => {
    this.subs.add(fn)
    return () => this.subs.delete(fn)
  }
  get = () => {
    this.snap ??= { state: this.state, song: this.song, index: this.index, message: this.message, note: this.note(), time: this.time, duration: this.duration, db: this.db }
    return this.snap
  }
  emit() {
    this.snap = null
    for (const fn of this.subs) fn()
  }
  set(patch) {
    Object.assign(this, patch)
    this.emit()
  }
  note() {
    if (this.state === 'loading') return WORDS.loading
    if (this.state === 'away') return WORDS.away
    if (this.state === 'mic') return WORDS.mic
    return ''
  }

  /** run a change to the session after the ones before it */
  run(fn) {
    const next = this.queue.then(fn, fn)
    this.queue = next.catch(() => {})
    return next
  }

  // --- the song ---------------------------------------------------------------------------------
  togglePlay() {
    if (this.state === 'playing') return this.pause()
    if (this.state === 'loading') return
    if (this.played && session.clip?.buffer) return this.resume() // the last song that played, where it was
    return this.next(0)
  }

  /** the song dir steps along the queue from the one shown (0: the one shown, or the first) */
  next(dir) {
    const q = this.list.length ? this.list : this.shelf
    const n = q.length
    const at = this.index < 0 ? (dir > 0 ? 0 : dir < 0 ? n - 1 : 0) : (this.index + dir + n) % n
    return this.playSong(q[at], at, q)
  }

  async playSong(song, index, list) {
    if (list) this.list = list
    index ??= this.list.indexOf(song)
    const gen = ++this.gen
    audioSession('playback')
    const ready = session.start() // the context starts inside the press, before any wait
    this.set({ song, index, state: 'loading', message: '', time: 0, duration: song.ms ? Math.min(30, song.ms / 1000) : 30 })
    let file
    try {
      file = await fetchSong(song).catch(async (e) => {
        if (!e.status) throw e // the network
        await freshen() // a moved link: look it up again, once
        return fetchSong(song)
      })
    } catch (e) {
      if (gen === this.gen) this.set({ state: 'message', message: e.status ? WORDS.broken : WORDS.offline })
      return
    }
    try {
      await ready
    } catch {
      if (gen === this.gen) this.set({ state: 'message', message: WORDS.noSound })
      return
    }
    await this.run(async () => {
      if (gen !== this.gen) return
      if (session.playing) session.pause()
      await session.play('file', file, { once: true, analyse: false })
      if (gen !== this.gen) {
        if (session.source.kind === 'file') session.pause()
        return
      }
      if (session.playing) {
        this.played = { song, index }
        this.set({ state: 'playing', duration: session.clip.buffer.duration, time: 0 })
      } else this.set({ state: 'message', message: WORDS.broken })
    })
  }

  pause() {
    const gen = ++this.gen
    return this.run(() => {
      if (gen !== this.gen) return
      if (session.playing) session.pause()
      this.set({ state: 'paused', time: session.clip?.pos ?? this.time })
    })
  }

  resume() {
    const gen = ++this.gen
    audioSession('playback')
    session.start()
    const { song, index } = this.played
    this.set({ song, index, message: '' })
    return this.run(async () => {
      if (gen !== this.gen) return
      if (session.source.kind === 'mic') session.pause()
      const c = session.clip
      if (c?.buffer && (c.pos ?? 0) >= c.buffer.duration - 0.1) c.pos = 0 // ended: from the top
      await session.play('clip')
      if (gen !== this.gen) return
      this.set({ state: session.playing ? 'playing' : 'message', message: session.playing ? '' : WORDS.broken })
    })
  }

  /** the playhead, seconds; while dragging (final false) the sound follows at most every 120 ms */
  seek(t, final = true) {
    const c = session.clip
    if (!c?.buffer || !this.song) return
    t = Math.max(0, Math.min(c.buffer.duration - 0.05, t))
    c.pos = t
    this.time = t
    const now = performance.now()
    if (this.state === 'playing' && (final || now - this.seekAt > SEEK_EVERY)) {
      this.seekAt = now
      session.playClip(t)
    }
    this.emit()
  }

  // --- the mic ----------------------------------------------------------------------------------
  toggleMic() {
    if (this.state === 'mic') {
      const gen = ++this.gen
      return this.run(() => {
        if (gen !== this.gen) return
        if (session.source.kind === 'mic') session.pause()
        this.set({ state: this.played && session.clip?.buffer ? 'paused' : 'idle', song: this.played?.song ?? null, index: this.played?.index ?? -1, db: null })
      })
    }
    const gen = ++this.gen
    audioSession('play-and-record')
    session.start()
    return this.run(async () => {
      if (gen !== this.gen) return
      if (session.playing) session.pause() // a song waits where it was
      await session.play('mic')
      if (gen !== this.gen) {
        if (session.source.kind === 'mic') session.pause()
        return
      }
      if (session.source.kind === 'mic' && session.playing) {
        this.watchMic()
        this.set({ state: 'mic', message: '' })
      } else {
        const n = session.errorName
        this.set({ state: 'message', message: n === 'NotFoundError' || n === 'OverconstrainedError' ? WORDS.nomic : n === 'NotReadableError' || n === 'AbortError' ? WORDS.busy : WORDS.blocked })
      }
    })
  }

  watchMic() {
    const track = session.audio.stream?.getAudioTracks?.()[0]
    if (track) track.onended = () => this.lost()
  }

  // the sound stopped behind our back (the page went to the background, a call came in)
  lost() {
    if (this.state === 'playing') {
      session.pause()
      this.set({ state: 'away' })
    } else if (this.state === 'mic') {
      session.pause()
      this.set({ state: 'message', message: WORDS.micAway, db: null })
    }
  }

  watch() {
    const ctx = session.audio.ctx
    if (!ctx || this.watched === ctx) return
    this.watched = ctx
    ctx.addEventListener('statechange', () => {
      if (ctx.state !== 'running') this.lost()
    })
  }

  onVisible() {
    if (document.visibilityState !== 'visible') return
    if (this.state === 'mic' && session.audio.stream?.getAudioTracks()[0]?.readyState === 'ended') this.lost()
  }

  // --- ten times a second: the time, a preview's end, the mic's level ---------------------------
  tick() {
    this.watch()
    if (this.state === 'playing') {
      if (session.ended()) return void this.next(1) // the next song starts, so the plate keeps drawing
      const t = session.position() ?? 0
      session.audio.refreshLag()
      if (Math.abs(t - this.time) > 0.05) this.set({ time: t })
    } else if (this.state === 'mic') {
      // a meter's reading, not the last snapshot's: it rises at once and falls 15 dB a second, floored
      // at −60, and the number changes five times a second so it can be read
      const rms = session.stats?.input ?? 0
      const now = rms > 0 ? 20 * Math.log10(rms) : -Infinity
      this.peak = Math.max(now, (this.peak ?? -60) - 1.5)
      this.peak = Math.max(-60, Math.min(0, this.peak))
      if ((this.ticks = (this.ticks ?? 0) + 1) % 2 === 0 || this.db === null) {
        const db = Math.round(this.peak)
        if (db !== this.db) this.set({ db })
      }
    }
    if (this.state !== 'mic') this.peak = null
  }
}

/** iOS: songs play through the silent switch ('playback'); the mic needs 'play-and-record' */
function audioSession(type) {
  try {
    if (navigator.audioSession) navigator.audioSession.type = type
  } catch {}
}

export const sound = new Sound()
if (typeof window !== 'undefined') window.__sound = sound // (for the headless checks)
