import { execFileSync } from 'node:child_process'
import { expect, python, root, test } from './fixtures'

test('the seed command brings back the sample data while the app is running', async ({ page, app }) => {
  const organizations = async () => (await page.request.get('/api/organizations')).json()
  await page.request.post('/api/organizations', { data: { name: 'Added by hand' } })
  expect(await organizations()).toContainEqual(expect.objectContaining({ name: 'Added by hand' }))

  execFileSync(python, ['-m', 'accountable.seed'], {
    cwd: root,
    env: { ...process.env, ACCOUNTABLE_DATABASE_URL: `sqlite:///${app.database.replaceAll('\\', '/')}` },
  })

  const after = await organizations()
  expect(after).toHaveLength(24)
  expect(after).not.toContainEqual(expect.objectContaining({ name: 'Added by hand' }))
})
