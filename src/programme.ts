/** The programme file format. Real programmes are private and never belong in this repository. */
export interface Range {
  min: number
  max: number
}

export type Target =
  /** Every set aims for a rep range. `extra` is a second movement done straight after each set. */
  | { type: 'range'; min: number; max: number; extra?: Range }
  /** One rep target per set, such as 4, 6, 8. */
  | { type: 'fixed'; reps: number[] }
  /** Each set has parts done without rest. The last part is "this many or more". */
  | { type: 'dropset'; parts: number[] }

export interface Exercise {
  /** Stays the same across weeks, so history can follow the exercise. */
  id: string
  name: string
  sets: number
  target: Target
  /** Reps left before failure, for the early sets and the last set. */
  repsLeft: { early: Range; last: Range }
  /** Seconds. Null means the programme gives no rest time. */
  rest: Range | null
  warmUpSets: string
  substitutes: string[]
  /** Neighbouring exercises with the same letter are alternated, set by set. */
  pair?: string
  technique?: string
  cue?: string
}

export type Session =
  | { id: string; kind: 'lift'; name: string; exercises: Exercise[] }
  | { id: string; kind: 'run'; name: string; distanceKm: number }
  | { id: string; kind: 'rest'; name: string }

export interface Week {
  number: number
  block: string
  note?: string
  sessions: Session[]
}

export interface Programme {
  format: 'workout-programme'
  version: 1
  name: string
  weeks: Week[]
}

export type ParseResult = { ok: true; programme: Programme } | { ok: false; message: string }

/** Checks every field before anything is saved, so a bad file can never replace good data. */
export function parseProgramme(_text: string): ParseResult {
  throw new Error('Not built yet')
}
