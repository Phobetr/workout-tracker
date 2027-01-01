import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Programme } from './programme'
import { NO_PROGRESS, choose, currentWeek, mark, nextSession, undoLast, type Progress } from './schedule'

const programme: Programme = JSON.parse(readFileSync(resolve('e2e/fixtures/sample-programme.json'), 'utf8'))

const FINISHABLE = ['w1-a', 'w1-run', 'w1-b', 'w2-a', 'w2-run', 'w2-b']

/** Marks each id as done, in order. */
const done = (progress: Progress, ...ids: string[]): Progress =>
  ids.reduce((current, id) => mark(current, id, 'done'), progress)

const nextId = (progress: Progress) => nextSession(programme, progress)?.id

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze)
    Object.freeze(value)
  }
  return value
}

describe('nextSession', () => {
  it('starts with the first session', () => {
    expect(nextId(NO_PROGRESS)).toBe('w1-a')
  })

  it('moves to the run after Session A is done', () => {
    expect(nextId(done(NO_PROGRESS, 'w1-a'))).toBe('w1-run')
  })

  it('never makes a rest day next', () => {
    expect(nextId(done(NO_PROGRESS, 'w1-a', 'w1-run'))).toBe('w1-b')
  })

  it('leaves Session A next after Session B is chosen and done first', () => {
    const chosen = choose(NO_PROGRESS, 'w1-b')
    expect(nextId(chosen)).toBe('w1-b')
    expect(nextId(mark(chosen, 'w1-b', 'done'))).toBe('w1-a')
  })

  it('moves on when a session is skipped', () => {
    expect(nextId(mark(NO_PROGRESS, 'w1-a', 'skipped'))).toBe('w1-run')
  })

  it('reopens a skipped session when it is chosen and makes it next', () => {
    const skipped = mark(NO_PROGRESS, 'w1-a', 'skipped')
    expect(nextId(choose(skipped, 'w1-a'))).toBe('w1-a')
  })

  it('changes nothing about what is next when a done session is chosen', () => {
    const progress = done(NO_PROGRESS, 'w1-a')
    expect(nextId(choose(progress, 'w1-a'))).toBe(nextId(progress))
  })

  it('ignores a chosen session from another week', () => {
    expect(nextId(choose(NO_PROGRESS, 'w2-b'))).toBe('w1-a')
  })

  it('clears the choice when any session is marked', () => {
    const chosen = choose(NO_PROGRESS, 'w1-b')
    expect(nextId(mark(chosen, 'w1-a', 'done'))).toBe('w1-run')
  })
})

describe('currentWeek', () => {
  it('is week 1 at the start', () => {
    expect(currentWeek(programme, NO_PROGRESS)?.number).toBe(1)
  })

  it('moves to week 2 once the lift and run sessions are done or skipped', () => {
    const progress = mark(done(NO_PROGRESS, 'w1-a', 'w1-b'), 'w1-run', 'skipped')
    expect(currentWeek(programme, progress)?.number).toBe(2)
    expect(nextId(progress)).toBe('w2-a')
  })
})

describe('undoLast', () => {
  it('reopens the last session and makes it next', () => {
    const progress = done(NO_PROGRESS, 'w1-a', 'w1-run')
    expect(nextId(undoLast(progress))).toBe('w1-run')
  })

  it('works across a week change', () => {
    const progress = done(NO_PROGRESS, 'w1-a', 'w1-run', 'w1-b')
    expect(currentWeek(programme, progress)?.number).toBe(2)

    const undone = undoLast(progress)
    expect(currentWeek(programme, undone)?.number).toBe(1)
    expect(nextId(undone)).toBe('w1-b')
  })

  it('changes nothing when there is nothing to undo', () => {
    expect(undoLast(NO_PROGRESS)).toEqual(NO_PROGRESS)

    const chosen = choose(NO_PROGRESS, 'w1-b')
    expect(undoLast(chosen)).toEqual(chosen)
  })
})

describe('finished programme', () => {
  it('has no current week and no next session', () => {
    const progress = done(NO_PROGRESS, ...FINISHABLE)

    expect(currentWeek(programme, progress)).toBeNull()
    expect(nextSession(programme, progress)).toBeNull()
  })
})

describe('input is never mutated', () => {
  it('runs every function on frozen input without changing it', () => {
    const frozenProgramme = deepFreeze(structuredClone(programme))
    const frozenProgress = deepFreeze(done(NO_PROGRESS, 'w1-a'))
    const before = JSON.stringify([frozenProgramme, frozenProgress])

    currentWeek(frozenProgramme, frozenProgress)
    nextSession(frozenProgramme, frozenProgress)
    mark(frozenProgress, 'w1-run', 'skipped')
    choose(frozenProgress, 'w1-b')
    undoLast(frozenProgress)

    expect(JSON.stringify([frozenProgramme, frozenProgress])).toBe(before)
  })
})

describe('does not depend on the date', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('gives the same answer 30 days later', () => {
    const progress = done(NO_PROGRESS, 'w1-a')

    vi.setSystemTime(new Date('2027-01-01T09:00:00Z'))
    const first = [currentWeek(programme, progress)?.number, nextId(progress)]

    vi.setSystemTime(new Date('2027-01-31T09:00:00Z'))
    const later = [currentWeek(programme, progress)?.number, nextId(progress)]

    expect(later).toEqual(first)
  })
})
