# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: a summary of the product as it stands today, with an index of the area files. Read this first
- `docs/specs/`: the detail, one file per area. Read only the files the current change touches
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards
- `docs/STATUS.md`: what's done so far
- `docs/changes/<branch name>/`: each change has a folder with its `intent.md` and `plan.md`. Read only the current change's folder

Update `docs/STATUS.md` when you finish a piece of work

The spec is `docs/spec.md` and the files in `docs/specs/`. Keep every file a change affects up to date in the same change, including the summary and index in `docs/spec.md`. When planning or building settles something a person can see that the spec doesn't say, add it to the area file it belongs in

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`

## Shell commands

A hook blocks any shell command that names the env file, even inside text being written or searched for. Edit files that mention it with the file tools, and leave the name out of commands. `.env.example` is the list of settings.

## Testing

`npm run check` runs every check: formatting, lint, complexity, types, secrets and `npm test`, with at least 80% unit test coverage. It must pass before a piece of work is finished.

- `npm run check:quick` is the same without the end-to-end and speed tests
- `npm run format` fixes the formatting
- `npm test` runs all the tests: frontend unit, backend unit, end-to-end and speed

Don't weaken a rule to make a check pass. If a rule doesn't suit the project, ask first.
