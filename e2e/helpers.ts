import { resolve } from 'node:path'
import { expect, type Locator, type Page } from '@playwright/test'

export const sample = resolve('e2e/fixtures/sample-programme.json')

export async function loadSample(page: Page) {
  await page.getByLabel('Load programme file').setInputFiles(sample)
  await expect(page.getByText('Week 1 of 2, Sample block')).toBeVisible()
}

/** Opens the lift from Today (Start workout or Carry on). */
export async function startLift(page: Page) {
  await page.getByRole('button', { name: /^(Start workout|Carry on)$/ }).click()
  await expect(page.getByRole('button', { name: 'All exercises' })).toBeVisible()
}

/** Finishes the next session from Today: a lift through All exercises, a run with Mark as done. */
export async function finishNext(page: Page) {
  const lift = page.getByRole('button', { name: /^(Start workout|Carry on)$/ })
  const run = page.getByRole('button', { name: 'View session' })
  await expect(lift.or(run)).toBeVisible()
  if (await lift.isVisible()) {
    await lift.click()
    await finishWorkout(page)
  } else {
    await run.click()
    await page.getByRole('button', { name: 'Mark as done' }).click()
  }
}

/** Finishes the lift on screen, from All exercises. Finishing early is allowed. */
export async function finishWorkout(page: Page) {
  await page.getByRole('button', { name: 'All exercises' }).click()
  await page.getByRole('button', { name: 'Finish workout' }).click()
}

/** Marks every lift and run session of week 1 done, in order. */
export async function finishWeekOne(page: Page) {
  for (let i = 0; i < 3; i++) await finishNext(page)
}

/** Opens an exercise from All exercises, then shows it. */
export async function goToExercise(page: Page, name: string) {
  await page.getByRole('button', { name: 'All exercises' }).click()
  await page.getByRole('button', { name: new RegExp(name) }).click()
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
}

/**
 * Logs set `set` of the exercise on screen. The main button ignores taps for 600 ms after the
 * last one, so this retries the tap, but only until the exercise or the button changes. In a pair,
 * the other exercise may also say "Log set N".
 */
export async function logSet(page: Page, set: number) {
  const main = page.getByRole('button', { name: `Log set ${set}`, exact: true })
  await expect(main).toBeVisible()
  const showing = async () =>
    `${await page.getByRole('heading', { level: 1 }).innerText()}, ${await page.locator('.dock .go').innerText()}`
  const before = await showing()
  await expect(async () => {
    if ((await showing()) === before) await main.click()
    await expect.poll(showing, { timeout: 200, intervals: [20] }).not.toBe(before)
  }).toPass()
}

/** Taps a main button that may have been ignored (600 ms rule), until `done` shows. Only taps while it is still there. */
export async function tapUntil(button: Locator, done: Locator) {
  await expect(async () => {
    if (await button.isVisible()) await button.click()
    await expect(done).toBeVisible({ timeout: 100 })
  }).toPass()
}
