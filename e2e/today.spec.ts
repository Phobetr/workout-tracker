import { resolve } from 'node:path'
import { expect, test, type Page } from '@playwright/test'

const sample = resolve('e2e/fixtures/sample-programme.json')
const damaged = { name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"workout-programme","version":1,"weeks":[]}') }
const notAProgramme = { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }

async function loadSample(page: Page) {
  await page.getByLabel('Load programme file').setInputFiles(sample)
  await expect(page.getByText('Week 1 of 2, Sample block')).toBeVisible()
}

/** Opens the next session and marks it done, from Today. */
async function finishNext(page: Page) {
  await page.getByRole('button', { name: 'View session' }).click()
  await page.getByRole('button', { name: 'Mark as done' }).click()
}

/** Marks every lift and run session done, in order. */
async function finishWeekOne(page: Page) {
  for (let i = 0; i < 3; i++) await finishNext(page)
}

test('shows the start screen with no programme', async ({ page }) => {
  await page.goto('/')
  const title = page.getByRole('heading', { name: 'Workout tracker', level: 1 })
  await expect(title).toBeFocused()
  await expect(title).toHaveCSS('outline-style', 'none')
})

test('loads and shows Today', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await expect(page.getByRole('heading', { name: 'Session A', level: 1 })).toBeVisible()
  await expect(page.getByText('3 exercises, 9 sets')).toBeVisible()
  await finishNext(page)
  await expect(page.getByText('3 km, easy pace')).toBeVisible()
})

test('session screen shows the sets, rest, swaps and pairing', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await page.getByRole('button', { name: 'View session' }).click()

  await expect(page.getByRole('button', { name: 'Back' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Session A', level: 1 })).toBeVisible()
  for (const exercise of ['Sample press', 'Sample squat', 'Sample flye']) {
    await expect(page.getByRole('heading', { name: exercise, level: 2 })).toBeVisible()
  }
  await expect(page.getByText('3 sets of 8 to 10 reps')).toBeVisible()
  await expect(page.getByText('3 sets: 4, 6, 8 reps')).toBeVisible()
  await expect(page.getByText('3 sets of 5 + 4 + 3 or more reps')).toBeVisible()
  await expect(page.getByText('Stop with 1 to 2 reps left. Last set: go to failure.').first()).toBeVisible()
  await expect(page.getByText('Rest 1 to 2 min').first()).toBeVisible()
  await expect(page.getByText('Warm-up sets: 1 to 2')).toHaveCount(3)
  await expect(page.getByText('Swaps: Sample swap one, Sample swap two')).toHaveCount(3)
  await expect(page.getByRole('button', { name: 'Mark as done' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Skip session' })).toBeVisible()

  await page.getByRole('button', { name: 'Back' }).click()
  await page.getByRole('button', { name: /^Session B/ }).click()
  await page.getByRole('button', { name: 'View session' }).click()
  await expect(page.getByText('Alternate with Sample bridge')).toBeVisible()
})

test('marking a session done moves on and persists after reload', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await finishNext(page)

  await expect(page.getByRole('status')).toHaveText('Session A done')
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Sample run', level: 1 })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Sample run', level: 1 })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Session A' })).toContainText('Done')
})

test('doing Session B first leaves Session A to do', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await page.getByRole('button', { name: /^Session B/ }).click()
  await expect(page.getByRole('heading', { name: 'Session B', level: 1 })).toBeVisible()
  await finishNext(page)

  await expect(page.getByRole('heading', { name: 'Session A', level: 1 })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Session A' })).toContainText('Next')
  await expect(page.getByRole('listitem').filter({ hasText: 'Session B' })).toContainText('Done')
})

test('skipping a session and tapping it again brings it back', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await page.getByRole('button', { name: 'View session' }).click()
  await page.getByRole('button', { name: 'Skip session' }).click()

  await expect(page.getByRole('status')).toHaveText('Session A skipped')
  await expect(page.getByRole('listitem').filter({ hasText: 'Session A' })).toContainText('Skipped')

  await page.getByRole('button', { name: /^Session A/ }).click()
  await expect(page.getByRole('heading', { name: 'Session A', level: 1 })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Session A' })).toContainText('Next')
})

test('undo makes the last finished session next again', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await finishNext(page)
  await page.getByRole('button', { name: 'Undo' }).click()

  await expect(page.getByRole('heading', { name: 'Session A', level: 1 })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Session A' })).toContainText('Next')
})

test('a double-click on Mark as done marks only one session', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await page.getByRole('button', { name: 'View session' }).click()
  await page.getByRole('button', { name: 'Mark as done' }).dblclick()

  await expect(page.getByRole('heading', { name: 'Sample run', level: 1 })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Session A' })).toContainText('Done')
  await expect(page.getByRole('listitem').filter({ hasText: 'Session B' })).not.toContainText('Done')
  await expect(page.getByRole('listitem').filter({ hasText: 'Sample run' })).toContainText('Next')
})

test('week 2 shows its note and its sets for Sample press', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await finishWeekOne(page)

  await expect(page.getByText('Week 2 of 2, Sample block')).toBeVisible()
  await expect(page.getByText('A made-up lighter week.')).toBeVisible()
  await page.getByRole('button', { name: 'View session' }).click()
  await expect(page.getByText('2 sets of 8 to 10 reps')).toBeVisible()
})

test('a damaged file on first load shows an alert', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Load programme file').setInputFiles(damaged)

  await expect(page.getByRole('alert')).toContainText('This file is damaged')
  await expect(page.getByRole('heading', { name: 'Workout tracker', level: 1 })).toBeVisible()
})

test('a wrong file in Settings shows an alert and leaves progress unchanged', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await finishNext(page)
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByLabel('Replace programme file').setInputFiles(notAProgramme)

  await expect(page.getByRole('alert')).toContainText("This isn't a workout programme file.")
  await page.getByRole('button', { name: 'Today' }).click()
  await expect(page.getByRole('heading', { name: 'Sample run', level: 1 })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Session A' })).toContainText('Done')
  await expect(page.getByText('Week 1 of 2, Sample block')).toBeVisible()
})

test('replacing with the same file keeps progress', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  await finishNext(page)
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByLabel('Replace programme file').setInputFiles(sample)

  await expect(page.getByRole('status')).toHaveText('Programme loaded.')
  await page.getByRole('button', { name: 'Today' }).click()
  await expect(page.getByRole('heading', { name: 'Sample run', level: 1 })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Session A' })).toContainText('Done')
})

test('finishing every session shows Programme finished', async ({ page }) => {
  await page.goto('/')
  await loadSample(page)
  for (let i = 0; i < 6; i++) await finishNext(page)

  await expect(page.getByRole('heading', { name: 'Programme finished', level: 1 })).toBeVisible()
})

for (const [name, viewport, colorScheme] of [
  ['430x932', { width: 430, height: 932 }, 'light'],
  ['390x844', { width: 390, height: 844 }, 'light'],
  ['390x844 dark', { width: 390, height: 844 }, 'dark'],
] as const) {
  test(`layout fits at ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.emulateMedia({ colorScheme })
    await page.goto('/')
    await loadSample(page)

    const checkLayout = async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await page.locator('main').evaluate((main) => (main.scrollTop = main.scrollHeight))
      expect(await page.evaluate(() => document.documentElement.scrollTop)).toBe(0)
      expect((await page.locator('header').boundingBox())?.y).toBe(0)
      const heights = await page.locator('button:visible').evaluateAll((buttons) =>
        buttons.map((button) => button.getBoundingClientRect().height),
      )
      expect(heights.length).toBeGreaterThan(0)
      for (const height of heights) expect(height).toBeGreaterThanOrEqual(44)
    }

    await checkLayout()
    await page.getByRole('button', { name: 'View session' }).click()
    await checkLayout()
  })
}
