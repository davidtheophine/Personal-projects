import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Linking, StyleSheet, Text, View, useColorScheme, useWindowDimensions } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider, initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { useReducedMotion, useSharedValue } from 'react-native-reanimated'
import MailShelf from './src/components/MailShelf.jsx'
import UndoPill from './src/components/UndoPill.jsx'
import TuningPanel, { SECTIONS } from './src/components/TuningPanel.jsx'
import { MAIL } from './src/data/mail.js'
import { DPR } from './src/render/art.js'
import { DIAL, SCENE, SWIPE, TUNING } from './src/config.js'

// Dev links (exp://…/--/?open=0.42&s=2): read once, in development only.
function parseQuery(url) {
  const out = {}
  const q = url && url.includes('?') ? url.slice(url.indexOf('?') + 1) : ''
  for (const part of q.split('&')) {
    if (!part) continue
    const [k, v = ''] = part.split('=')
    out[decodeURIComponent(k)] = decodeURIComponent(v)
  }
  return out
}

function Inbox() {
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const reduce = useReducedMotion()
  const tuning = useSharedValue({ ...TUNING })
  // (dev: ?visible=5 starts the shelf with that many either side; ?envelopes=3 every envelope the
  // third type in look/envelopeTypes.js, Parcel post)
  const openSV = useSharedValue(0)
  const shelf = useRef(null)
  const [dev, setDev] = useState(__DEV__ ? null : {})
  const [trash, setTrash] = useState([]) // [{ id, index, sign }], newest last
  const [pillShown, setPillShown] = useState(false)
  const [panelShown, setPanelShown] = useState(false)
  const [panelSection, setPanelSection] = useState(SECTIONS[0])
  const pillTimer = useRef(null)
  // light or dark: the phone's own appearance, unless the panel's toggle has chosen
  const system = useColorScheme()
  const [themeChoice, setThemeChoice] = useState(null)
  const theme = themeChoice || (system === 'light' ? 'light' : 'dark')

  useEffect(() => {
    if (!__DEV__) return
    Linking.getInitialURL()
      .then((url) => {
        const q = parseQuery(url)
        // set once: on the JS thread, a get() straight after a set() can still read the old value,
        // so a second set would put the first one's change back
        // (?seeThrough=0.5&frost=2.4: a see-through envelope's paper, as the Paper tab sets it)
        const next = { ...tuning.get() }
        for (const k of ['visible', 'envelopes', 'seeThrough', 'frost', 'dial']) if (q[k] !== undefined) next[k] = Number(q[k])
        tuning.set(next)
        // (and ?envelopesLater=1&after=25: switched once it's running, as the panel does)
        if (q.envelopesLater !== undefined) setTimeout(() => tuning.set({ ...tuning.get(), envelopes: Number(q.envelopesLater) }), Number(q.after || 9) * 1000)
        setDev(q)
        if (q.panel !== undefined) setPanelShown(true)
      })
      .catch(() => setDev({}))
  }, [])

  const onDeleted = useCallback((id, index, sign) => {
    setTrash((t) => [...t, { id, index, sign }])
    setPillShown(true)
    clearTimeout(pillTimer.current)
    pillTimer.current = setTimeout(() => setPillShown(false), SWIPE.undoMs)
  }, [])
  const onUndo = useCallback(() => {
    const last = trash[trash.length - 1]
    if (last) shelf.current?.undo(last)
    setPillShown(false)
  }, [trash])
  // The shelf says which letter came back; it leaves the trash however the undo was asked for.
  const onRestored = useCallback((id) => {
    setTrash((t) => t.filter((e) => e.id !== id))
  }, [])
  const onOpenChange = useCallback(
    (open) => {
      openSV.set(open ? 1 : 0)
    },
    [openSV],
  )

  // The shelf, balanced: the envelope in focus in the middle of the room between the top (under the
  // status bar) and the category dial at the foot, the shelves reaching to an even margin from each.
  const view = useMemo(() => {
    const margin = insets.top + SCENE.margin + SCENE.panelRow
    const footer = DIAL.footer
    return {
      w: width,
      h: height,
      cx: width / 2,
      cy: Math.round(((margin + height - footer) / 2) * DPR) / DPR,
      dpr: DPR,
      insetTop: insets.top,
      margin,
      footer,
    }
  }, [width, height, insets.top])
  const left = MAIL.length - trash.length
  const last = trash[trash.length - 1]
  const lastMail = last ? MAIL.find((m) => m.id === last.id) : null

  const light = theme === 'light' || (dev && dev.light !== undefined)
  return (
    <View style={[styles.root, { backgroundColor: light ? SCENE.groundLight : SCENE.ground }]}>
      {dev && <MailShelf ref={shelf} tuning={tuning} view={view} reduce={reduce} dev={dev} theme={light ? 'light' : 'dark'} dialHidden={pillShown} onDeleted={onDeleted} onRestored={onRestored} onOpenChange={onOpenChange} />}
      {left === 0 && (
        <View pointerEvents="none" style={styles.empty}>
          <Text style={[styles.emptyText, light && { color: 'rgba(0,0,0,0.4)' }]}>All caught up</Text>
        </View>
      )}
      <UndoPill shown={pillShown && !!lastMail} label={lastMail ? `Deleted the email from ${lastMail.org ? lastMail.from : lastMail.from.split(' ')[0]}` : ''} onUndo={onUndo} bottom={insets.bottom + 18} />
      <TuningPanel
        tuning={tuning}
        open={openSV}
        shown={panelShown}
        onToggle={() => setPanelShown((v) => !v)}
        section={panelSection}
        onSection={setPanelSection}
        theme={light ? 'light' : 'dark'}
        onTheme={() => setThemeChoice(light ? 'dark' : 'light')}
        devPeek={!!dev && dev.peek !== undefined}
      />
      <StatusBar style={light ? 'dark' : 'light'} />
    </View>
  )
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <Inbox />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SCENE.ground },
  empty: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: 'rgba(255,255,255,0.4)', fontSize: 16 },
})
