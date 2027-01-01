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
export function exerciseKey(_exercise: Exercise): string {
  throw new Error('Not built yet')
}

export function setsOf(_log: SessionLog | undefined, _exercise: Exercise): LoggedSet[] {
  throw new Error('Not built yet')
}

/** The sets from the most recent other session with this exercise, judged by when they were logged. Empty if none. */
export function lastTime(_logs: SessionLog[], _sessionId: string, _exercise: Exercise): LoggedSet[] {
  throw new Error('Not built yet')
}

/**
 * The numbers to fill in for the next set, after the ones already logged now.
 * Weight: the weight just used in this session, otherwise last time's first set, otherwise null.
 *   When the rep targets differ by set (4, 6, 8), last time's weight for that same set comes first.
 * Reps: fixed targets use that set's target. Otherwise last time's reps for that same set, or else
 *   the bottom of the range, or the last part of a dropset.
 */
export function suggest(
  _exercise: Exercise,
  _now: LoggedSet[],
  _last: LoggedSet[],
): { weight: number | null; reps: number } {
  throw new Error('Not built yet')
}

/** Adds a set. Does nothing once every planned set is logged. */
export function addSet(_log: SessionLog, _exercise: Exercise, _set: LoggedSet): SessionLog {
  throw new Error('Not built yet')
}

/** Removes the exercise's last set. */
export function removeLast(_log: SessionLog, _exercise: Exercise): SessionLog {
  throw new Error('Not built yet')
}

/**
 * Which exercise to show after logging a set of the one at `index`.
 * In a pair: the member with sets left that has the fewest logged, earliest first. Otherwise it stays.
 * Neighbours with the same pair letter form a pair, which may have more than two members.
 */
export function afterLog(_exercises: Exercise[], _log: SessionLog, _index: number): number {
  throw new Error('Not built yet')
}

/**
 * The next exercise with sets left, looking forward from `index` and then from the start. Null when all are done.
 * If that exercise is in a pair, the pair's member with the fewest logged, earliest first.
 */
export function nextExercise(_exercises: Exercise[], _log: SessionLog, _index: number): number | null {
  throw new Error('Not built yet')
}

/** The position of the exercise with the most recently logged set. Null if nothing is logged. */
export function latest(_exercises: Exercise[], _log: SessionLog): number | null {
  throw new Error('Not built yet')
}

/** Reads a typed weight: 0 to 999, comma or point, rounded to 2 decimals. Null if it isn't one. */
export function readWeight(_text: string): number | null {
  throw new Error('Not built yet')
}

/** Reads typed reps: a whole number from 1 to 100. Null if it isn't one. */
export function readReps(_text: string): number | null {
  throw new Error('Not built yet')
}
