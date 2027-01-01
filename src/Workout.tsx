import { pairLine, pairOf, reps, restLine, setTarget, targetLine, warmUpLine } from './format'
import {
  addSet,
  afterLog,
  lastTime,
  latest,
  nextExercise,
  readReps,
  readWeight,
  removeLast,
  setsOf,
  suggest,
  type LoggedSet,
  type SessionLog,
} from './log'
import type { Session } from './programme'
import { Screen } from './Screen'

type Lift = Extract<Session, { kind: 'lift' }>

/** What's typed in the two boxes. */
export interface Entry {
  weight: string
  reps: string
}

function amount({ weight, reps }: LoggedSet): string {
  return `${weight} kg × ${reps}`
}

interface Props {
  session: Lift
  index: number
  log: SessionLog
  logs: SessionLog[]
  /** Null shows the suggested numbers. */
  entry: Entry | null
  error: string
  onEntry: (entry: Entry) => void
  onError: (message: string) => void
  onClose: () => void
  onAll: () => void
  /** Wraps an action that a double tap mustn't repeat. Call `tapped` once it has worked. */
  onTap: (button: 'main' | 'undo', action: (tapped: () => void) => void) => void
  /** Saves the sets, and then shows the exercise with `typed` in the boxes. */
  onChange: (log: SessionLog, exercise: number, typed: Entry | null, then?: () => void) => void
  onNext: (exercise: number, tapped: () => void) => void
  onFinish: (tapped: () => void) => void
}

export function Workout(props: Props) {
  const { session, index, log, logs, error, onEntry, onChange } = props
  const { exercises } = session
  const exercise = exercises[index]!
  const done = setsOf(log, exercise)
  const last = lastTime(logs, session.id, exercise)
  const set = done.length
  const complete = set >= exercise.sets
  const suggested = suggest(exercise, done, last)
  const entry = props.entry ?? { weight: String(suggested.weight ?? ''), reps: String(suggested.reps) }

  const recent = latest(exercises, log)
  const partner = recent !== null && recent !== index && pairOf(exercises, index).includes(recent) ? recent : null

  function undo(at: number) {
    const removed = setsOf(log, exercises[at]!).at(-1)!
    const typed = { weight: String(removed.weight), reps: String(removed.reps) }
    props.onTap('undo', (tapped) => onChange(removeLast(log, exercises[at]!), at, typed, tapped))
  }

  function logSet(tapped: () => void) {
    const weight = readWeight(entry.weight)
    if (weight === null) return props.onError('Enter a weight first. Use 0 for bodyweight.')
    const count = readReps(entry.reps)
    if (count === null) return props.onError('Enter your reps first.')
    const next = addSet(log, exercise, { weight, reps: count, at: Date.now() })
    onChange(next, afterLog(exercises, next, index), null, tapped)
  }

  function primary() {
    props.onTap('main', (tapped) => {
      if (!complete) return logSet(tapped)
      const next = nextExercise(exercises, log, index)
      if (next === null) props.onFinish(tapped)
      else props.onNext(next, tapped)
    })
  }

  function stepWeight(by: number) {
    const now = readWeight(entry.weight)
    const next = now === null ? Math.max(0, by) : Math.min(999, Math.max(0, Math.round((now + by) * 100) / 100))
    onEntry({ ...entry, weight: String(next) })
  }

  function stepReps(by: number) {
    const next = Math.min(100, Math.max(1, (readReps(entry.reps) ?? 0) + by))
    onEntry({ ...entry, reps: String(next) })
  }

  const pair = pairLine(exercises, index)
  const left = exercise.repsLeft[set === exercise.sets - 1 ? 'last' : 'early']
  const effort = complete ? 'All sets logged' : left.max === 0 ? 'Go to failure' : `Stop with ${reps(left)} left`
  const rest = restLine(exercise)
  const warmUp = set === 0 ? warmUpLine(exercise) : null
  const following = complete ? nextExercise(exercises, log, index) : null

  return (
    <Screen
      title={exercise.name}
      above={
        <>
          <div className="top">
            <button onClick={props.onClose}>Close</button>
            <button onClick={props.onAll}>All exercises</button>
          </div>
          <small>
            Exercise {index + 1} of {exercises.length}
            {pair && `, a${pair.slice(1)}`}
          </small>
        </>
      }
      below={
        <>
          <p>{targetLine(exercise)}</p>
          <div className="progress" aria-hidden="true">
            {exercises.map((e, i) => (
              <i key={i} className={setsOf(log, e).length >= e.sets ? 'done' : i === index ? 'current' : undefined} />
            ))}
          </div>
        </>
      }
      error={error}
      footer={
        <div className="dock">
          {!complete && (
            <>
              <div className="two">
                <Stepper
                  name="kg"
                  mode="decimal"
                  value={entry.weight}
                  onType={(weight) => onEntry({ ...entry, weight })}
                  onStep={(direction) => stepWeight(direction * 2.5)}
                />
                <Stepper
                  name="reps"
                  mode="numeric"
                  value={entry.reps}
                  onType={(typed) => onEntry({ ...entry, reps: typed })}
                  onStep={stepReps}
                />
              </div>
              {suggested.weight === null && (
                <p className="muted">Enter the weight you're using. Use 0 for bodyweight.</p>
              )}
              {exercise.target.type === 'dropset' && <p className="muted">Count the reps in the last part.</p>}
            </>
          )}
          <button className="go" onClick={primary}>
            {!complete
              ? `Log set ${set + 1}`
              : following === null
                ? 'Finish workout'
                : `Next: ${exercises[following]!.name}`}
          </button>
        </div>
      }
    >
      {partner !== null && (
        <div className="tip row">
          <p>
            {exercises[partner]!.name}: {amount(setsOf(log, exercises[partner]!).at(-1)!)}
          </p>
          <button className="link" onClick={() => undo(partner)}>
            Undo
          </button>
        </div>
      )}
      <ol className="sets">
        {Array.from({ length: exercise.sets }, (_, i) => {
          const logged = done[i]
          const before = last[i]
          return logged ? (
            <li key={i} className="done">
              <span>Set {i + 1}</span>
              <span>{amount(logged)}</span>
              {i === set - 1 && partner === null && (
                <button className="link" onClick={() => undo(index)}>
                  Undo
                </button>
              )}
            </li>
          ) : (
            <li key={i} aria-current={i === set ? 'step' : undefined}>
              <span>Set {i + 1}</span>
              <span>{setTarget(exercise, i)}</span>
              {before && <small>Last: {amount(before)}</small>}
            </li>
          )
        })}
      </ol>
      <div className="tip">
        <p>
          <b>{effort}</b>
        </p>
        {rest && <p>{rest}</p>}
        {warmUp && <p>{warmUp}</p>}
        {exercise.technique && <p>{exercise.technique}</p>}
        {exercise.cue && <p>{exercise.cue}</p>}
      </div>
      {exercise.substitutes.length > 0 && <p className="muted">Swaps: {exercise.substitutes.join(', ')}</p>}
    </Screen>
  )
}

interface StepperProps {
  name: string
  mode: 'decimal' | 'numeric'
  value: string
  onType: (value: string) => void
  onStep: (direction: 1 | -1) => void
}

function Stepper({ name, mode, value, onType, onStep }: StepperProps) {
  return (
    <div className="step">
      <button aria-label={`Less ${name}`} onClick={() => onStep(-1)}>
        −
      </button>
      <label>
        <input
          inputMode={mode}
          autoComplete="off"
          placeholder="Tap"
          value={value}
          onChange={(event) => onType(event.target.value)}
          onFocus={(event) => event.target.select()}
        />
        {name}
      </label>
      <button aria-label={`More ${name}`} onClick={() => onStep(1)}>
        +
      </button>
    </div>
  )
}

interface ListProps {
  session: Lift
  current: number
  log: SessionLog
  error: string
  onBack: () => void
  onOpen: (exercise: number) => void
  onFinish: () => void
  onSkip: () => void
}

export function ExerciseList({ session, current, log, error, onBack, onOpen, onFinish, onSkip }: ListProps) {
  const logged = session.exercises.map((e) => Math.min(setsOf(log, e).length, e.sets))
  const total = session.exercises.reduce((sum, e) => sum + e.sets, 0)
  return (
    <Screen
      title={session.name}
      above={
        <button className="back" onClick={onBack}>
          Back
        </button>
      }
      below={
        <p>
          {logged.reduce((sum, n) => sum + n, 0)} of {total} sets logged
        </p>
      }
      error={error}
      footer={
        <div className="dock">
          <button className="go" onClick={onFinish}>
            Finish workout
          </button>
          <button className="alt" onClick={onSkip}>
            Skip session
          </button>
        </div>
      }
    >
      <ul className="list">
        {session.exercises.map((e, i) => (
          <li key={i}>
            <button aria-current={i === current ? 'true' : undefined} onClick={() => onOpen(i)}>
              <b>{e.name}</b>{' '}
              <span className="muted">
                {logged[i]} of {e.sets} sets
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Screen>
  )
}
