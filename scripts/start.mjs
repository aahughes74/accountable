// npm start: builds the app and runs it on this computer the way Render does (G12).
import { execSync, spawn } from 'node:child_process'

execSync('npm run build', { stdio: 'inherit' })
console.log('\nAccountable is starting. Open http://localhost:8000\n')

const server = spawn(
  'uv',
  [
    'run',
    'uvicorn',
    '--factory',
    'accountable.main:create_built_app',
    '--host',
    '127.0.0.1',
    '--port',
    '8000',
  ],
  { stdio: 'inherit' },
)
server.on('exit', (code) => process.exit(code ?? 0))
