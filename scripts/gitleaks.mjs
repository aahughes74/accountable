// Scans the git history and the files on disk for secrets, or with --staged only what is about to
// be committed. gitleaks has no npm or PyPI package,
// so the first run downloads a fixed release and checks it against a known checksum.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const VERSION = '8.30.1'
const CHECKSUMS = {
  'gitleaks_8.30.1_darwin_arm64.tar.gz':
    'b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5',
  'gitleaks_8.30.1_darwin_x64.tar.gz':
    'dfe101a4db2255fc85120ac7f3d25e4342c3c20cf749f2c20a18081af1952709',
  'gitleaks_8.30.1_linux_arm64.tar.gz':
    'e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080',
  'gitleaks_8.30.1_linux_x64.tar.gz':
    '551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb',
  'gitleaks_8.30.1_windows_arm64.zip':
    'b95f5e4f5c425cedca7ee203d9afd29597e692c4924a12ed42f970537c72cc0f',
  'gitleaks_8.30.1_windows_x64.zip':
    'd29144deff3a68aa93ced33dddf84b7fdc26070add4aa0f4513094c8332afc4e',
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const windows = process.platform === 'win32'
const folder = join(root, 'node_modules', '.cache', `gitleaks-${VERSION}`)
const binary = join(folder, windows ? 'gitleaks.exe' : 'gitleaks')

async function install() {
  const system = windows ? 'windows' : process.platform
  const extension = windows ? 'zip' : 'tar.gz'
  const name = `gitleaks_${VERSION}_${system}_${process.arch}.${extension}`
  if (!CHECKSUMS[name]) throw new Error(`No gitleaks release for ${system} ${process.arch}.`)

  const url = `https://github.com/gitleaks/gitleaks/releases/download/v${VERSION}/${name}`
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Could not download ${url}: ${response.status}`)
  const data = Buffer.from(await response.arrayBuffer())
  if (createHash('sha256').update(data).digest('hex') !== CHECKSUMS[name]) {
    throw new Error(`The checksum of ${name} is wrong.`)
  }

  mkdirSync(folder, { recursive: true })
  const archive = join(folder, name)
  writeFileSync(archive, data)
  // Windows' own tar reads zip files; the one that comes with Git does not.
  const tar = windows ? join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar'
  execFileSync(tar, ['-xf', name], { cwd: folder })
  rmSync(archive)
}

if (!existsSync(binary)) await install()

const scans = process.argv.includes('--staged') ? [['git', '--staged']] : [['git'], ['dir']]

let failed = false
for (const scan of scans) {
  try {
    execFileSync(binary, [...scan, '.', '--no-banner', '--redact', '--verbose'], {
      cwd: root,
      stdio: 'inherit',
    })
  } catch {
    failed = true
  }
}
process.exit(failed ? 1 : 0)
