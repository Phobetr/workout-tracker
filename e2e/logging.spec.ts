import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { finishNext, finishWorkout, goToExercise, loadSample, logSet, sample, startLift, tapUntil } from './helpers'

const fillKg = (page: Page, value: string) => page.getByLabel('kg', { exact: true }).fill(value)
const fillReps = (page: Page, value: string) => page.getByLabel('reps', { exact: true }).fill(value)
const logButton = (page: Page, set: number) => page.getByRole('button', { name: `Log set ${set}`, exact: true })
const setItem = (page: Page, set: number) => page.getByRole('listitem').filter({ hasText: new RegExp(`^Set ${set}`) })
const heading = (page: Page, name: string) => page.getByRole('heading', { name, level: 1 })

test('logs three sets of the first exercise and then moves to the next', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await startLift(page)
  await fillKg(page, '45')
  await page.getByRole('button', { name: 'More kg' }).click()
  await page.getByRole('button', { name: 'Less kg' }).click()
  await expect(page.getByLabel('kg', { exact: true })).toHaveValue('45')

  for (const set of [1, 2, 3]) await logSet(page, set)
  await expect(setItem(page, 1)).toContainText('45 kg × 8')
  await tapUntil(page.getByRole('button', { name: 'Next: Sample squat' }), heading(page, 'Sample squat'))
})

test('week 2 shows last time and logs set 1 with one tap', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await startLift(page)
  await fillKg(page, '45')
  await logSet(page, 1)
  await finishWorkout(page)
  await finishNext(page)
  await finishNext(page)

  await expect(page.getByText('Week 2 of 2, Sample block')).toBeVisible()
  await startLift(page)
  await expect(page.getByText('Last: 45 kg × 8')).toBeVisible()
  await logButton(page, 1).click()
  await expect(setItem(page, 1)).toContainText('45 kg × 8')
})

test('undo removes only the last set and puts its numbers back', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await startLift(page)
  await fillKg(page, '47.5')
  await logSet(page, 1)
  await fillKg(page, '50')
  await fillReps(page, '9')
  await logSet(page, 2)

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(logButton(page, 2)).toBeVisible()
  await expect(page.getByLabel('kg', { exact: true })).toHaveValue('50')
  await expect(page.getByLabel('reps', { exact: true })).toHaveValue('9')
  await expect(setItem(page, 1)).toContainText('47.5 kg × 8')
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(1)
})

test('a double-click on Log set 1 records one set', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await startLift(page)
  await fillKg(page, '45')
  await logButton(page, 1).dblclick()

  await expect(setItem(page, 1)).toContainText('45 kg × 8')
  await expect(logButton(page, 2)).toBeVisible()
})

test('a double-click on the last set does not also move to the next exercise', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await startLift(page)
  await fillKg(page, '45')
  await logSet(page, 1)
  await logSet(page, 2)
  // Retried because the first tries fall inside the 600 ms after set 2.
  await expect(async () => {
    await logButton(page, 3).dblclick({ timeout: 200 })
    await expect(setItem(page, 3)).toContainText('45 kg × 8', { timeout: 200 })
  }).toPass()
  await expect(page.getByRole('button', { name: 'Next: Sample squat' })).toBeVisible()
  await expect(heading(page, 'Sample press')).toBeVisible()
})

test('a pair alternates, and undo works across the pair', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await page.getByRole('button', { name: /^Session B/ }).click()
  await startLift(page)
  await goToExercise(page, 'Sample hinge')
  await fillKg(page, '20')
  await fillReps(page, '12')
  await logSet(page, 1)

  await expect(heading(page, 'Sample bridge')).toBeVisible()
  await expect(page.getByText('Sample hinge: 20 kg × 12')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(1)

  await fillKg(page, '20')
  await logSet(page, 1)
  await expect(heading(page, 'Sample hinge')).toBeVisible()
  await expect(logButton(page, 2)).toBeVisible()

  // A double tap must not remove Sample hinge's set as well.
  await page.getByRole('button', { name: 'Undo' }).dblclick()
  await expect(heading(page, 'Sample bridge')).toBeVisible()
  await expect(page.getByText('Sample hinge: 20 kg × 12')).toBeVisible()
  await expect(page.getByLabel('kg', { exact: true })).toHaveValue('20')
  await expect(page.getByLabel('reps', { exact: true })).toHaveValue('8')
  await expect(logButton(page, 1)).toBeVisible()
})

test('a workout reopens on the same exercise with all its sets', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await startLift(page)
  await fillKg(page, '45')
  await logSet(page, 1)
  await logSet(page, 2)
  await goToExercise(page, 'Sample squat')
  await fillKg(page, '60')
  await logSet(page, 1)

  await page.close()
  const reopened = await page.context().newPage()
  await reopened.goto('/')
  await expect(heading(reopened, 'Sample squat')).toBeVisible()
  await expect(setItem(reopened, 1)).toContainText('60 kg × 4')

  await goToExercise(reopened, 'Sample press')
  await expect(setItem(reopened, 1)).toContainText('45 kg × 8')
  await expect(setItem(reopened, 2)).toContainText('45 kg × 8')
})

test('finishing early keeps the sets when the session is brought back', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await startLift(page)
  await fillKg(page, '45')
  await logSet(page, 1)
  await finishWorkout(page)

  await page.getByRole('button', { name: 'Undo' }).click()
  await page.getByRole('button', { name: 'Carry on' }).click()
  await expect(setItem(page, 1)).toContainText('45 kg × 8')
  await expect(logButton(page, 2)).toBeVisible()
})

test('a blank or bad weight and bad reps are refused and nothing is logged', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await startLift(page)

  await logButton(page, 1).click()
  await expect(page.getByRole('alert')).toContainText('Enter a weight first. Use 0 for bodyweight.')
  await expect(logButton(page, 1)).toBeVisible()

  await fillKg(page, 'abc')
  await logButton(page, 1).click()
  await fillKg(page, '45')
  await fillReps(page, '0')
  await logButton(page, 1).click()
  await expect(logButton(page, 1)).toBeVisible()
  await expect(page.getByText('×')).toHaveCount(0)

  // Refusals must not block a good set.
  await fillReps(page, '8')
  await logSet(page, 1)
  await expect(setItem(page, 1)).toContainText('45 kg × 8')
})

test('a failed save shows an alert and logs nothing until it works', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await startLift(page)
  await page.evaluate(() => {
    const window_ = window as unknown as { savedPut?: unknown }
    window_.savedPut = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function () {
      throw new DOMException('Storage full', 'QuotaExceededError')
    }
  })

  await fillKg(page, '45')
  await logButton(page, 1).click()
  await expect(page.getByRole('alert')).toContainText("Your phone couldn't save that. Free up some space and try again.")
  await expect(logButton(page, 1)).toBeVisible()
  await expect(page.getByLabel('kg', { exact: true })).toHaveValue('45')
  await expect(page.getByLabel('reps', { exact: true })).toHaveValue('8')

  await page.evaluate(() => {
    const window_ = window as unknown as { savedPut: typeof IDBObjectStore.prototype.put }
    IDBObjectStore.prototype.put = window_.savedPut
  })
  await logSet(page, 1)
  await expect(setItem(page, 1)).toContainText('45 kg × 8')

  await page.reload()
  await expect(setItem(page, 1)).toContainText('45 kg × 8')
  await expect(page.getByRole('listitem').filter({ hasText: '×' })).toHaveCount(1)
})

test('a programme saved by the first version opens and logs a set', async ({ page }) => {
  const programme = JSON.parse(readFileSync(sample, 'utf8'))
  const progress = { statuses: { 'w1-a': 'done' }, chosenId: null, lastId: 'w1-a' }

  // Write the first version's database on the same origin, before the app runs.
  await page.goto('/manifest.webmanifest')
  await page.evaluate(
    ({ programme, progress }) =>
      new Promise<void>((done, fail) => {
        const request = indexedDB.open('workout-tracker', 1)
        request.onupgradeneeded = () => request.result.createObjectStore('kv')
        request.onerror = () => fail(request.error)
        request.onsuccess = () => {
          const db = request.result
          const tx = db.transaction('kv', 'readwrite')
          tx.objectStore('kv').put(programme, 'programme')
          tx.objectStore('kv').put(progress, 'progress')
          tx.oncomplete = () => {
            db.close()
            done()
          }
          tx.onerror = () => fail(tx.error)
        }
      }),
    { programme, progress },
  )

  await page.goto('/')
  await expect(heading(page, 'Sample run')).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Session A' })).toContainText('Done')

  await page.getByRole('button', { name: /^Session B/ }).click()
  await startLift(page)
  await fillKg(page, '30')
  await logSet(page, 1)
  await page.reload()
  await expect(heading(page, 'Sample row')).toBeVisible()
  await expect(setItem(page, 1)).toContainText('30 kg × 8')
})
