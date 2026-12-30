import { expect, test } from 'vitest'
import { formatClock, secondsLeft } from './clock'

test('counts from the end time, even after a long gap', () => {
  expect(secondsLeft(150_000, 0)).toBe(150)
  expect(secondsLeft(150_000, 149_001)).toBe(1)
  expect(secondsLeft(150_000, 900_000)).toBe(0)
})

test('formats minutes and seconds', () => {
  expect(formatClock(150)).toBe('2:30')
  expect(formatClock(5)).toBe('0:05')
})
