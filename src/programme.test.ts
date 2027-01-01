import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseProgramme } from './programme'

const sampleText = readFileSync(resolve('e2e/fixtures/sample-programme.json'), 'utf8')
const freshSample = () => JSON.parse(sampleText)

const NOT_A_PROGRAMME = "This isn't a workout programme file."
const NEWER_VERSION = 'This file needs a newer version of the app.'

describe('parseProgramme', () => {
  it('parses the sample file unchanged', () => {
    expect(parseProgramme(sampleText)).toEqual({ ok: true, programme: freshSample() })
  })

  it('drops fields it does not know about', () => {
    const raw = freshSample()
    raw.extra = 'x'
    raw.weeks[0].extra = 1
    raw.weeks[0].sessions[0].extra = true
    raw.weeks[0].sessions[0].exercises[0].extra = { a: 1 }
    raw.weeks[0].sessions[0].exercises[0].target.colour = 'blue'

    const result = parseProgramme(JSON.stringify(raw))

    expect(result).toEqual({ ok: true, programme: freshSample() })
  })

  it.each([
    ['not JSON', '{not json'],
    ['null', 'null'],
    ['an array', '[]'],
    ['a plain string', '"text"'],
    ['empty text', ''],
    ['another format', JSON.stringify({ ...freshSample(), format: 'something-else' })],
  ])('rejects %s as not a programme file', (_, text) => {
    expect(parseProgramme(text)).toEqual({ ok: false, message: NOT_A_PROGRAMME })
  })

  it('rejects version 2 as needing a newer app', () => {
    const raw = { ...freshSample(), version: 2 }

    expect(parseProgramme(JSON.stringify(raw))).toEqual({ ok: false, message: NEWER_VERSION })
  })

  it.each<[string, (raw: any) => void]>([
    ['no weeks', (raw) => (raw.weeks = [])],
    ['empty sessions', (raw) => (raw.weeks[0].sessions = [])],
    ['no exercises', (raw) => (raw.weeks[0].sessions[0].exercises = [])],
    ['sets 0', (raw) => (raw.weeks[0].sessions[0].exercises[0].sets = 0)],
    ['sets 2.5', (raw) => (raw.weeks[0].sessions[0].exercises[0].sets = 2.5)],
    ['sets as text', (raw) => (raw.weeks[0].sessions[0].exercises[0].sets = '3')],
    ['range min above max', (raw) => (raw.weeks[0].sessions[0].exercises[0].target.min = 12)],
    ['fixed reps count differs from sets', (raw) => (raw.weeks[0].sessions[0].exercises[1].target.reps = [4, 6])],
    ['dropset with one part', (raw) => (raw.weeks[0].sessions[0].exercises[2].target.parts = [5])],
    ['missing exercise name', (raw) => delete raw.weeks[0].sessions[0].exercises[0].name],
    ['duplicate session id across weeks', (raw) => (raw.weeks[1].sessions[0].id = 'w1-a')],
    ['duplicate week number', (raw) => (raw.weeks[1].number = 1)],
    ['distanceKm 0', (raw) => (raw.weeks[0].sessions[1].distanceKm = 0)],
    ['unknown session kind', (raw) => (raw.weeks[0].sessions[0].kind = 'swim')],
    ['unknown target type', (raw) => (raw.weeks[0].sessions[0].exercises[0].target.type = 'circuit')],
    ['rest missing', (raw) => delete raw.weeks[0].sessions[0].exercises[0].rest],
  ])('rejects a file with %s as damaged', (_, damage) => {
    const raw = freshSample()
    damage(raw)

    const result = parseProgramme(JSON.stringify(raw))

    expect(result.ok).toBe(false)
    expect(result).toHaveProperty('message', expect.stringMatching(/^This file is damaged/))
  })

  it.each(['{}', '{"format":"workout-programme"}', '42', 'true', '   '])(
    'returns a result without throwing for %j',
    (text) => {
      expect(() => parseProgramme(text)).not.toThrow()
      expect(parseProgramme(text).ok).toBe(false)
    },
  )
})
