import { expect, test } from 'vitest'
import { funnelPaths } from './funnel'

/** The heights of the left and right ends of a stage's outline */
function ends(path: string) {
  const [, top] = path.match(/^M[\d.]+ ([\d.]+)/)!
  const [, right] = path.match(/ ([\d.]+)V/)!
  return [100 - 2 * Number(top), 100 - 2 * Number(right)]
}

test('each stage narrows from its own value to the next, and the last stays level', () => {
  const paths = funnelPaths([400, 200, 100], 300, 100)

  expect(paths.map(ends)).toEqual([
    [100, 50],
    [50, 25],
    [25, 25],
  ])
  expect(paths[0]).toMatch(/^M0 0C55 0 50 25 97 25V75/)
  expect(paths[2]).toContain(' 300 ')
})

test('with no value at any stage there is still a thin line', () => {
  expect(funnelPaths([0, 0], 200, 100).map(ends)).toEqual([
    [2, 2],
    [2, 2],
  ])
})
