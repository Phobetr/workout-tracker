import type { Programme, Session, Week } from './programme'

export interface Progress {
  /** Sessions with no entry are still to do. */
  statuses: Record<string, 'done' | 'skipped'>
  /** A session picked to do next, out of order. */
  chosenId: string | null
  /** The latest finished or skipped session, so it can be undone. */
  lastId: string | null
}

export const NO_PROGRESS: Progress = { statuses: {}, chosenId: null, lastId: null }

/** The first week with a lift or run still to do. Null when the programme is finished. */
export function currentWeek(programme: Programme, progress: Progress): Week | null {
  return programme.weeks.find((week) => toDo(week, progress).length > 0) ?? null
}

/** The chosen session if it's still to do in the current week, otherwise the first one to do. Never a rest day. */
export function nextSession(programme: Programme, progress: Progress): Session | null {
  const week = currentWeek(programme, progress)
  if (!week) return null
  const open = toDo(week, progress)
  return open.find((session) => session.id === progress.chosenId) ?? open[0] ?? null
}

/** Marks a session and clears the choice. */
export function mark(progress: Progress, id: string, status: 'done' | 'skipped'): Progress {
  return { statuses: { ...progress.statuses, [id]: status }, chosenId: null, lastId: id }
}

/** Picks a session to do next. A skipped session becomes to do again. A done one is left alone. */
export function choose(progress: Progress, id: string): Progress {
  if (progress.statuses[id] === 'done') return progress
  const statuses = { ...progress.statuses }
  delete statuses[id]
  return { statuses, chosenId: id, lastId: progress.lastId === id ? null : progress.lastId }
}

/** Reopens the latest finished or skipped session and makes it next. Does nothing if there isn't one. */
export function undoLast(progress: Progress): Progress {
  const id = progress.lastId
  if (id === null) return progress
  const statuses = { ...progress.statuses }
  delete statuses[id]
  return { statuses, chosenId: id, lastId: null }
}

/** The week's lifts and runs that are neither done nor skipped. */
function toDo(week: Week, progress: Progress): Session[] {
  return week.sessions.filter((s) => s.kind !== 'rest' && !progress.statuses[s.id])
}
