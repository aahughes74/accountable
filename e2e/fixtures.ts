// Each worker gets its own backend, frontend and stand-in for Supabase, on free ports, with a
// temporary database. Tests start signed in, and never contact Supabase.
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
export const vite = join(root, 'node_modules', 'vite', 'bin', 'vite.js')

// The made-up people of backend/tests/auth_stand_in.py
export const SAM = 'sam@example.com'
export const ALEX = 'alex@example.com'
export const PASSWORD = 'made-up-for-tests'
export const PUBLISHABLE_KEY = 'sb_publishable_stand_in'
/** Where Supabase's client keeps a sign-in, named after the start of the stand-in's host */
const SESSION_KEY = 'sb-127-auth-token'

// Never the team's database, even if the settings are in the shell
delete process.env.DATABASE_URL

type App = {
  url: string
  auth: string
  database: string
  restartBackend: () => Promise<void>
}
type Session = { access_token: string }

export function freePort(): Promise<number> {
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
export function start(command: string, args: string[], env: Record<string, string>) {
  const child = spawn(command, args, { cwd: root, env: { ...process.env, ...env } })
  let output = ''
  child.stdout.on('data', (data) => (output += data))
  child.stderr.on('data', (data) => (output += data))
  child.on('error', (error) => (output += error.message))
  return { child, output: () => output }
}

export async function stop(child: ChildProcess) {
  if (child.exitCode !== null || child.signalCode !== null) return
  const closed = new Promise((done) => child.once('close', done))
  child.kill()
  await closed
}

export async function waitFor(url: string, server: ReturnType<typeof start>) {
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

export async function sessionFor(auth: string, email: string): Promise<Session> {
  const answer = await fetch(`${auth}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    body: JSON.stringify({ email, password: PASSWORD }),
  })
  return answer.json() as Promise<Session>
}

export const bearer = (session: Session) => ({ Authorization: `Bearer ${session.access_token}` })

type Options = {
  allowedErrors: RegExp[]
  signedInAs: string | null
  session: Session | null
  failOnConsoleError: void
}

export const test = base.extend<Options, { app: App }>({
  // For a test that makes something fail on purpose
  allowedErrors: [[], { option: true }],

  // Who each test starts as. Null for nobody
  signedInAs: [SAM, { option: true }],
  session: async ({ app, signedInAs }, use) =>
    use(signedInAs ? await sessionFor(app.auth, signedInAs) : null),
  storageState: async ({ app, session }, use) =>
    use({
      cookies: [],
      origins: session
        ? [
            {
              origin: app.url,
              localStorage: [{ name: SESSION_KEY, value: JSON.stringify(session) }],
            },
          ]
        : [],
    }),
  // Direct API calls, by `request` or `page.request`, carry the same sign-in
  request: async ({ app, playwright, session }, use) => {
    const context = await playwright.request.newContext({
      baseURL: app.url,
      extraHTTPHeaders: session ? bearer(session) : {},
    })
    await use(context)
    await context.dispose()
  },
  page: async ({ page, request }, use) => {
    Object.defineProperty(page, 'request', { value: request })
    await use(page)
  },

  app: [
    async ({}, use) => {
      const folder = mkdtempSync(join(tmpdir(), 'accountable-e2e-'))
      const database = join(folder, 'test.db')
      const apiPort = String(await freePort())
      const webPort = String(await freePort())
      const authPort = String(await freePort())
      const auth = `http://127.0.0.1:${authPort}`
      const servers: ReturnType<typeof start>[] = []
      try {
        const standIn = start(python, ['backend/tests/auth_stand_in.py', authPort], {})
        servers.push(standIn)
        await waitFor(`${auth}/auth/v1/.well-known/jwks.json`, standIn)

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
            {
              ACCOUNTABLE_DATABASE_URL: `sqlite:///${database.replaceAll('\\', '/')}`,
              SUPABASE_URL: auth,
            },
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
          SUPABASE_URL: auth,
          SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
        })
        servers.push(web)
        await waitFor(`http://127.0.0.1:${webPort}`, web)

        await use({ url: `http://127.0.0.1:${webPort}`, auth, database, restartBackend })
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
