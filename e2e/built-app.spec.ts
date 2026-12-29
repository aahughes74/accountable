// The built app, served by the backend the way npm start and Render run it (G12).
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  expect,
  freePort,
  PASSWORD,
  PUBLISHABLE_KEY,
  python,
  root,
  SAM,
  start,
  stop,
  test,
  vite,
  waitFor,
} from './fixtures'

test.use({ signedInAs: null })

test('serves its own pages, and a refreshed record link', async ({ app, page }) => {
  test.setTimeout(120_000)
  const folder = mkdtempSync(join(tmpdir(), 'accountable-built-'))
  const dist = join(folder, 'dist')
  execFileSync(process.execPath, [vite, 'build', 'frontend', '--outDir', dist], {
    cwd: root,
    env: { ...process.env, SUPABASE_URL: app.auth, SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY },
  })
  const port = String(await freePort())
  const url = `http://127.0.0.1:${port}`
  const server = start(
    python,
    ['-m', 'uvicorn', '--factory', 'accountable.main:create_built_app', '--port', port],
    {
      ACCOUNTABLE_DATABASE_URL: `sqlite:///${join(folder, 'test.db').replaceAll('\\', '/')}`,
      ACCOUNTABLE_DIST: dist,
      SUPABASE_URL: app.auth,
    },
  )
  try {
    await waitFor(`${url}/api/health`, server)
    await page.goto(`${url}/organizations`)
    await page.getByLabel('Email').fill(SAM)
    await page.getByLabel('Password').fill(PASSWORD)
    await page.getByRole('button', { name: 'Sign in' }).click()

    await page.getByRole('link', { name: 'Northwind Foods' }).click()
    const heading = page.getByRole('heading', { level: 1, name: 'Northwind Foods' })
    await expect(heading).toBeVisible()
    await page.reload()
    await expect(heading).toBeVisible()
    await expect(page.getByText('Added by Sample data')).toBeVisible()
  } finally {
    await stop(server.child)
    rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  }
})
