// Runs before dev, start, seed and test. Uses only what Node includes.
import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import net from 'node:net'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const stamp = join(root, 'node_modules', '.setup-stamp')
const manifests = ['package.json', 'package-lock.json', 'frontend/package.json']

function fail(message) {
  console.error(`\n${message}\n`)
  process.exit(1)
}

function run(command) {
  try {
    execSync(command, { cwd: root, stdio: 'inherit' })
  } catch {
    fail(`Setup stopped: "${command}" failed. The first run needs an internet connection.`)
  }
}

function fingerprint() {
  const hash = createHash('sha256')
  for (const file of manifests) {
    const path = join(root, file)
    if (existsSync(path)) hash.update(readFileSync(path, 'utf8').replaceAll('\r\n', '\n'))
  }
  return hash.digest('hex')
}

function answers(host, port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port })
    const finish = (result) => {
      socket.destroy()
      resolve(result)
    }
    socket.setTimeout(1000, () => finish(false))
    socket.once('connect', () => finish(true))
    socket.once('error', () => finish(false))
  })
}

function canListen(port) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)))
  })
}

/** Stops if a port this command needs is taken */
async function needPorts(ports) {
  for (const port of ports) {
    const taken =
      (await answers('127.0.0.1', port)) || (await answers('::1', port)) || !(await canListen(port))
    if (taken) fail(`Port ${port} is already in use. Stop the program using it and try again.`)
  }
}

function needSettings(names) {
  const missing = names.filter((name) => !process.env[name])
  if (missing.length) {
    fail(`Not set: ${missing.join(', ')}. See .env.example, which lists the settings.`)
  }
}

if (Number(process.versions.node.split('.')[0]) < 24) {
  fail(`Accountable needs Node.js 24 or later. This is ${process.versions.node}.`)
}

try {
  execSync('uv --version', { stdio: 'ignore' })
} catch {
  fail('Accountable needs uv. Install it from https://docs.astral.sh/uv/ and try again.')
}

const installed = existsSync(stamp) && readFileSync(stamp, 'utf8') === fingerprint()
if (!installed) {
  run('npm install --no-audit --no-fund')
  writeFileSync(stamp, fingerprint())
}
run('uv sync --quiet')

if (process.argv.includes('--dev')) {
  needSettings(['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'])
  await needPorts([8000, 5173])
  console.log('\nAccountable is starting. Open http://localhost:5173\n')
}

if (process.argv.includes('--start')) {
  needSettings(['DATABASE_URL', 'SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'])
  await needPorts([8000])
}
