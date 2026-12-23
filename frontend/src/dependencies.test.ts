// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import manifest from '../package.json'

const source = readdirSync(import.meta.dirname, { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.(tsx?|css)$/.test(file))
  .map((file) => readFileSync(join(import.meta.dirname, file), 'utf8'))
  .join('\n')

test('every installed library is imported somewhere', () => {
  const unused = Object.keys(manifest.dependencies).filter(
    (name) => !new RegExp(`(from|import) ['"]${name}['"/]`).test(source),
  )
  expect(unused).toEqual([])
})
