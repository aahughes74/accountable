# Status

## Done

- Intent, spec and plan. Flow (`docs/mockups/3-flow.html`) is the chosen design.
- Phase 1 of `docs/changes/mvp/plan.md`, foundation: the commands and setup check, a backend health check, the sidebar and an empty page for each address, the brand fonts and colors, and one test of each kind.
- Phase 2, data and rules: the five tables, the API for organizations, contacts, deals and activities with input checks, stage rules, card order and moves, delete previews, timelines and dashboard figures. No screen uses them yet.
- Phase 3, sample data: added once to a new database, `npm run seed` to reset it, and a generator for the large test database (`backend/tests/large_data.py`).
- Phase 4, pipeline board: six columns with bars, totals and late labels, dragging by mouse and keyboard, and moves that show at once, save in order and go back if saving fails. With 500 deals only the cards in or near view can be dragged at any moment, which keeps dragging smooth.

- Phase 5, tables, forms and record pages: searchable, sortable tables for organizations, contacts and deals, add and edit forms, delete messages with counts, record pages with timelines and activity forms, the board's Add buttons, and opening a deal from its card.

- Phase 6, dashboard: key figures and funnel, revenue and deals won by month, follow-ups with Mark done and Undo, and recent activity.

- Phase 7, finish: tests for the remaining gaps, the speed test for every screen, an offline check and a walkthrough in Chrome. Fixed what it found: keyboard focus was lost when a dialog closed, long words widened the page, and an unknown sort in the web address left a table unsorted.

- Docs reorganized: `docs/spec.md` and `docs/specs/` describe the whole product, and each change's intent and plan are in `docs/changes/<branch name>/`. `AGENTS.md` and `docs/REVIEW.md` point to `docs/STANDARDS.md`.

- `docs/IMPROVE.md`: steps for improving the harness. `AGENTS.md` says to follow it at Deploy, after the review fixes and before the merge.

- Dark mode (`docs/changes/dark-mode/plan.md`): a toggle at the bottom of the sidebar, color tokens named for their job with a light and a dark value in `theme.css`, and the choice kept in the browser. Light mode was compared with screenshots from before the change and differs where the toggle is. Screenshots of the dashboard and pipeline in both modes are beside the plan. The native date picker pop-up in dark mode has not been checked by eye.

- Two Claude Code subagents in `.claude/agents/`, both on Haiku: `reviewer` reviews a branch against `docs/REVIEW.md`, and `ui-check` checks the running app in the browser. Neither has been run yet.

- Sign-in, search and the user menu (`docs/changes/multi-user/plan.md`), built and passing `npm run check`, not yet reviewed:
  - Sign-in through Supabase Auth, with the token checked on every API request.
  - Migrations with Alembic, and who added and last changed each record, stage change and activity. A copy of a local database made before this kept all its rows, links and id counters.
  - The search box in the top bar, and the user menu with Light, Dark and System, which replaces the sidebar toggle.
  - `npm start`, `render.yaml`, `.env.example` and `npm run dev:test`.
  - Every unit test now runs in under a second. Card positions are saved in one batch, and `large_data.py` inserts its rows in bulk.
- **Not yet tried against a real Supabase project or on Render.** Postgres is never tested automatically, only the SQL its migrations would run.

## Review of the mvp branch

Checked against `docs/REVIEW.md`. All five issues are fixed, and `npm test` passes.

| Issue | Fix |
|---|---|
| The backend accepted any host name, which allows DNS rebinding | It answers only to `127.0.0.1` and `localhost` |
| Lists that failed to load showed as empty on record pages, and forms loaded forever | They say what could not be loaded, with Try again |
| Keyboard focus was lost on a pipeline card that was out of view | The focus moves to the card that replaces it |
| Websites sorted and searched by `http` or `https`, which the table hides | They use the address as shown |
| Nit: `.mcp.json` ran the newest `@playwright/mcp`, and it and `.claude/settings.json` were not in the plan | Version fixed at 0.0.88, and both added to the plan |

## Second review of the mvp branch

All three issues are fixed, each with a test that failed before the fix, and `npm test` passes.

| Issue | Fix |
|---|---|
| A website typed without `https://` was rejected when it had `://` later on, such as in a query (R1) | Only a scheme at the start of the address counts |
| Nit: `class-variance-authority`, `clsx` and `tailwind-merge` were installed but never imported | Removed, and a test checks that every library is imported |
| Nit: the dashboard said "No deals yet" when the only deals were closed ones worth US$0 | The dashboard figures include the number of deals, and the message depends on that |

## Third review of the mvp branch

One issue, fixed, with a test that failed before the fix.

| Issue | Fix |
|---|---|
| A lost deal dragged to a later open stage by mistake and back to Lost still counts at that stage in the funnel, though the spec says a wrong drop leaves no trace (H5) | A stage left within 5 minutes, to go straight back, no longer counts. The spec now says so (H5) |

## Review of the dark-mode branch

Checked against `docs/REVIEW.md`. `npm run check` passes. Nothing is fixed yet.

| Issue | Status |
|---|---|
| The dragged card is the page color in dark mode, so it has no visible edge over the board | Open, Important |
| Nit: the picker's search box is the same color as the list in dark mode | Open |
| Nit: secondary text on a highlighted picker option is 4.88:1, under 4.9:1 | Open |
| Nit: the spec doesn't give the dark colors for picker lists, messages, the dragged card, highlight, hover or chart lines | Open |
| Nit: the native date picker pop-up in dark mode has not been checked by eye | Open |

## Checks

`npm run check` and `npm run check:quick` were added, with `npm run format`, and everything they found is fixed. `npm run check` passes. Two exceptions were agreed:

- gitleaks skips `.venv`, the installed libraries, as well as `.env`
- In `e2e/` only, `no-empty-pattern` allows the `{}` argument that Playwright fixtures require

## Hooks

| Hook | Where | What it does |
|---|---|---|
| Before a commit | `lefthook.yml` | Formats the staged files, then runs lint, type checks and gitleaks on what is staged. No tests. `npm install` sets it up |
| Claude Code finishes a turn | `scripts/hooks/check-on-stop.mjs` | Runs `npm run check:quick` (about a minute) and sends a failure back to the agent. It blocks once, then lets the agent stop |
| Claude Code uses a tool | `scripts/hooks/protect-env.mjs` | Blocks edits to `.env`, and any shell command that names it. A command that builds the name in pieces gets through |
| The `reviewer` subagent runs a shell command | `scripts/hooks/read-only-bash.mjs` | Allows only a short list of commands that read, such as `git diff` and `grep` |

The `reviewer` hook is set in `.claude/agents/reviewer.md`, and the other two Claude Code hooks in `.claude/settings.json`.

`.gitattributes` checks files out with LF line endings. Without it, a Windows checkout with Git's `core.autocrlf=true` fails the Prettier check.

## CI

`.github/workflows/ci.yml` has one job, `check`, that runs on every push to any branch. It scans for secrets with gitleaks first, then runs `npm run check:quick` on Linux. That leaves out the end-to-end and speed tests, so run `npm run check` locally for those. It needs no secrets.

## Next

To finish `docs/changes/multi-user/plan.md`:

1. Set up Supabase: asymmetric signing keys, sign-ups off, the people (see `docs/specs/accounts.md`), and `.env` from `.env.example`.
2. Try `npm start` against it, including two browsers changing the board at once, and both themes at 1280 and 1440 pixels.
3. Review, fixes, `docs/IMPROVE.md`, merge. Then enter the settings in Render and check the live site.

The dragged card in dark mode (the dark-mode review above) is still open.

## Running the app

**Install:** Node.js 24 or later and uv, plus Google Chrome for the tests. Everything else is installed by the first run, which needs an internet connection.

**Settings:** copy `.env.example` to `.env` and fill it in.

**Start:** run `npm run dev` in the repo root and open http://localhost:5173.

| Command | What it does |
|---|---|
| `npm run dev` | Installs anything missing and starts the app. Ctrl+C stops it |
| `npm start` | Builds the app and runs it as Render does, at http://localhost:8000, on the team's database |
| `npm run dev:test` | Runs the app with a made-up sign-in and temporary sample data, at http://localhost:5273 |
| `npm test` | Runs all the tests. The app can stay running |
| `npm run check` | Runs formatting, lint, complexity, type and secret checks, then `npm test` with at least 80% unit test coverage. The first run downloads gitleaks |
| `npm run check:quick` | The same without the end-to-end and speed tests |
| `npm run format` | Fixes the formatting |
| `npm run seed` | Replaces all data, including anything you added, with fresh sample data. The app can stay running; refresh the browser |

## Notes

- The speed test (`npm run test:volume`) covers every screen, table search and sort, and dragging on the board.
- Offline use was checked by blocking the network for the browser, uv and npm, not by disconnecting the computer.
- Sample dates are set on the day the data is created, so they age. Run `npm run seed` before a demo.
- Only tried on Windows. Mac and Linux are untested.
