// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

const css = readFileSync(join(import.meta.dirname, 'theme.css'), 'utf8')

/** The colors set in the block that starts with this line */
function colors(start: string) {
  const block = css.slice(css.indexOf(`${start} {`)).split('}')[0]
  return Object.fromEntries(
    [...block.matchAll(/--color-([a-z-]+): (#[0-9a-f]{6});/g)].map(([, name, hex]) => [name, hex]),
  )
}

const light = colors('@theme static')
const dark = { ...light, ...colors(":root[data-theme='dark']") }

/** WCAG's contrast ratio between two colors */
function contrast(first: string, second: string) {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((at) => {
      const channel = parseInt(hex.slice(at, at + 2), 16) / 255
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [low, high] = [luminance(first), luminance(second)].sort((a, b) => a - b)
  return (high + 0.05) / (low + 0.05)
}

const TEXT = ['ink', 'muted', 'green-text', 'cerulean-text', 'raspberry-text']

describe('dark mode contrast', () => {
  const pairs = [
    ...TEXT.flatMap((text) => ['panel', 'page'].map((surface) => [text, surface])),
    ...['popover', 'highlight', 'hover'].map((surface) => ['ink', surface]),
    ...['ink', 'muted'].map((text) => [text, 'raised']),
    ['on-selected', 'selected'],
  ]

  test.each(pairs)('%s can be read on %s', (text, surface) => {
    expect(contrast(dark[text], dark[surface])).toBeGreaterThanOrEqual(4.9)
  })
})

test('light mode has the colors it had before dark mode', () => {
  expect(light).toMatchObject({
    page: '#f0f4f5',
    panel: '#ffffff',
    popover: '#ffffff',
    highlight: '#f0f4f5',
    hover: '#cdd8db',
    ink: '#073b4c',
    muted: '#4a6b78',
    selected: '#073b4c',
    'on-selected': '#ffffff',
    won: '#073b4c',
    lost: '#cdd8db',
    'green-text': '#04785a',
    'cerulean-text': '#0d6e8e',
    'raspberry-text': '#c2214b',
    grid: '#dce5e7',
    axis: '#cdd8db',
  })
})

const components = readdirSync(import.meta.dirname, { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.tsx?$/.test(file) && !/\.test(-helpers)?\.|testDeals/.test(file))
  .map((file) => ({ file, text: readFileSync(join(import.meta.dirname, file), 'utf8') }))

/** Each line of a component that matches, with its file */
const lines = (wanted: RegExp) =>
  components.flatMap(({ file, text }) =>
    text
      .split('\n')
      .filter((line) => wanted.test(line))
      .map((line) => `${file}: ${line.trim()}`),
  )

test('components take their colors from the tokens', () => {
  expect(lines(/\bbg-white\b|\bfill-white\b|(fill|background): 'white'/)).toEqual([])
  expect(lines(/#[0-9a-fA-F]{3,8}\b/)).toEqual([])
  expect(lines(/(^|[\s'"`])dark:/)).toEqual([])
  // Midnight is only for text on a bright fill, which stays bright in both modes
  expect(
    lines(/\btext-midnight\b/).filter((line) => !/bg-(green|marigold|coral)\b/.test(line)),
  ).toEqual([])
})
