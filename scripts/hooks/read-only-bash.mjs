// Claude Code PreToolUse hook for the reviewer subagent: allows only shell commands on a short
// list that read. Exit code 2 stops the tool call. It guards against mistakes and isn't a sandbox.
import { readFileSync } from 'node:fs'

const READERS = new Set(['cat', 'cd', 'echo', 'grep', 'head', 'ls', 'pwd', 'tail', 'wc'])
const GIT_READERS = new Set(
  (
    'blame branch cat-file diff grep log ls-files ls-tree merge-base rev-list rev-parse ' +
    'shortlog show status'
  ).split(' '),
)
const BRANCH_FLAGS = /^(--show-current|--list|--all|--remotes|-[arv]+)$/

// Splits a command line into simple commands, each a list of words with the quotes removed.
// Returns null if it holds something that could run or write out of sight
function parse(line) {
  const text = line.replace(/\s2>(&1|\s*\/dev\/null)(?=[\s|;&]|$)/g, ' ')
  const tokens = text.matchAll(
    /'([^']*)'|"((?:\\[^]|[^"\\])*)"|\\([^])|(\|\||&&|[|;\n])|(\s+)|(\$[\w({'"]|[^])/g,
  )
  const commands = [[]]
  let word = null
  const endWord = () => {
    if (word !== null) commands.at(-1).push(word)
    word = null
  }
  for (const [, single, double, escaped, separator, space, char] of tokens) {
    if (separator || space) {
      endWord()
      if (separator) commands.push([])
    } else if (/[`<>&()'"]|\$./.test(char ?? '') || /`|\$[\w({]/.test(double ?? '')) {
      return null
    } else {
      word = (word ?? '') + (single ?? double ?? escaped ?? char)
    }
  }
  endWord()
  return commands.filter((words) => words.length)
}

function gitReads(args) {
  const [subcommand, ...rest] = args[0] === '--no-pager' ? args.slice(1) : args
  if (!GIT_READERS.has(subcommand)) return false
  if (subcommand === 'branch') return rest.every((arg) => BRANCH_FLAGS.test(arg))
  // --output writes a file, and -O can start another program
  return !rest.some((arg) => /^(--out|--open|-O)/.test(arg))
}

function reads([program, ...args]) {
  if (program === 'git') return gitReads(args)
  // A recursive grep would read .env and node_modules
  if (program === 'grep' && args.some((arg) => /^(-[a-zA-Z]*[rR]|--(deref|rec|dir))/.test(arg)))
    return false
  return READERS.has(program)
}

const { tool_input: input } = JSON.parse(readFileSync(0, 'utf8'))
const commands = parse(input.command ?? '')

if (!commands?.every(reads)) {
  console.error(
    'Blocked: the reviewer only runs commands that read. Allowed: ' +
      `${[...READERS].join(', ')}, and git ${[...GIT_READERS].join(', ')}. ` +
      'No redirects, variables, command substitution or recursive grep (use the Grep tool or ' +
      'git grep). If a check needs anything else, list it as not checked.',
  )
  process.exitCode = 2
}
