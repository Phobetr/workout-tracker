import { useEffect, useRef, useState } from 'react'
import { summary } from './format'
import { afterLog, latest, nextExercise, setsOf, type SessionLog } from './log'
import { parseProgramme, type Session } from './programme'
import { choose, currentWeek, mark, nextSession, undoLast, type Progress } from './schedule'
import { FileButton, Screen } from './Screen'
import { load, saveChanges, saveProgramme, type Changes, type Saved } from './store'
import { UndoLine, WeekList } from './Today'
import { ExerciseList, Workout, type Entry } from './Workout'

const SAVE_FAILED = "Your phone couldn't save that. Free up some space and try again."
const LOAD_FAILED = "Your saved data couldn't be opened. Close the app and open it again."
const NOT_A_PROGRAMME = "This isn't a workout programme file."
const MAX_BYTES = 5 * 1024 * 1024

/** Asks the phone not to clear the saved data when it runs short of space. */
function keepData() {
  void navigator.storage?.persist?.().catch(() => {})
}

type View = 'today' | 'session' | 'settings' | 'workout' | 'exercises'
type Lift = Extract<Session, { kind: 'lift' }>

/** Ignores a second tap on the same workout button, so a double tap can't log or undo two sets. */
const TAP_GAP = 600

/** The lift in this week that's still to do and that the workout was left open on, if any. */
function placed({ programme, progress, place }: Saved): Lift | null {
  if (!programme || !place) return null
  const session = currentWeek(programme, progress)?.sessions.find((s) => s.id === place.sessionId)
  if (session?.kind !== 'lift' || progress.statuses[session.id]) return null
  return session.exercises[place.exercise] ? session : null
}

/** Where to open a workout: where the last set leads, or else the next exercise with sets left. */
function startAt({ exercises }: Lift, log: SessionLog): number {
  const last = latest(exercises, log)
  if (last === null) return 0
  const next = afterLog(exercises, log, last)
  if (setsOf(log, exercises[next]!).length < exercises[next]!.sets) return next
  return nextExercise(exercises, log, next) ?? exercises.length - 1
}

export function App() {
  const [data, setData] = useState<Saved | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [view, setView] = useState<View>('today')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const busy = useRef(false)
  /** The numbers in the boxes once they differ from the suggested ones. */
  const [entry, setEntry] = useState<Entry | null>(null)
  const lastTap = useRef({ main: -Infinity, undo: -Infinity })

  useEffect(() => {
    load().then(
      (saved) => {
        setData(saved)
        if (placed(saved)) setView('workout')
        if (saved.programme) keepData()
      },
      () => setLoadFailed(true),
    )
  }, [])

  function show(next: View) {
    setError('')
    setNotice('')
    setEntry(null)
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
  const { programme, progress, logs, place } = data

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

  /** Saves, then shows what was saved. */
  function commit(changes: Changes, then: () => void) {
    void save(
      () => saveChanges(changes),
      () => {
        const { log, ...rest } = changes
        setData(
          (old) =>
            old && {
              ...old,
              ...rest,
              logs: log ? [...old.logs.filter((l) => l.sessionId !== log.sessionId), log] : old.logs,
            },
        )
        then()
      },
    )
  }

  function update(next: Progress) {
    commit({ progress: next }, () => setView('today'))
  }

  function logFor(id: string): SessionLog {
    return logs.find((l) => l.sessionId === id) ?? { sessionId: id, sets: {} }
  }

  function end(id: string, status: 'done' | 'skipped', then?: () => void) {
    commit({ progress: mark(progress, id, status), place: null }, () => {
      then?.()
      show('today')
    })
  }

  const open = view === 'workout' || view === 'exercises' ? placed(data) : null
  if (open && place) {
    const log = logFor(open.id)
    const goTo = (exercise: number) => commit({ place: { sessionId: open.id, exercise } }, () => show('workout'))

    if (view === 'exercises') {
      return (
        <ExerciseList
          key="exercises"
          session={open}
          current={place.exercise}
          log={log}
          error={error}
          onBack={() => show('workout')}
          onOpen={goTo}
          onFinish={() => end(open.id, 'done')}
          onSkip={() => end(open.id, 'skipped')}
        />
      )
    }

    /** Does nothing too soon after the same button's last successful tap. */
    const tap = (button: 'main' | 'undo', action: (tapped: () => void) => void) => {
      if (performance.now() - lastTap.current[button] < TAP_GAP) return
      action(() => {
        lastTap.current[button] = performance.now()
      })
    }

    return (
      <Workout
        key={`${open.id} ${place.exercise}`}
        session={open}
        index={place.exercise}
        log={log}
        logs={logs}
        entry={entry}
        error={error}
        onEntry={setEntry}
        onError={setError}
        onClose={() => commit({ place: null }, () => show('today'))}
        onAll={() => show('exercises')}
        onTap={tap}
        onChange={(next, exercise, typed, then) =>
          commit({ log: next, place: { sessionId: open.id, exercise } }, () => {
            setEntry(typed)
            then?.()
          })
        }
        onNext={(exercise, tapped) =>
          commit({ place: { sessionId: open.id, exercise } }, () => {
            tapped()
            show('workout')
          })
        }
        onFinish={(tapped) => end(open.id, 'done', tapped)}
      />
    )
  }

  const week = currentWeek(programme, progress)
  const session = nextSession(programme, progress)

  if (view === 'session' && session?.kind === 'run') {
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
            <button className="go" onClick={() => update(mark(progress, session.id, 'done'))}>
              Mark as done
            </button>
            <button className="alt" onClick={() => update(mark(progress, session.id, 'skipped'))}>
              Skip session
            </button>
          </div>
        }
      >
        <p>{session.distanceKm} km at an easy pace. You should be able to hold a conversation.</p>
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

  const undo = <UndoLine programme={programme} progress={progress} onUndo={() => update(undoLast(progress))} />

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
      {session.kind === 'lift' ? (
        <button
          className="go"
          onClick={() => {
            const exercise = startAt(session, logFor(session.id))
            commit({ place: { sessionId: session.id, exercise } }, () => show('workout'))
          }}
        >
          {Object.values(logFor(session.id).sets).some((sets) => sets.length) ? 'Carry on' : 'Start workout'}
        </button>
      ) : (
        <button className="go" onClick={() => show('session')}>
          View session
        </button>
      )}
      {week.note && <p className="tip">{week.note}</p>}
      <div>
        <h2>This week</h2>
        <p className="muted">Tap a session to do it next.</p>
        {undo}
        <WeekList
          week={week}
          progress={progress}
          nextId={session.id}
          onChoose={(id) => update(choose(progress, id))}
        />
      </div>
    </Screen>
  )
}
