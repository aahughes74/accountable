// Runs every check, even after one fails, and fails if any failed. --quick leaves out the
// browser tests (end-to-end and speed).
import { execSync } from 'node:child_process'

const quick = process.argv.includes('--quick')

// The checks never use the team's database or sign-in, even if the settings are in the shell
for (const name of ['DATABASE_URL', 'SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY']) {
  delete process.env[name]
}

const checks = [
  ['Prettier', 'prettier --check frontend e2e scripts eslint.config.js playwright.config.ts'],
  ['ruff format', 'uv run ruff format --check backend'],
  ['ESLint', 'eslint . --max-warnings 0'],
  ['ruff check', 'uv run ruff check backend'],
  ['tsc (frontend)', 'tsc -p frontend/tsconfig.json'],
  ['tsc (end-to-end)', 'tsc -p tsconfig.json'],
  ['ty', 'uv run ty check backend'],
  ['gitleaks', 'node scripts/gitleaks.mjs'],
  ...(quick
    ? [
        ['Frontend unit tests', 'npm run test:frontend'],
        ['Backend unit tests', 'npm run test:backend'],
      ]
    : [['npm test', 'npm test']]),
]

const failed = []
for (const [name, command] of checks) {
  console.log(`\n=== ${name} ===`)
  try {
    execSync(command, { stdio: 'inherit' })
  } catch {
    failed.push(name)
  }
}

console.log('\n=== Summary ===')
for (const [name] of checks) console.log(`${failed.includes(name) ? 'FAIL' : 'ok  '}  ${name}`)
process.exit(failed.length ? 1 : 0)
