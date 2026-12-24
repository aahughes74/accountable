import { expect, seed, test } from './fixtures'

test('the seed command brings back the sample data while the app is running', async ({
  page,
  app,
}) => {
  const organizations = async () => (await page.request.get('/api/organizations')).json()
  await page.request.post('/api/organizations', { data: { name: 'Added by hand' } })
  expect(await organizations()).toContainEqual(expect.objectContaining({ name: 'Added by hand' }))

  seed(app)

  const after = await organizations()
  expect(after).toHaveLength(24)
  expect(after).not.toContainEqual(expect.objectContaining({ name: 'Added by hand' }))
})
