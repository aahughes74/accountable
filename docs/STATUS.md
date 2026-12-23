# Status

## Done

- Intent, spec and plan. Flow (`docs/mockups/3-flow.html`) is the chosen design.
- Phase 1 of `docs/plan.md`, foundation: the commands and setup check, a backend health check, the sidebar and an empty page for each address, the brand fonts and colors, and one test of each kind.
- Phase 2, data and rules: the five tables, the API for organizations, contacts, deals and activities with input checks, stage rules, card order and moves, delete previews, timelines and dashboard figures. No screen uses them yet.
- Phase 3, sample data: added once to a new database, `npm run seed` to reset it, and a generator for the large test database (`backend/tests/large_data.py`).
- Phase 4, pipeline board: six columns with bars, totals and late labels, dragging by mouse and keyboard, and moves that show at once, save in order and go back if saving fails. With 500 deals only the cards in or near view can be dragged at any moment, which keeps dragging smooth.

- Phase 5, tables, forms and record pages: searchable, sortable tables for organizations, contacts and deals, add and edit forms, delete messages with counts, record pages with timelines and activity forms, the board's Add buttons, and opening a deal from its card.

- Phase 6, dashboard: key figures and funnel, revenue and deals won by month, follow-ups with Mark done and Undo, and recent activity.

## Next

Phase 7: finish. Fill test gaps, run the speed test for every screen, check the app offline and walk through it by hand.

## Running the app

Needs Node.js 24 or later, uv, and Google Chrome for the tests. The first run needs an internet connection.

| Command | What it does |
|---|---|
| `npm run dev` | Installs anything missing and starts the app at http://localhost:5173. Ctrl+C stops it |
| `npm test` | Runs all the tests. The app can stay running |
| `npm run seed` | Replaces all data, including anything you added, with fresh sample data. The app can stay running; refresh the browser |

## Notes

- The speed test (`npm run test:volume`) covers the board only. Phase 7 runs it for every screen.
- Sample dates are set on the day the data is created, so they age. Run `npm run seed` before a demo.
- Only tried on Windows. Mac and Linux are untested.
