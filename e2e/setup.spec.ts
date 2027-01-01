import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import { finishNext, finishWorkout, logSet, startLift, tapUntil } from './helpers'

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
}

test('opens with the server switched off', async ({ page }) => {
  // Own server under a subfolder, like GitHub Pages. Stopping it is a true offline test.
  const server = createServer(async (request, response) => {
    const file = request.url!.replace('/workout-tracker/', '') || 'index.html'
    try {
      const body = await readFile(`dist/${file}`)
      response.setHeader('Content-Type', TYPES[extname(file)] ?? 'text/plain').end(body)
    } catch {
      response.writeHead(404).end()
    }
  })
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve))
  const url = `http://localhost:${(server.address() as AddressInfo).port}/workout-tracker/`
  const stop = () => {
    server.close()
    server.closeAllConnections()
  }
  try {
    await page.goto(url)
    // The first load isn't controlled by the offline script until it has taken over.
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
    await page.getByLabel('Load programme file').setInputFiles(resolve('e2e/fixtures/sample-programme.json'))
    await finishNext(page)
    stop()
    await expect(fetch(url)).rejects.toThrow()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Sample run', level: 1 })).toBeVisible()

    // A whole lift session offline: Sample row, then the pair Sample hinge and Sample bridge.
    await page.getByRole('button', { name: /^Session B/ }).click()
    await startLift(page)
    await page.getByLabel('kg', { exact: true }).fill('30')
    for (const set of [1, 2, 3]) await logSet(page, set)
    await tapUntil(page.getByRole('button', { name: 'Next: Sample hinge' }), page.getByRole('heading', { name: 'Sample hinge', level: 1 }))
    await page.getByLabel('kg', { exact: true }).fill('20')
    await logSet(page, 1)
    await expect(page.getByRole('heading', { name: 'Sample bridge', level: 1 })).toBeVisible()
    await page.getByLabel('kg', { exact: true }).fill('20')
    await logSet(page, 1)
    await logSet(page, 2)
    await expect(page.getByRole('heading', { name: 'Sample bridge', level: 1 })).toBeVisible()
    await logSet(page, 2)
    await finishWorkout(page)
    await expect(page.getByRole('heading', { name: 'Sample run', level: 1 })).toBeVisible()

    await page.reload()
    await expect(page.getByRole('listitem').filter({ hasText: 'Session B' })).toContainText('Done')
  } finally {
    stop()
  }
})

test('cannot send data to another site', async ({ page }) => {
  let reached = false
  await page.route('https://example.com/**', (route) => {
    reached = true
    return route.fulfill({ body: 'ok', headers: { 'Access-Control-Allow-Origin': '*' } })
  })
  await page.goto('/')
  const blocked = page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        document.addEventListener('securitypolicyviolation', (e) => resolve(e.effectiveDirective))
        fetch('https://example.com/').catch(() => {})
      }),
  )
  expect(await blocked).toBe('connect-src')
  expect(reached).toBe(false)
})
