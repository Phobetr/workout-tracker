import type { Exercise, Range, Session } from './programme'

/** "1 set", "3 sets". */
export function count(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

function span({ min, max }: Range): string {
  return min === max ? `${min}` : `${min} to ${max}`
}

function reps(range: Range): string {
  return `${span(range)} ${range.max === 1 ? 'rep' : 'reps'}`
}

export function summary(session: Session): string {
  if (session.kind === 'run') return `${session.distanceKm} km, easy pace`
  if (session.kind === 'rest') return ''
  const sets = session.exercises.reduce((total, e) => total + e.sets, 0)
  return `${count(session.exercises.length, 'exercise')}, ${count(sets, 'set')}`
}

export function targetLine({ sets, target }: Exercise): string {
  const total = count(sets, 'set')
  switch (target.type) {
    case 'range':
      return `${total} of ${reps(target)}${target.extra ? ` + ${reps(target.extra)}` : ''}`
    case 'fixed': {
      const first = target.reps[0]!
      return target.reps.every((n) => n === first)
        ? `${total} of ${reps({ min: first, max: first })}`
        : `${total}: ${target.reps.join(', ')} reps`
    }
    case 'dropset':
      return `${total} of ${target.parts.join(' + ')} or more reps`
  }
}

export function effortLine({ repsLeft: { early, last } }: Exercise): string {
  const left = (range: Range) => (range.max === 0 ? 'go to failure' : `${reps(range)} left`)
  const first = early.max === 0 ? 'Go to failure.' : `Stop with ${left(early)}.`
  const same = early.min === last.min && early.max === last.max
  return same ? first : `${first} Last set: ${left(last)}.`
}

export function restLine({ rest }: Exercise): string | null {
  if (!rest) return null
  if (rest.max <= 60) return `Rest ${span(rest)} sec`
  const minutes = (seconds: number) => Number((seconds / 60).toFixed(2))
  return `Rest ${span({ min: minutes(rest.min), max: minutes(rest.max) })} min`
}

export function warmUpLine({ warmUpSets }: Exercise): string | null {
  const sets = warmUpSets.trim()
  if (sets === '' || sets === '0') return null
  return `Warm-up sets: ${sets.replace(/\s*[-–]\s*/, ' to ')}`
}

/** Neighbours with the same pair letter are alternated. */
export function pairLine(exercises: Exercise[], index: number): string | null {
  const pair = exercises[index]?.pair
  if (!pair) return null
  let start = index
  let end = index
  while (exercises[start - 1]?.pair === pair) start--
  while (exercises[end + 1]?.pair === pair) end++
  const others = exercises.slice(start, end + 1).filter((_, i) => start + i !== index)
  return others.length ? `Alternate with ${others.map((e) => e.name).join(' and ')}` : null
}
