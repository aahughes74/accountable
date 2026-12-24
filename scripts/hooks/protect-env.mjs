// Claude Code PreToolUse hook: blocks edits to .env. Exit code 2 stops the tool call.
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'

const { tool_input: input } = JSON.parse(readFileSync(0, 'utf8'))

// Windows ignores case, and trailing dots and spaces
const file = basename(input.file_path ?? input.notebook_path ?? '')
const editsFile = file.replace(/[. ]+$/, '').toLowerCase() === '.env'

// A shell command can write a file in too many ways to tell apart, so any that names .env is
// blocked. .env.example is a different file
const namesFile = /(?<![\w.-])\.env(?![\w-]|\.\w)/i.test(input.command ?? '')

if (editsFile || namesFile) {
  console.error(
    'Blocked: .env holds secrets and must not be edited. Shell commands that name it are ' +
      'blocked too. Ask the user to make the change.',
  )
  process.exitCode = 2
}
