import { effortLine, pairLine, restLine, targetLine, warmUpLine } from './format'
import type { Exercise, Session } from './programme'

export function SessionDetail({ session }: { session: Session }) {
  if (session.kind === 'run') {
    return <p>{session.distanceKm} km at an easy pace. You should be able to hold a conversation.</p>
  }
  if (session.kind === 'rest') return null
  return session.exercises.map((exercise, i) => (
    <ExerciseDetail key={i} exercise={exercise} pair={pairLine(session.exercises, i)} />
  ))
}

function ExerciseDetail({ exercise, pair }: { exercise: Exercise; pair: string | null }) {
  const rest = restLine(exercise)
  const warmUp = warmUpLine(exercise)
  return (
    <section>
      <h2>{exercise.name}</h2>
      <p className="target">{targetLine(exercise)}</p>
      <p>{effortLine(exercise)}</p>
      {rest && <p>{rest}</p>}
      {warmUp && <p>{warmUp}</p>}
      {pair && <p>{pair}</p>}
      {exercise.technique && <p>{exercise.technique}</p>}
      {exercise.cue && <p className="muted">{exercise.cue}</p>}
      {exercise.substitutes.length > 0 && <p className="muted">Swaps: {exercise.substitutes.join(', ')}</p>}
    </section>
  )
}
