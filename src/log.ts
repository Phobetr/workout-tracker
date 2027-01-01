import { pairOf } from './format'
import type { Exercise } from './programme'

export interface LoggedSet {
  /** Kilograms. 0 means bodyweight only. */
  weight: number
  /** For a dropset, the reps in the last part. For a range with an extra movement, the main reps. */
  reps: number
  /** When it was logged, in milliseconds. */
  at: number
}

/** Everything logged in one session, saved as one record. */
export interface SessionLog {
  sessionId: string
  /** Keyed by exerciseKey. */
  sets: Record<string, LoggedSet[]>
}

/** Where the workout is open, so the app can reopen there. */
export interface Place {
  sessionId: string
  /** Position in the session's exercises. */
  exercise: number
}

/** Paired and unpaired versions of an exercise keep separate histories, as pairs are done more tired. */
export function exerciseKey(exercise: Exercise): string {
  return exercise.pair ? `${exercise.id} paired` : exercise.id
}

export function setsOf(log: SessionLog | undefined, exercise: Exercise): LoggedSet[] {
  return log?.sets[exerciseKey(exercise)] ?? []
}

/** The sets from the most recent other session with this exercise, judged by when they were logged. Empty if none. */
export function lastTime(logs: SessionLog[], sessionId: string, exercise: Exercise): LoggedSet[] {
  let found: LoggedSet[] = []
  let newest = -Infinity
  for (const log of logs) {
    if (log.sessionId === sessionId) continue
    const sets = setsOf(log, exercise)
    const at = Math.max(...sets.map((set) => set.at))
    if (at > newest) {
      newest = at
      found = sets
    }
  }
  return found
}

/**
 * The numbers to fill in for the next set, after the ones already logged now.
 * Weight: the weight just used in this session, otherwise last time's first set, otherwise null.
 *   When the rep targets differ by set (4, 6, 8), last time's weight for that same set comes first.
 * Reps: fixed targets use that set's target. Otherwise last time's reps for that same set, or else
 *   the bottom of the range, or the last part of a dropset.
 */
export function suggest(
  exercise: Exercise,
  now: LoggedSet[],
  last: LoggedSet[],
): { weight: number | null; reps: number } {
  const { target } = exercise
  const set = now.length
  const varied = target.type === 'fixed' && target.reps.some((n) => n !== target.reps[0])
  const weight = (varied ? last[set]?.weight : undefined) ?? now.at(-1)?.weight ?? last[0]?.weight ?? null
  if (target.type === 'fixed') return { weight, reps: target.reps[set] ?? target.reps.at(-1)! }
  return { weight, reps: last[set]?.reps ?? (target.type === 'range' ? target.min : target.parts.at(-1)!) }
}

/** Of the exercises at these positions with sets left, the one with the fewest logged, earliest first. */
function fewest(exercises: Exercise[], log: SessionLog, positions: number[]): number | null {
  let found: number | null = null
  let least = Infinity
  for (const i of positions) {
    const done = setsOf(log, exercises[i]!).length
    if (done < exercises[i]!.sets && done < least) {
      least = done
      found = i
    }
  }
  return found
}

/** Adds a set. Does nothing once every planned set is logged. */
export function addSet(log: SessionLog, exercise: Exercise, set: LoggedSet): SessionLog {
  const sets = setsOf(log, exercise)
  if (sets.length >= exercise.sets) return log
  return { ...log, sets: { ...log.sets, [exerciseKey(exercise)]: [...sets, set] } }
}

/** Removes the exercise's last set. */
export function removeLast(log: SessionLog, exercise: Exercise): SessionLog {
  const sets = setsOf(log, exercise).slice(0, -1)
  const all = { ...log.sets, [exerciseKey(exercise)]: sets }
  if (!sets.length) delete all[exerciseKey(exercise)]
  return { ...log, sets: all }
}

/**
 * Which exercise to show after logging a set of the one at `index`.
 * In a pair: the member with sets left that has the fewest logged, earliest first. Otherwise it stays.
 * Neighbours with the same pair letter form a pair, which may have more than two members.
 */
export function afterLog(exercises: Exercise[], log: SessionLog, index: number): number {
  const pair = pairOf(exercises, index)
  return pair.length > 1 ? (fewest(exercises, log, pair) ?? index) : index
}

/**
 * The next exercise with sets left, looking forward from `index` and then from the start. Null when all are done.
 * If that exercise is in a pair, the pair's member with the fewest logged, earliest first.
 */
export function nextExercise(exercises: Exercise[], log: SessionLog, index: number): number | null {
  for (let step = 1; step <= exercises.length; step++) {
    const next = (index + step) % exercises.length
    if (fewest(exercises, log, [next]) !== null) return fewest(exercises, log, pairOf(exercises, next))
  }
  return null
}

/** The position of the exercise with the most recently logged set. Null if nothing is logged. */
export function latest(exercises: Exercise[], log: SessionLog): number | null {
  let found: number | null = null
  let newest = -Infinity
  exercises.forEach((exercise, i) => {
    for (const { at } of setsOf(log, exercise)) {
      if (at > newest) {
        newest = at
        found = i
      }
    }
  })
  return found
}

/** Reads a typed weight: 0 to 999, comma or point, rounded to 2 decimals. Null if it isn't one. */
export function readWeight(text: string): number | null {
  const typed = text.trim().replace(',', '.')
  if (!/^(\d+\.?\d*|\.\d+)$/.test(typed)) return null
  const weight = Number(typed)
  return weight <= 999 ? Math.round(weight * 100) / 100 : null
}

/** Reads typed reps: a whole number from 1 to 100. Null if it isn't one. */
export function readReps(text: string): number | null {
  const typed = text.trim()
  const reps = Number(typed)
  return /^\d+$/.test(typed) && reps >= 1 && reps <= 100 ? reps : null
}
