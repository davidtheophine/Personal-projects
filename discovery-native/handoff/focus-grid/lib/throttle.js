// Calls fn at most once per `ms` and always ends on the latest value: the first call goes
// through at once, and calls inside the window collapse into one trailing call.
export function trailingThrottle(fn, ms) {
  let last = -Infinity
  let timer = null
  let latest
  return (value) => {
    latest = value
    if (timer) return
    const wait = last + ms - Date.now()
    if (wait <= 0) {
      last = Date.now()
      fn(value)
      return
    }
    timer = setTimeout(() => {
      timer = null
      last = Date.now()
      fn(latest)
    }, wait)
  }
}
