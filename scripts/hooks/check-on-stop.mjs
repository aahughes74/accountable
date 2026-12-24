// Claude Code Stop hook: runs the quick check when the agent finishes a turn. Exit code 2 sends
// what is on stderr back to the agent to fix.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const LIMIT = 3000

// The end of each failed check's output, or of everything if the check never got that far
function failures(output) {
  const [, ...parts] = output.split(/^=== (.+) ===\r?$/m)
  const sections = new Map()
  for (let i = 0; i < parts.length; i += 2) sections.set(parts[i], parts[i + 1].trim())
  const failed = [...(sections.get('Summary') ?? '').matchAll(/^FAIL {2}(.+?)\r?$/gm)]
  if (!failed.length) return output.slice(-LIMIT)
  return failed
    .map(([, name]) => `=== ${name} ===\n${sections.get(name).slice(-LIMIT)}`)
    .join('\n\n')
}

// Set when the agent is already carrying on because of this hook. Letting it stop prevents a loop
if (!JSON.parse(readFileSync(0, 'utf8')).stop_hook_active) {
  const result = spawnSync('npm run check:quick 2>&1', {
    cwd: join(import.meta.dirname, '..', '..'),
    env: { ...process.env, NO_COLOR: '1' },
    shell: true,
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
  })
  if (result.status !== 0) {
    console.error(`npm run check:quick failed. Fix this:\n\n${failures(result.stdout ?? '')}`)
    process.exitCode = 2
  }
}
