import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname } from 'node:path'
import { expect, test } from '@playwright/test'

test('saves a tap, fits the screen and counts down', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Save a tap' }).click()
  await page.reload()
  await expect(page.locator('dl div', { hasText: 'Saved taps' }).locator('dd')).toHaveText('1')
  await page.getByRole('button', { name: /Start/ }).click()
  await expect(page.getByRole('timer')).toHaveText(/0:5\d/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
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
    await expect(page.locator('dl div', { hasText: 'offline' }).locator('dd')).toHaveText('Yes')
    // The first load isn't controlled by the offline script until it has taken over.
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
    stop()
    await expect(fetch(url)).rejects.toThrow()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Setup test' })).toBeVisible()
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
