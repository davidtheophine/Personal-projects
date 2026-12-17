// A small cache in the browser's IndexedDB (terrain grids, fetched weather), so a place opens
// instantly the second time and the free services aren't asked twice. Does nothing in Node.

const DB = 'placeprint'
const STORES = ['terrain', 'moments']
let opening = null

function open() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  if (!opening) {
    opening = new Promise((resolve) => {
      const req = indexedDB.open(DB, 1)
      req.onupgradeneeded = () => {
        for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s)
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    })
  }
  return opening
}

export async function idbGet(store, key) {
  const db = await open()
  if (!db) return null
  return new Promise((resolve) => {
    try {
      const req = db.transaction(store, 'readonly').objectStore(store).get(key)
      req.onsuccess = () => resolve(req.result || null)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function idbSet(store, key, value) {
  const db = await open()
  if (!db) return
  try {
    db.transaction(store, 'readwrite').objectStore(store).put(value, key)
  } catch {
    /* full or unavailable: it's only a cache */
  }
}
