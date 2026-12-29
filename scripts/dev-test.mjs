// npm run dev:test: the app with a stand-in for Supabase and a temporary database of sample data,
// for checking it without anyone's real password. Nothing here touches Supabase.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const WEB = 5273
const API = 8273
const AUTH = 9273

const python = join('.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python')
const folder = mkdtempSync(join(tmpdir(), 'accountable-dev-test-'))
const env = {
  ...process.env,
  ACCOUNTABLE_DATABASE_URL: `sqlite:///${join(folder, 'test.db').replaceAll('\\', '/')}`,
  ACCOUNTABLE_WEB_PORT: String(WEB),
  ACCOUNTABLE_API_PORT: String(API),
  ACCOUNTABLE_VITE_CACHE: join(folder, 'vite'),
  SUPABASE_URL: `http://127.0.0.1:${AUTH}`,
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_stand_in',
}
delete env.DATABASE_URL

const servers = [
  [python, ['backend/tests/auth_stand_in.py', String(AUTH)]],
  [python, ['-m', 'uvicorn', '--factory', 'accountable.main:create_app', '--port', String(API)]],
  [process.execPath, ['node_modules/vite/bin/vite.js', 'frontend']],
].map(([command, args]) => spawn(command, args, { env, stdio: 'inherit' }))

let stopping = false
function stop(code) {
  if (stopping) return
  stopping = true
  for (const server of servers) server.kill()
  try {
    rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  } catch {
    // The system clears its temporary folder in time
  }
  process.exit(code)
}

for (const server of servers) server.on('exit', (code) => stop(code ?? 1))
process.on('SIGINT', () => stop(0))
process.on('SIGTERM', () => stop(0))

console.log(`
Accountable, with made-up sign-in: http://localhost:${WEB}
Sign in as sam@example.com with the password made-up-for-tests
`)
