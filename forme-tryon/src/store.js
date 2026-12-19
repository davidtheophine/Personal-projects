// A tiny IndexedDB key -> Blob store. Try-on results are cached here, so any
// outfit you've already seen comes back instantly, even after a reload.

const DB = 'forme-tryon'
const STORE = 'blobs'
let dbPromise

function db() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

function tx(mode, fn) {
  return db().then((d) => new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode)
    const req = fn(t.objectStore(STORE))
    t.oncomplete = () => resolve(req?.result)
    t.onerror = () => reject(t.error)
  }))
}

export const getBlob = (key) => tx('readonly', (s) => s.get(key)).catch(() => undefined)
export const setBlob = (key, blob) => tx('readwrite', (s) => s.put(blob, key)).catch(() => undefined)
