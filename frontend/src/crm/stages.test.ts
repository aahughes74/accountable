// @vitest-environment node
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { STAGES } from './stages'

test("stages and probabilities match the backend's", () => {
  const python = readFileSync(
    new URL('../../../backend/accountable/crm/stages.py', import.meta.url),
    'utf8',
  )
  const block = python.match(/PROBABILITY[^{]*\{([^}]*)\}/)![1]
  const backend = [...block.matchAll(/"(\w+)": (\d+)/g)].map(([, id, value]) => [id, Number(value)])

  expect(STAGES.map((stage) => [stage.id, stage.probability])).toEqual(backend)
})
