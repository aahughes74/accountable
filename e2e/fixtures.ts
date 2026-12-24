// Each worker gets its own backend and frontend, on free ports, with a temporary database.
import { test as base, expect } from '@playwright/test'
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import net from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

export const root = resolve(import.meta.dirname, '..')
export const python = join(
  root,
  '.venv',
  process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python',
)
const vite = join(root, 'node_modules', 'vite', 'bin', 'vite.js')

type App = { url: string; database: string; restartBackend: () => Promise<void> }

function freePort(): Promise<number> {
  return new Promise((done, failed) => {
    const server = net.createServer()
    server.once('error', failed)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as net.AddressInfo
      server.close(() => done(port))
    })
  })
}

// Each server is a single process, so killing it leaves nothing behind on any system.
function start(command: string, args: string[], env: Record<string, string>) {
  const child = spawn(command, args, { cwd: root, env: { ...process.env, ...env } })
  let output = ''
  child.stdout.on('data', (data) => (output += data))
  child.stderr.on('data', (data) => (output += data))
  child.on('error', (error) => (output += error.message))
  return { child, output: () => output }
}

async function stop(child: ChildProcess) {
  if (child.exitCode !== null || child.signalCode !== null) return
  const closed = new Promise((done) => child.once('close', done))
  child.kill()
  await closed
}

async function waitFor(url: string, server: ReturnType<typeof start>) {
  const deadline = Date.now() + 60_000
  while (Date.now() < deadline && server.child.exitCode === null) {
    try {
      if ((await fetch(url)).ok) return
    } catch {
      // Not listening yet
    }
    await new Promise((done) => setTimeout(done, 100))
  }
  throw new Error(`No answer from ${url}\n${server.output()}`)
}

/** Puts the sample data back, for a test that needs to know what is there. */
export function seed(app: App) {
  execFileSync(python, ['-m', 'accountable.seed'], {
    cwd: root,
    env: {
      ...process.env,
      ACCOUNTABLE_DATABASE_URL: `sqlite:///${app.database.replaceAll('\\', '/')}`,
    },
  })
}

type Options = { allowedErrors: RegExp[]; failOnConsoleError: void }

export const test = base.extend<Options, { app: App }>({
  // For a test that makes something fail on purpose
  allowedErrors: [[], { option: true }],

  app: [
    async ({}, use) => {
      const folder = mkdtempSync(join(tmpdir(), 'accountable-e2e-'))
      const database = join(folder, 'test.db')
      const apiPort = String(await freePort())
      const webPort = String(await freePort())
      const servers: ReturnType<typeof start>[] = []
      try {
        const startApi = async () => {
          const api = start(
            python,
            [
              '-m',
              'uvicorn',
              '--factory',
              'accountable.main:create_app',
              '--host',
              '127.0.0.1',
              '--port',
              apiPort,
            ],
            { ACCOUNTABLE_DATABASE_URL: `sqlite:///${database.replaceAll('\\', '/')}` },
          )
          servers.push(api)
          await waitFor(`http://127.0.0.1:${apiPort}/api/health`, api)
          return api
        }
        let api = await startApi()
        const restartBackend = async () => {
          await stop(api.child)
          api = await startApi()
        }
        if (!existsSync(database))
          throw new Error('The backend is not using the temporary database')

        const web = start(process.execPath, [vite, 'frontend'], {
          ACCOUNTABLE_WEB_PORT: webPort,
          ACCOUNTABLE_API_PORT: apiPort,
          ACCOUNTABLE_VITE_CACHE: join(folder, 'vite'),
        })
        servers.push(web)
        await waitFor(`http://127.0.0.1:${webPort}`, web)

        await use({ url: `http://127.0.0.1:${webPort}`, database, restartBackend })
      } finally {
        for (const server of servers) await stop(server.child)
        rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
      }
    },
    { scope: 'worker', timeout: 120_000 },
  ],

  baseURL: async ({ app }, use) => use(app.url),

  failOnConsoleError: [
    async ({ page, allowedErrors }, use) => {
      const errors: string[] = []
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
      })
      page.on('pageerror', (error) => errors.push(error.message))
      await use()
      const unexpected = errors.filter(
        (error) => !allowedErrors.some((allowed) => allowed.test(error)),
      )
      expect(unexpected, 'errors in the browser console').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }
