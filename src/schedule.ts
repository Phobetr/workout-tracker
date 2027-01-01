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
export function currentWeek(_programme: Programme, _progress: Progress): Week | null {
  throw new Error('Not built yet')
}

/** The chosen session if it's still to do in the current week, otherwise the first one to do. Never a rest day. */
export function nextSession(_programme: Programme, _progress: Progress): Session | null {
  throw new Error('Not built yet')
}

/** Marks a session and clears the choice. */
export function mark(_progress: Progress, _id: string, _status: 'done' | 'skipped'): Progress {
  throw new Error('Not built yet')
}

/** Picks a session to do next. A skipped session becomes to do again. A done one is left alone. */
export function choose(_progress: Progress, _id: string): Progress {
  throw new Error('Not built yet')
}

/** Reopens the latest finished or skipped session and makes it next. Does nothing if there isn't one. */
export function undoLast(_progress: Progress): Progress {
  throw new Error('Not built yet')
}
