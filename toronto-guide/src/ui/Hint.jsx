import { useEffect, useState } from 'react'

// A quiet caption that fades on first interaction.
export default function Hint() {
  const [gone, setGone] = useState(false)
  useEffect(() => {
    const dismiss = () => setGone(true)
    window.addEventListener('pointerdown', dismiss, { once: true })
    return () => window.removeEventListener('pointerdown', dismiss)
  }, [])
  return (
    <div
      style={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 24,
        textAlign: 'center',
        pointerEvents: 'none',
        color: '#6f6a5c',
        font: '12px "Helvetica Neue", system-ui, sans-serif',
        letterSpacing: '0.16em',
        textTransform: 'uppercase',
        opacity: gone ? 0 : 0.8,
        transition: 'opacity 600ms ease',
      }}
    >
      Grab an edge · pull down to open, then out
    </div>
  )
}
