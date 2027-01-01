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
export function parseProgramme(text: string): ParseResult {
  const notAProgramme: ParseResult = { ok: false, message: "This isn't a workout programme file." }
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return notAProgramme
  }
  if (!isObject(data) || data.format !== 'workout-programme') return notAProgramme
  if (data.version !== 1) return { ok: false, message: 'This file needs a newer version of the app.' }
  try {
    return { ok: true, programme: readProgramme(data) }
  } catch (error) {
    const where = error instanceof Damaged ? ` ${error.where}` : ''
    return { ok: false, message: `This file is damaged:${where || ' it could not be read'}.` }
  }
}

class Damaged {
  readonly where: string
  constructor(where: string) {
    this.where = where
  }
}

type Fields = Record<string, unknown>

function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function check(ok: boolean, where: string): asserts ok {
  if (!ok) throw new Damaged(where)
}

function object(value: unknown, where: string): Fields {
  check(isObject(value), where)
  return value
}

function list(value: unknown, where: string): unknown[] {
  check(Array.isArray(value) && value.length > 0, where)
  return value
}

function text(value: unknown, where: string): string {
  check(typeof value === 'string' && value.trim() !== '', where)
  return value
}

function anyText(value: unknown, where: string): string {
  check(typeof value === 'string', where)
  return value
}

function whole(value: unknown, where: string, lowest = 1): number {
  check(typeof value === 'number' && Number.isInteger(value) && value >= lowest, where)
  return value
}

function range(value: unknown, where: string, lowest = 1): Range {
  const fields = object(value, where)
  const min = whole(fields.min, where, lowest)
  const max = whole(fields.max, where, lowest)
  check(min <= max, where)
  return { min, max }
}

function readProgramme(data: Fields): Programme {
  const name = text(data.name, 'the programme name')
  const ids = new Set<string>()
  const numbers = new Set<number>()
  const weeks = list(data.weeks, 'the list of weeks').map((value, i) => {
    const week = readWeek(value, `week ${i + 1}`, ids)
    check(!numbers.has(week.number), `week ${week.number} appears twice`)
    numbers.add(week.number)
    return week
  })
  return { format: 'workout-programme', version: 1, name, weeks }
}

function readWeek(value: unknown, position: string, ids: Set<string>): Week {
  const fields = object(value, position)
  const number = whole(fields.number, position)
  const where = `week ${number}`
  const week: Week = {
    number,
    block: text(fields.block, where),
    sessions: list(fields.sessions, where).map((session, i) => readSession(session, where, i, ids)),
  }
  if (fields.note !== undefined) week.note = anyText(fields.note, where)
  return week
}

/** "Session A" if it has a name, otherwise "session 2". */
function label(fields: Fields, kind: string, index: number): string {
  return typeof fields.name === 'string' && fields.name.trim() ? fields.name : `${kind} ${index + 1}`
}

function readSession(value: unknown, week: string, index: number, ids: Set<string>): Session {
  const fields = object(value, `${week}, session ${index + 1}`)
  const where = `${week}, ${label(fields, 'session', index)}`
  const id = text(fields.id, where)
  check(!ids.has(id), where)
  ids.add(id)
  const name = text(fields.name, where)
  switch (fields.kind) {
    case 'rest':
      return { id, kind: 'rest', name }
    case 'run': {
      const distanceKm = fields.distanceKm
      check(typeof distanceKm === 'number' && Number.isFinite(distanceKm) && distanceKm > 0, where)
      return { id, kind: 'run', name, distanceKm }
    }
    case 'lift':
      return {
        id,
        kind: 'lift',
        name,
        exercises: list(fields.exercises, where).map((exercise, i) => readExercise(exercise, where, i)),
      }
    default:
      throw new Damaged(where)
  }
}

function readExercise(value: unknown, session: string, index: number): Exercise {
  const fields = object(value, `${session}, exercise ${index + 1}`)
  const where = `${session}, ${label(fields, 'exercise', index)}`
  const sets = whole(fields.sets, where)
  const repsLeft = object(fields.repsLeft, where)
  check(Array.isArray(fields.substitutes), where)
  const exercise: Exercise = {
    id: text(fields.id, where),
    name: text(fields.name, where),
    sets,
    target: readTarget(fields.target, sets, where),
    repsLeft: { early: range(repsLeft.early, where, 0), last: range(repsLeft.last, where, 0) },
    rest: fields.rest === null ? null : range(fields.rest, where),
    warmUpSets: anyText(fields.warmUpSets, where),
    substitutes: fields.substitutes.map((name) => text(name, where)),
  }
  for (const key of ['pair', 'technique', 'cue'] as const) {
    if (fields[key] !== undefined) exercise[key] = anyText(fields[key], where)
  }
  return exercise
}

function readTarget(value: unknown, sets: number, where: string): Target {
  const fields = object(value, where)
  switch (fields.type) {
    case 'range': {
      const target: Target = { type: 'range', ...range(fields, where) }
      if (fields.extra !== undefined) target.extra = range(fields.extra, where)
      return target
    }
    case 'fixed': {
      const reps = list(fields.reps, where).map((n) => whole(n, where))
      check(reps.length === sets, where)
      return { type: 'fixed', reps }
    }
    case 'dropset': {
      const parts = list(fields.parts, where).map((n) => whole(n, where))
      check(parts.length >= 2, where)
      return { type: 'dropset', parts }
    }
    default:
      throw new Damaged(where)
  }
}
