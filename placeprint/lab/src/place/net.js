// Fetching, with the manners the free services ask for: a timeout, one retry after a pause when
// Open-Meteo says "too many" (it allows 600 calls a minute and 10,000 a day per visitor, and each
// point of a grid is a call), and errors in words.

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export class NetError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

async function get(url, { timeout = 20000, tries = 2 } = {}) {
  for (let attempt = 1; ; attempt++) {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), timeout)
    let r
    try {
      r = await fetch(url, { signal: ctrl.signal })
    } catch (e) {
      clearTimeout(t)
      if (attempt < tries) {
        await sleep(800)
        continue
      }
      throw new NetError(`couldn’t reach ${new URL(url).host}`, 0)
    }
    clearTimeout(t)
    if (r.status === 429 && attempt < tries) {
      await sleep(15000)
      continue
    }
    if (!r.ok) {
      let why = ''
      try {
        const body = await r.json()
        why = body.reason || ''
      } catch {
        /* not json */
      }
      throw new NetError(r.status === 429 ? 'the weather service says slow down: try again in a minute' : `${new URL(url).host} said ${r.status}${why ? `: ${why}` : ''}`, r.status)
    }
    return r
  }
}

export async function getJSON(url, opts) {
  const r = await get(url, opts)
  return r.json()
}

export async function getBytes(url, opts) {
  const r = await get(url, opts)
  return { bytes: new Uint8Array(await r.arrayBuffer()), headers: r.headers }
}

/** many at once, a few at a time */
export async function pool(items, n, fn) {
  const out = new Array(items.length)
  let next = 0
  const run = async () => {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i], i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, run))
  return out
}
