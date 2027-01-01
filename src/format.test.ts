import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { effortLine, restLine, targetLine, warmUpLine } from './format'
import type { Exercise, Programme, Range } from './programme'

const programme: Programme = JSON.parse(readFileSync(resolve('e2e/fixtures/sample-programme.json'), 'utf8'))

/** An exercise from week 1 of the sample programme, by id. */
function fromSample(id: string): Exercise {
  const exercises = programme.weeks[0]!.sessions.flatMap((session) => (session.kind === 'lift' ? session.exercises : []))
  return exercises.find((exercise) => exercise.id === id)!
}

const exercise = (changes: Partial<Exercise>): Exercise => ({ ...fromSample('sample-press'), ...changes })
const range = (min: number, max: number): Range => ({ min, max })

describe('targetLine', () => {
  it.each<[string, Exercise, string]>([
    ['a rep range', fromSample('sample-press'), '3 sets of 8 to 10 reps'],
    ['a rep range with an extra movement', fromSample('sample-row'), '3 sets of 8 to 10 reps + 4 to 6 reps'],
    ['fixed reps that are all equal', exercise({ sets: 2, target: { type: 'fixed', reps: [8, 8] } }), '2 sets of 8 reps'],
    ['fixed reps that differ', fromSample('sample-squat'), '3 sets: 4, 6, 8 reps'],
    ['a dropset', fromSample('sample-flye'), '3 sets of 5 + 4 + 3 or more reps'],
    ['one set', exercise({ sets: 1 }), '1 set of 8 to 10 reps'],
  ])('describes %s', (_, input, text) => {
    expect(targetLine(input)).toBe(text)
  })
})

describe('effortLine', () => {
  it('says to go to failure on the last set', () => {
    expect(effortLine(fromSample('sample-press'))).toBe(
      'Stop with 1 to 2 reps left. Last set: go to failure.',
    )
  })

  it('uses the singular when both ends are 1', () => {
    expect(effortLine(exercise({ repsLeft: { early: range(1, 1), last: range(1, 1) } }))).toBe(
      'Stop with 1 rep left.',
    )
  })

  it('says to go to failure when both ends are 0', () => {
    expect(effortLine(exercise({ repsLeft: { early: range(0, 0), last: range(0, 0) } }))).toBe('Go to failure.')
  })

  it('shows a range starting at 0', () => {
    expect(effortLine(exercise({ repsLeft: { early: range(0, 1), last: range(0, 0) } }))).toContain('0 to 1 rep left')
  })
})

describe('restLine', () => {
  it.each<[string, Range | null, string | null]>([
    ['a range in minutes', range(60, 120), 'Rest 1 to 2 min'],
    ['a range in seconds', range(30, 60), 'Rest 30 to 60 sec'],
    ['a single minute value', range(180, 180), 'Rest 3 min'],
    ['a range with a half minute', range(90, 120), 'Rest 1.5 to 2 min'],
    ['no rest time', null, null],
  ])('describes %s', (_, rest, text) => {
    expect(restLine(exercise({ rest }))).toBe(text)
  })
})

describe('warmUpLine', () => {
  it('describes the warm-up sets', () => {
    expect(warmUpLine(exercise({ warmUpSets: '1-2' }))).toBe('Warm-up sets: 1 to 2')
  })
})
