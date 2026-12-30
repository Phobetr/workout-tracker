import { useEffect, useState } from 'react'
import { formatClock, secondsLeft } from './clock'

// Setup test page: proves the phone can do what the real app needs. Slice 1 replaces it.
const TAPS = 'setup-test-taps'
const REST_SECONDS = 60

export function App() {
  const [offlineReady, setOfflineReady] = useState(false)
  const [taps, setTaps] = useState(() => Number(localStorage.getItem(TAPS) ?? 0))
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [now, setNow] = useState(Date.now)
  const [awake, setAwake] = useState('Not tested')
  const [kept, setKept] = useState('Not tested')
  const installed = window.matchMedia('(display-mode: standalone)').matches

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.ready.then(() => setOfflineReady(true))
    }
  }, [])

  useEffect(() => {
    if (endsAt === null) return
    const tick = () => setNow(Date.now())
    const timer = setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [endsAt])

  function addTap() {
    localStorage.setItem(TAPS, String(taps + 1))
    setTaps(taps + 1)
  }

  function startTimer() {
    const start = Date.now()
    setNow(start)
    setEndsAt(start + REST_SECONDS * 1000)
    if ('wakeLock' in navigator) {
      navigator.wakeLock.request('screen').then(
        () => setAwake('Yes'),
        () => setAwake('Refused'),
      )
    } else setAwake('Not supported')
    if (navigator.storage?.persist) {
      navigator.storage.persist().then(
        (granted) => setKept(granted ? 'Yes' : 'Not promised'),
        () => setKept('Refused'),
      )
    } else setKept('Not supported')
  }

  const left = endsAt === null ? REST_SECONDS : secondsLeft(endsAt, now)

  return (
    <main>
      <h1>Setup test</h1>
      <p>This page checks your phone is ready. The real app replaces it.</p>
      <dl>
        <Row name="Opened from the Home Screen" value={installed ? 'Yes' : 'No'} />
        <Row name="Ready to use offline" value={offlineReady ? 'Yes' : 'Not yet'} />
        <Row name="Screen stays awake" value={awake} />
        <Row name="Phone will keep saved data" value={kept} />
        <Row name="Saved taps" value={String(taps)} />
      </dl>
      <p className="clock" role="timer">
        {left === 0 ? 'Rest over' : formatClock(left)}
      </p>
      <button onClick={startTimer}>Start 1 minute timer</button>
      <button className="quiet" onClick={addTap}>
        Save a tap
      </button>
    </main>
  )
}

function Row({ name, value }: { name: string; value: string }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{value}</dd>
    </div>
  )
}
