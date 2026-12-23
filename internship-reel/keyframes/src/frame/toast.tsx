import { useEffect, useState } from "react"

/**
 * The frame's toasts: anything can raise one (`toast("Copied")`), and <Toast />, mounted once in App.tsx, draws it, a
 * pill at the foot of the window, gone in 5 seconds (8 with a button, so there's time to press it). With `undo`, it
 * has a button that runs it, named `action` (Undo, unless it's something else, as Try again)
 */
export type ToastMsg = { id: string; text: string; undo?: () => void; action: string }

const listeners = new Set<(t: ToastMsg) => void>()
/** Every toast raised this session, for the checks (window.__prototype.toasts) */
export const toastHistory: string[] = []

export function toast(text: string, undo?: () => void, action = "Undo") {
  const t = { id: Math.random().toString(36).slice(2, 9), text, undo, action }
  toastHistory.push(text)
  listeners.forEach((l) => l(t))
}

export function Toast() {
  const [t, setT] = useState<ToastMsg | null>(null)
  useEffect(() => {
    listeners.add(setT)
    return () => {
      listeners.delete(setT)
    }
  }, [])
  useEffect(() => {
    if (!t) return
    const id = window.setTimeout(() => setT(null), t.undo ? 8000 : 5000)
    return () => window.clearTimeout(id)
  }, [t])
  if (!t) return null
  return (
    <div className="frame-toast" role="status" key={t.id}>
      <span>{t.text}</span>
      {t.undo && (
        <button type="button" onClick={() => { t.undo!(); setT(null) }}>
          {t.action}
        </button>
      )}
    </div>
  )
}
