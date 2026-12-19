// The visitor's photographs, kept in this browser (IndexedDB): no accounts, no server. One store for
// the list (the entries) and one for the files (each an ArrayBuffer and its type, so Safari keeps them
// as well as Chrome). A photograph goes in whole, in one transaction, once all its files are ready.
//
//   await store.list()              the entries, newest first (deleted ones left out)
//   await store.add(entry, files)   entry { id, takenAt, … }, files { name: Blob }; all or nothing
//   await store.file(id, name)      → Blob (or null)
//   await store.hide(id)            deleted, but kept for the Undo (store.unhide(id) brings it back)
//   await store.purge(id)           gone for good: the entry and its files
//   await store.purgeHidden(ms)     everything hidden longer ago than ms (a page closed mid-Undo)
//   store.persist()                 ask the browser to keep them under storage pressure (once)
//
// Errors come out in words (`err.message`): the browser out of room, or storage switched off.
const DB = 'cymatics-site'
const VERSION = 1
const LIST = 'photos'
const FILES = 'files'

export const ROOM_FULL = 'This browser is out of room for photographs. Delete a few in the Gallery to make space.'
export const NO_STORAGE = 'This browser isn’t keeping files for this site (a private window, or storage turned off), so photographs can’t be kept.'

let dbp = null
function open() {
  dbp ??= new Promise((ok, fail) => {
    if (typeof indexedDB === 'undefined') return fail(new Error(NO_STORAGE))
    const req = indexedDB.open(DB, VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(LIST)) db.createObjectStore(LIST, { keyPath: 'id' })
      if (!db.objectStoreNames.contains(FILES)) db.createObjectStore(FILES)
    }
    req.onsuccess = () => {
      const db = req.result
      db.onversionchange = () => {
        db.close()
        dbp = null
      }
      ok(db)
    }
    req.onerror = () => fail(words(req.error))
    req.onblocked = () => fail(new Error('Another tab of this site is updating its photographs. Close it and try again.'))
  })
  dbp.catch(() => (dbp = null))
  return dbp
}

function words(e) {
  const name = e?.name || ''
  if (name === 'QuotaExceededError' || /quota/i.test(e?.message || '')) return new Error(ROOM_FULL)
  if (name === 'InvalidStateError' || name === 'SecurityError' || name === 'UnknownError') return new Error(NO_STORAGE)
  return new Error(e?.message || 'The photograph couldn’t be kept.')
}

const done = (tx) =>
  new Promise((ok, fail) => {
    tx.oncomplete = () => ok()
    tx.onabort = tx.onerror = () => fail(words(tx.error))
  })
const result = (req) =>
  new Promise((ok, fail) => {
    req.onsuccess = () => ok(req.result)
    req.onerror = () => fail(words(req.error))
  })
const fileKey = (id, name) => `${id}/${name}`

export const store = {
  async list() {
    const db = await open()
    const all = await result(db.transaction(LIST).objectStore(LIST).getAll())
    return all.filter((e) => !e.hiddenAt).sort((a, b) => (a.takenAt < b.takenAt ? 1 : -1))
  },

  async add(entry, files) {
    // read every file first: a transaction closes if it waits on anything but its own requests
    const bufs = await Promise.all(Object.entries(files).map(async ([name, blob]) => [name, { type: blob.type, buf: await blob.arrayBuffer() }]))
    const db = await open()
    const tx = db.transaction([LIST, FILES], 'readwrite')
    const fs = tx.objectStore(FILES)
    for (const [name, f] of bufs) fs.put(f, fileKey(entry.id, name))
    tx.objectStore(LIST).put({ ...entry, files: bufs.map(([n]) => n), bytes: bufs.reduce((a, [, f]) => a + f.buf.byteLength, 0) })
    await done(tx)
    return entry
  },

  async file(id, name) {
    const db = await open()
    const f = await result(db.transaction(FILES).objectStore(FILES).get(fileKey(id, name)))
    return f ? new Blob([f.buf], { type: f.type }) : null
  },

  async hide(id, hidden = true) {
    const db = await open()
    const tx = db.transaction(LIST, 'readwrite')
    const s = tx.objectStore(LIST)
    const e = await result(s.get(id))
    if (e) {
      if (hidden) e.hiddenAt = Date.now()
      else delete e.hiddenAt
      s.put(e)
    }
    await done(tx)
  },
  unhide(id) {
    return this.hide(id, false)
  },

  async purge(id) {
    const db = await open()
    const tx = db.transaction([LIST, FILES], 'readwrite')
    const e = await result(tx.objectStore(LIST).get(id))
    tx.objectStore(LIST).delete(id)
    tx.objectStore(FILES).delete(IDBKeyRange.bound(`${id}/`, `${id}/￿`))
    await done(tx)
    return e
  },

  async purgeHidden(olderThan = 10000) {
    const db = await open()
    const all = await result(db.transaction(LIST).objectStore(LIST).getAll())
    const now = Date.now()
    for (const e of all) if (e.hiddenAt && now - e.hiddenAt > olderThan) await this.purge(e.id)
  },

  persisted: false,
  async persist() {
    if (this.persisted) return
    this.persisted = true
    try {
      await navigator.storage?.persist?.()
    } catch {}
  },
}
