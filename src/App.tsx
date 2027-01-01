import { useEffect, useRef, useState } from 'react'
import { summary } from './format'
import { parseProgramme, type Programme } from './programme'
import { choose, currentWeek, mark, nextSession, undoLast, type Progress } from './schedule'
import { FileButton, Screen } from './Screen'
import { SessionDetail } from './SessionScreen'
import { load, saveProgramme, saveProgress } from './store'
import { UndoLine, WeekList } from './Today'

const SAVE_FAILED = "Your phone couldn't save that. Free up some space and try again."
const LOAD_FAILED = "Your saved data couldn't be opened. Close the app and open it again."
const NOT_A_PROGRAMME = "This isn't a workout programme file."
const MAX_BYTES = 5 * 1024 * 1024

/** Asks the phone not to clear the saved data when it runs short of space. */
function keepData() {
  void navigator.storage?.persist?.().catch(() => {})
}

type View = 'today' | 'session' | 'settings'

export function App() {
  const [data, setData] = useState<{ programme: Programme | null; progress: Progress } | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [view, setView] = useState<View>('today')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const busy = useRef(false)

  useEffect(() => {
    load().then(
      (saved) => {
        setData(saved)
        if (saved.programme) keepData()
      },
      () => setLoadFailed(true),
    )
  }, [])

  function show(next: View) {
    setError('')
    setNotice('')
    setView(next)
  }

  /** One save at a time, so a double tap can't act twice. The screen changes only once it's saved. */
  async function save(write: () => Promise<void>, saved: () => void) {
    if (busy.current) return
    busy.current = true
    setError('')
    setNotice('')
    try {
      await write()
      saved()
    } catch {
      setError(SAVE_FAILED)
    } finally {
      busy.current = false
    }
  }

  if (loadFailed) {
    return (
      <Screen key="failed" title="Workout tracker" error={LOAD_FAILED}>
        {null}
      </Screen>
    )
  }
  if (!data) return null
  const { programme, progress } = data

  async function pick(file: File) {
    setError('')
    setNotice('')
    if (file.size > MAX_BYTES) return setError(NOT_A_PROGRAMME)
    let text: string
    try {
      text = await file.text()
    } catch {
      return setError(NOT_A_PROGRAMME)
    }
    const result = parseProgramme(text)
    if (!result.ok) return setError(result.message)
    await save(
      () => saveProgramme(result.programme),
      () => {
        setData((old) => old && { ...old, programme: result.programme })
        if (programme) setNotice('Programme loaded.')
        keepData()
      },
    )
  }

  if (!programme) {
    return (
      <Screen key="setup" title="Workout tracker" error={error}>
        <p>Load your programme to get started. It stays on this phone.</p>
        <FileButton label="Load programme file" onPick={pick} />
      </Screen>
    )
  }

  function update(next: Progress) {
    return save(
      () => saveProgress(next),
      () => {
        setData((old) => old && { ...old, progress: next })
        setView('today')
      },
    )
  }

  const week = currentWeek(programme, progress)
  const session = nextSession(programme, progress)

  if (view === 'session' && session) {
    return (
      <Screen
        key="session"
        title={session.name}
        above={
          <button className="back" onClick={() => show('today')}>
            Back
          </button>
        }
        error={error}
        footer={
          <div className="dock">
            <button className="go" onClick={() => void update(mark(progress, session.id, 'done'))}>
              Mark as done
            </button>
            <button className="alt" onClick={() => void update(mark(progress, session.id, 'skipped'))}>
              Skip session
            </button>
          </div>
        }
      >
        <SessionDetail session={session} />
      </Screen>
    )
  }

  const nav = (
    <nav>
      <button aria-current={view === 'settings' ? undefined : 'page'} onClick={() => show('today')}>
        Today
      </button>
      <button aria-current={view === 'settings' ? 'page' : undefined} onClick={() => show('settings')}>
        Settings
      </button>
    </nav>
  )

  if (view === 'settings') {
    return (
      <Screen key="settings" title="Settings" below={<p>{programme.name}</p>} error={error} footer={nav}>
        {notice && (
          <p className="tip" role="status">
            {notice}
          </p>
        )}
        <FileButton label="Replace programme file" describedBy="replace-note" onPick={pick} />
        <p id="replace-note" className="muted">
          Sessions you've finished stay marked as done.
        </p>
        <p>Your data stays on this phone.</p>
      </Screen>
    )
  }

  const undo = <UndoLine programme={programme} progress={progress} onUndo={() => void update(undoLast(progress))} />

  if (!week || !session) {
    const weeks = programme.weeks.length
    return (
      <Screen
        key="finished"
        title="Programme finished"
        below={<p>{weeks === 1 ? 'The week is done.' : `All ${weeks} weeks are done.`}</p>}
        error={error}
        footer={nav}
      >
        {undo}
      </Screen>
    )
  }

  return (
    <Screen
      key="today"
      title={session.name}
      above={
        <small>
          Week {week.number} of {programme.weeks.length}, {week.block}
        </small>
      }
      below={<p>{summary(session)}</p>}
      error={error}
      footer={nav}
    >
      <button className="go" onClick={() => show('session')}>
        View session
      </button>
      {week.note && <p className="tip">{week.note}</p>}
      <div>
        <h2>This week</h2>
        <p className="muted">Tap a session to do it next.</p>
        {undo}
        <WeekList
          week={week}
          progress={progress}
          nextId={session.id}
          onChoose={(id) => void update(choose(progress, id))}
        />
      </div>
    </Screen>
  )
}
