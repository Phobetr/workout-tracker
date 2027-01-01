import { describe, expect, it } from 'vitest'
import type { Exercise } from './programme'
import {
  addSet,
  afterLog,
  exerciseKey,
  latest,
  lastTime,
  nextExercise,
  readReps,
  readWeight,
  removeLast,
  setsOf,
  suggest,
  type LoggedSet,
  type SessionLog,
} from './log'

function exercise(overrides: Partial<Exercise> = {}): Exercise {
  return {
    id: 'sample-press',
    name: 'Sample press',
    sets: 3,
    target: { type: 'range', min: 8, max: 10 },
    repsLeft: { early: { min: 1, max: 2 }, last: { min: 0, max: 0 } },
    rest: { min: 60, max: 120 },
    warmUpSets: '1-2',
    substitutes: ['Sample swap one', 'Sample swap two'],
    ...overrides,
  }
}

const press = exercise()
const squat = exercise({ id: 'sample-squat', name: 'Sample squat', target: { type: 'fixed', reps: [4, 6, 8] } })
const flye = exercise({ id: 'sample-flye', name: 'Sample flye', target: { type: 'dropset', parts: [5, 4, 3] } })
const hinge = exercise({ id: 'sample-hinge', name: 'Sample hinge', sets: 3, pair: 'A', target: { type: 'range', min: 12, max: 15 } })
const bridge = exercise({ id: 'sample-bridge', name: 'Sample bridge', sets: 2, pair: 'A', target: { type: 'fixed', reps: [8, 8] } })

const logged = (weight: number, reps: number, at = 0): LoggedSet => ({ weight, reps, at })

/** A session log with the given sets for one exercise. */
function logWith(exercise: Exercise, sets: LoggedSet[], sessionId = 'w1-a'): SessionLog {
  return { sessionId, sets: { [exerciseKey(exercise)]: sets } }
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze)
    Object.freeze(value)
  }
  return value
}

describe('exerciseKey', () => {
  it('differs for the paired and unpaired version of the same exercise', () => {
    expect(exerciseKey({ ...press, pair: 'A' })).not.toBe(exerciseKey(press))
  })

  it('is the same across weeks, where the set count can change', () => {
    expect(exerciseKey(exercise({ sets: 2 }))).toBe(exerciseKey(press))
  })
})

describe('setsOf', () => {
  it('returns the sets logged for the exercise', () => {
    const sets = [logged(45, 8)]
    expect(setsOf(logWith(press, sets), press)).toEqual(sets)
  })

  it('returns nothing when there is no log or none for the exercise', () => {
    expect(setsOf(undefined, press)).toEqual([])
    expect(setsOf(logWith(squat, [logged(60, 4)]), press)).toEqual([])
  })

  it('does not return the paired version of the sets', () => {
    expect(setsOf(logWith(press, [logged(45, 8)]), { ...press, pair: 'A' })).toEqual([])
  })
})

describe('lastTime', () => {
  const older = logWith(press, [logged(40, 8, 1000)], 'w1-a')
  const newest = logWith(press, [logged(45, 10, 3000), logged(45, 9, 3100)], 'w2-a')
  const middle = logWith(press, [logged(42, 9, 2000)], 'w1-b')

  it('picks the session whose sets were logged most recently, whatever the order', () => {
    expect(lastTime([newest, older, middle], 'w3-a', press)).toEqual(newest.sets[exerciseKey(press)])
  })

  it('ignores the current session', () => {
    const current = logWith(press, [logged(50, 8, 9000)], 'w3-a')
    expect(lastTime([current, older], 'w3-a', press)).toEqual(older.sets[exerciseKey(press)])
  })

  it('ignores other exercises', () => {
    const otherExercise = logWith(squat, [logged(80, 4, 9000)], 'w2-b')
    expect(lastTime([otherExercise, older], 'w3-a', press)).toEqual(older.sets[exerciseKey(press)])
  })

  it('ignores sessions with no sets for the exercise', () => {
    const empty = logWith(press, [], 'w2-b')
    expect(lastTime([empty, older], 'w3-a', press)).toEqual(older.sets[exerciseKey(press)])
  })

  it('ignores the paired version of the exercise', () => {
    const paired = logWith({ ...press, pair: 'A' }, [logged(50, 8, 9000)], 'w2-b')
    expect(lastTime([paired, older], 'w3-a', press)).toEqual(older.sets[exerciseKey(press)])
  })

  it('is empty when there is no other session', () => {
    expect(lastTime([], 'w1-a', press)).toEqual([])
    expect(lastTime([logWith(press, [logged(45, 8)], 'w1-a')], 'w1-a', press)).toEqual([])
  })
})

describe('suggest', () => {
  it('with no history, suggests no weight and the bottom of the range', () => {
    expect(suggest(press, [], [])).toEqual({ weight: null, reps: 8 })
  })

  it('with no history, suggests the fixed target for that set', () => {
    expect(suggest(squat, [], [])).toEqual({ weight: null, reps: 4 })
  })

  it('with no history, suggests the last part of a dropset', () => {
    expect(suggest(flye, [], [])).toEqual({ weight: null, reps: 3 })
  })

  it('for set 1, uses last time’s first set', () => {
    const last = [logged(45, 10), logged(45, 9), logged(45, 9)]
    expect(suggest(press, [], last)).toEqual({ weight: 45, reps: 10 })
  })

  it('for set 2, uses the weight just used and last time’s reps for that set', () => {
    const last = [logged(45, 10), logged(45, 9), logged(45, 9)]
    expect(suggest(press, [logged(47.5, 8)], last)).toEqual({ weight: 47.5, reps: 9 })
  })

  it('with different targets per set, uses last time’s weight for the same set', () => {
    const last = [logged(80, 4), logged(70, 6), logged(60, 8)]
    expect(suggest(squat, [logged(82.5, 4)], last)).toEqual({ weight: 70, reps: 6 })
  })

  it('with different targets per set and no history, uses the weight just used', () => {
    expect(suggest(squat, [logged(82.5, 4)], [])).toEqual({ weight: 82.5, reps: 6 })
  })

  it('with fixed targets, ignores last time’s reps', () => {
    const last = [logged(70, 10), logged(70, 10), logged(70, 10)]
    expect(suggest(squat, [], last)).toEqual({ weight: 70, reps: 4 })
  })

  it('past last time’s set count, suggests the bottom of the range with the weight just used', () => {
    const last = [logged(45, 10), logged(45, 9)]
    const now = [logged(45, 10), logged(45, 9)]
    expect(suggest(press, now, last)).toEqual({ weight: 45, reps: 8 })
  })
})

describe('addSet', () => {
  it('adds a set for the exercise and leaves other exercises alone', () => {
    const before = logWith(squat, [logged(60, 4)])
    const after = addSet(before, press, logged(45, 8))
    expect(setsOf(after, press)).toEqual([logged(45, 8)])
    expect(setsOf(after, squat)).toEqual([logged(60, 4)])
  })

  it('stops at the planned number of sets', () => {
    let current = logWith(press, [])
    for (let i = 0; i < 4; i++) current = addSet(current, press, logged(45, 8, i))
    expect(setsOf(current, press)).toHaveLength(3)
  })
})

describe('removeLast', () => {
  it('removes only the last set', () => {
    const current = logWith(press, [logged(45, 8, 1), logged(47.5, 7, 2)])
    expect(setsOf(removeLast(current, press), press)).toEqual([logged(45, 8, 1)])
  })

  it('changes nothing when there are no sets', () => {
    const current = logWith(squat, [logged(60, 4)])
    expect(removeLast(current, press)).toEqual(current)
  })
})

describe('afterLog', () => {
  it('stays on an unpaired exercise', () => {
    expect(afterLog([press, squat], logWith(press, [logged(45, 8)]), 0)).toBe(0)
  })

  it('alternates a pair of two, set by set', () => {
    const exercises = [hinge, bridge]
    let current = addSet({ sessionId: 'w1-b', sets: {} }, hinge, logged(20, 12))
    expect(afterLog(exercises, current, 0)).toBe(1)

    current = addSet(current, bridge, logged(20, 8))
    expect(afterLog(exercises, current, 1)).toBe(0)

    current = addSet(current, hinge, logged(20, 12))
    expect(afterLog(exercises, current, 0)).toBe(1)
  })

  it('stays on the last exercise when both are full', () => {
    const current = {
      sessionId: 'w1-b',
      sets: { [exerciseKey(hinge)]: [logged(20, 12), logged(20, 12)], [exerciseKey(bridge)]: [logged(20, 8), logged(20, 8)] },
    }
    expect(afterLog([{ ...hinge, sets: 2 }, bridge], current, 1)).toBe(1)
  })

  it('works when the pair members have unequal set counts', () => {
    const exercises = [hinge, exercise({ ...bridge, sets: 1 })]
    let current = addSet({ sessionId: 'w1-b', sets: {} }, hinge, logged(20, 12))
    expect(afterLog(exercises, current, 0)).toBe(1)

    current = addSet(current, exercises[1]!, logged(20, 8))
    expect(afterLog(exercises, current, 1)).toBe(0)
  })

  it('does not pair exercises with the same letter that are not neighbours', () => {
    const exercises = [hinge, exercise({ id: 'sample-row', name: 'Sample row' }), bridge]
    expect(afterLog(exercises, logWith(hinge, [logged(20, 12)]), 0)).toBe(0)
  })
})

describe('nextExercise', () => {
  it('looks forward from the given exercise', () => {
    const current = logWith(press, [logged(45, 8), logged(45, 8), logged(45, 8)])
    expect(nextExercise([press, squat, flye], current, 0)).toBe(1)
  })

  it('skips finished exercises', () => {
    const current = logWith(squat, [logged(60, 4), logged(60, 6), logged(60, 8)])
    expect(nextExercise([press, squat, flye], current, 1)).toBe(2)
  })

  it('wraps round to the start', () => {
    const current = logWith(flye, [logged(30, 5), logged(30, 4), logged(30, 3)])
    expect(nextExercise([press, squat, flye], current, 2)).toBe(0)
  })

  it('is null when every set is logged', () => {
    const current = {
      sessionId: 'w1-a',
      sets: {
        [exerciseKey(press)]: [logged(45, 8), logged(45, 8), logged(45, 8)],
        [exerciseKey(squat)]: [logged(60, 4), logged(60, 6), logged(60, 8)],
      },
    }
    expect(nextExercise([press, squat], current, 0)).toBeNull()
  })

  it('enters a pair at the member with the fewest logged', () => {
    const current = {
      sessionId: 'w1-b',
      sets: {
        [exerciseKey(press)]: [logged(45, 8), logged(45, 8), logged(45, 8)],
        [exerciseKey(hinge)]: [logged(20, 12)],
      },
    }
    expect(nextExercise([press, hinge, bridge], current, 0)).toBe(2)
  })

  it('enters a pair at the earlier member when they are level', () => {
    expect(nextExercise([press, hinge, bridge], { sessionId: 'w1-b', sets: {} }, 0)).toBe(1)
  })
})

describe('latest', () => {
  it('is null when nothing is logged', () => {
    expect(latest([press, squat, flye], { sessionId: 'w1-a', sets: {} })).toBeNull()
  })

  it('is the position of the exercise with the most recently logged set', () => {
    const current = {
      sessionId: 'w1-a',
      sets: {
        [exerciseKey(press)]: [logged(45, 8, 100)],
        [exerciseKey(squat)]: [logged(60, 4, 300)],
        [exerciseKey(flye)]: [logged(30, 5, 500)],
      },
    }
    expect(latest([press, squat, flye], current)).toBe(2)
  })

  it('judges by when sets were logged, not by position', () => {
    const current = {
      sessionId: 'w1-a',
      sets: {
        [exerciseKey(press)]: [logged(45, 8, 900)],
        [exerciseKey(squat)]: [logged(60, 4, 200)],
      },
    }
    expect(latest([press, squat], current)).toBe(0)
  })
})

describe('readWeight', () => {
  it('reads a point or comma decimal, with spaces', () => {
    expect(readWeight('47.5')).toBe(47.5)
    expect(readWeight('47,5')).toBe(47.5)
    expect(readWeight(' 45 ')).toBe(45)
  })

  it('accepts 0 for bodyweight and 999 as the top', () => {
    expect(readWeight('0')).toBe(0)
    expect(readWeight('999')).toBe(999)
  })

  it('rounds to 2 decimals', () => {
    expect(readWeight('47.123')).toBe(47.12)
  })

  it('is null for text, blanks, negatives, too big and exponents', () => {
    for (const text of ['', 'abc', '-5', '1000', '1e3']) {
      expect(readWeight(text), text).toBeNull()
    }
  })
})

describe('readReps', () => {
  it('reads a whole number', () => {
    expect(readReps('8')).toBe(8)
  })

  it('accepts 1 and 100 at the ends', () => {
    expect(readReps('1')).toBe(1)
    expect(readReps('100')).toBe(100)
  })

  it('is null for blanks, zero, decimals, too big and text', () => {
    for (const text of ['', '0', '8.5', '101', 'abc']) {
      expect(readReps(text), text).toBeNull()
    }
  })
})

describe('input is never mutated', () => {
  it('runs every function on frozen input without changing it', () => {
    const frozenPress = deepFreeze(structuredClone(press))
    const frozenBridge = deepFreeze(structuredClone(bridge))
    const frozenLog = deepFreeze(logWith(hinge, [logged(20, 12, 1)]))
    const frozenLast = deepFreeze([logged(45, 10, 1), logged(45, 9, 2)])
    const frozenNow = deepFreeze([logged(45, 10, 3)])
    const before = JSON.stringify([frozenPress, frozenBridge, frozenLog, frozenLast, frozenNow])

    addSet(frozenLog, frozenBridge, logged(20, 8, 2))
    removeLast(frozenLog, frozenBridge)
    setsOf(frozenLog, frozenBridge)
    lastTime([frozenLog], 'w2-a', frozenBridge)
    suggest(frozenPress, frozenNow, frozenLast)
    afterLog([frozenPress, frozenBridge], frozenLog, 1)
    nextExercise([frozenPress, frozenBridge], frozenLog, 0)
    latest([frozenPress, frozenBridge], frozenLog)

    expect(JSON.stringify([frozenPress, frozenBridge, frozenLog, frozenLast, frozenNow])).toBe(before)
  })
})
