# Status

## Done

- Intent, spec and plan. Flow (`docs/mockups/3-flow.html`) is the chosen design.
- Phase 1 of `docs/plan.md`, foundation: the commands and setup check, a backend health check, the sidebar and an empty page for each address, the brand fonts and colors, and one test of each kind.
- Phase 2, data and rules: the five tables, the API for organizations, contacts, deals and activities with input checks, stage rules, card order and moves, delete previews, timelines and dashboard figures. No screen uses them yet.
- Phase 3, sample data: added once to a new database, `npm run seed` to reset it, and a generator for the large test database (`backend/tests/large_data.py`).
- Phase 4, pipeline board: six columns with bars, totals and late labels, dragging by mouse and keyboard, and moves that show at once, save in order and go back if saving fails. With 500 deals only the cards in or near view can be dragged at any moment, which keeps dragging smooth.

- Phase 5, tables, forms and record pages: searchable, sortable tables for organizations, contacts and deals, add and edit forms, delete messages with counts, record pages with timelines and activity forms, the board's Add buttons, and opening a deal from its card.

- Phase 6, dashboard: key figures and funnel, revenue and deals won by month, follow-ups with Mark done and Undo, and recent activity.

- Phase 7, finish: tests for the remaining gaps, the speed test for every screen, an offline check and a walkthrough in Chrome. Fixed what it found: keyboard focus was lost when a dialog closed, long words widened the page, and an unknown sort in the web address left a table unsorted.

## Next

The MVP plan is complete.

## Running the app

**Install:** Node.js 24 or later and uv, plus Google Chrome for the tests. Everything else is installed by the first run, which needs an internet connection.

**Start:** run `npm run dev` in the repo root and open http://localhost:5173.

| Command | What it does |
|---|---|
| `npm run dev` | Installs anything missing and starts the app. Ctrl+C stops it |
| `npm test` | Runs all the tests. The app can stay running |
| `npm run seed` | Replaces all data, including anything you added, with fresh sample data. The app can stay running; refresh the browser |

## Notes

- The speed test (`npm run test:volume`) covers every screen, table search and sort, and dragging on the board.
- Offline use was checked by blocking the network for the browser, uv and npm, not by disconnecting the computer.
- Sample dates are set on the day the data is created, so they age. Run `npm run seed` before a demo.
- Only tried on Windows. Mac and Linux are untested.
