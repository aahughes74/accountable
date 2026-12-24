# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: the product as it stands today. Read this first
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards
- `docs/STATUS.md`: what's done so far
- `docs/changes/<branch name>/`: each change has a folder with its `intent.md` and `plan.md`. Read only the current change's folder

Update `docs/STATUS.md` when you finish a piece of work

When planning or building settles something a person can see that `docs/spec.md` doesn't say, add it to the spec in the same change

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`

## Testing

`npm run check` runs every check: formatting, lint, complexity, types, secrets and `npm test`, with at least 80% unit test coverage. It must pass before a piece of work is finished.

- `npm run check:quick` is the same without the end-to-end and speed tests
- `npm run format` fixes the formatting
- `npm test` runs all the tests: frontend unit, backend unit, end-to-end and speed

Don't weaken a rule to make a check pass. If a rule doesn't suit the project, ask first.
