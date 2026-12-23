# Plan: building the Accountable MVP

How to build what `docs/spec.md` describes. Codes such as D1 and B2 are requirements in the spec. The look is the Flow mockup, `docs/mockups/3-flow.html`.

## Files that change

Everything is new except `docs/STATUS.md`. `README.md`, `docs/intent.md` and `course/` stay as they are.

### Root

| File | Purpose |
|---|---|
| `package.json`, `package-lock.json` | npm scripts, `frontend` workspace, concurrently, Playwright Test |
| `pyproject.toml`, `uv.lock` | Python 3.12, FastAPI, Uvicorn, SQLAlchemy; pytest and httpx2 for tests |
| `scripts/setup.mjs` | Runs before `dev`, `seed` and `test`. Checks that Node and uv are present, runs `npm install` if packages are missing or out of date, and checks that the ports are free before `dev`. Uses only what Node includes, because it runs before anything is installed |
| `playwright.config.ts` | Chrome, number of workers, where results go |
| `.mcp.json` | The Playwright server that coding agents use to drive a browser, at a fixed version |
| `.claude/settings.json` | What Claude Code may run without asking, what it may not read, and its design plugin |

| Command | What it runs |
|---|---|
| `npm run dev` | Setup check, then Uvicorn on 127.0.0.1:8000 and Vite on 127.0.0.1:5173. Stopping one stops both |
| `npm run seed` | Replaces all data with the sample data |
| `npm test` | Vitest, pytest and the end-to-end tests, then the speed test on its own |
| `npm run test:frontend`, `test:backend`, `test:e2e`, `test:volume` | Each set alone |

### Backend: `backend/`

One Python package, `accountable`. The files at its top are shared by every business area; everything about sales is in `crm/`.

| File | Purpose |
|---|---|
| `accountable/main.py` | The FastAPI app; includes the CRM's routes, creates tables, and adds sample data when the database is new |
| `accountable/config.py` | Settings from environment variables: `ACCOUNTABLE_DATABASE_URL`, which defaults to the local SQLite file, and `ACCOUNTABLE_TODAY` (tests only) |
| `accountable/clock.py` | The only place that reads today's date or the time |
| `accountable/db.py` | Engine, foreign key checks when the database is SQLite, one transaction per request, and `app_meta` |
| `accountable/seed.py` | The reset command |
| `accountable/crm/tables.py` | The five CRM tables |
| `accountable/crm/schemas.py` | Input checks and response shapes |
| `accountable/crm/stages.py` | Stage rules that need no database: stage list, probabilities, close dates, late deals |
| `accountable/crm/organizations.py`, `contacts.py`, `deals.py`, `activities.py` | Queries and changes for each record, including deletion. `deals.py` also has stage changes and card order |
| `accountable/crm/timeline.py`, `dashboard.py` | Combined timelines; dashboard figures |
| `accountable/crm/routes.py` | The API addresses. Each one checks its input and calls a function above; no queries here |
| `accountable/crm/sample_data.py` | The sample data |
| `tests/` | pytest tests, one file per area |

The functions that read or change data are plain functions that take a database connection. `pyproject.toml` uses uv's own build tool with `module-root = "backend"`, so uv installs the package in place and the app, the seed command and the tests can all import `accountable` without path settings.

### Frontend: `frontend/`

| File or folder | Purpose |
|---|---|
| `vite.config.ts` | Passes `/api` to the backend; ports can be set by tests |
| `src/App.tsx` | Page addresses and the sidebar around them |
| `src/theme.css` | Brand colors and fonts as Tailwind tokens |
| `src/api.ts` | The one function that sends requests and reads errors |
| `src/lib/` | Money and date formatting |
| `src/components/ui/` | shadcn/ui parts, restyled |
| `src/components/` | Shared by every area: sidebar, data table, form and delete dialogs, loading, empty and error states |
| `src/crm/` | `types.ts` and `stages.ts`, used across the CRM |
| `src/crm/organizations/`, `contacts/`, `deals/` | Table page, record page, form and TanStack Query hooks for each |
| `src/crm/pipeline/` | The board, its cards and totals |
| `src/crm/activities/` | Timeline and activity form |
| `src/crm/dashboard/` | The dashboard, its charts and funnel band |

Unit tests sit beside the code they test.

### Rules for the layout

- A later business area, such as invoicing, gets its own folder beside `crm/` in both the backend and the frontend. Don't create it before it's needed.
- Shared code never imports from `crm/`. The exceptions are the files that put the app together: `main.py`, `seed.py` and `App.tsx`.
- Code moves to the shared folders when a second area needs it, or when it plainly has nothing to do with sales, such as money formatting.

### End to end: `e2e/`

`fixtures.ts` starts a backend and frontend for each worker, on its own ports with a temporary database. There is one test file per area, plus `volume.spec.ts`.

## Order of work

Each phase ends with its tests passing, a line in `docs/STATUS.md`, and a stop to check the result. Commit at the end of a phase only if the owner has asked for that.

### Phase 1: Foundation (done)

1. Set up the npm workspace, the uv project, the setup check and all the commands.
2. Add a health check to the backend, and a page that shows its answer.
3. Add bundled fonts, brand tokens, the sidebar and an empty page for each address.
4. Get one test of each kind passing, with the end-to-end one using its own servers and database.

**Done when:** in a fresh clone `npm run dev` installs and starts everything, Ctrl+C leaves nothing running, and `npm test` passes while the app is also running.

### Phase 2: Data and rules (done)

1. Create the tables, foreign key checks and per-request transactions.
2. Add list, open, add, edit and delete for organizations, contacts, deals and activities, with input checks (R1, R3, R5).
3. Write one function, `change_stage`, that applies all of D1. It lives in `crm/deals.py` and gets its rules from `crm/stages.py`. The move request and the edit form both call it, and creating a deal uses the same rules.
4. Add card order and moves, delete previews, timelines and dashboard figures.

Write the tests for stage rules, deletion and dashboard figures before their code.

**Done when:** every rule in the spec that belongs to the backend has a passing test.

### Phase 3: Sample data (done)

1. Write the sample data relative to today, and create it through the same rules as real changes, with set dates.
2. Add it once to a new database (G4), and write `npm run seed` (G5). Seeding clears the tables in one transaction and never deletes the file, which Windows would lock while the app is running.
3. Write the generator for the large test database: 500 organizations, 1,000 contacts, 500 deals.

**Done when:** a new database has the counts in the spec, restarting doesn't add data again, and seeding works with the app running.

### Phase 4: Pipeline (done)

This comes first among the screens because it is the riskiest.

1. Build the board to match the mockup, with bars, totals and late labels.
2. Add dragging with dnd-kit, by mouse and keyboard, including empty columns.
3. Update the board immediately, send moves one at a time, and undo a move if it fails.
4. Try it with 500 deals before going further. If dragging isn't smooth, find the cause with Chrome's performance tools and fix it now.

**Done when:** B2 to B5 and B7 pass, including after a refresh and with 500 deals. B1 passes except for opening a deal from its card, which needs the deal page in phase 5.

### Phase 5: Tables, forms and record pages (done)

1. Build one shared table with search, sort, pages and state in the web address (T1 to T4). Use it for Organizations, then Contacts and Deals.
2. Build the add and edit forms and the delete dialog:
   - The industry field suggests the industries already used (R2).
   - The main contact list shows the chosen organization's contacts first, and any other contact can still be picked (R4).
   - A stage change updates the deal form (D2 to D5), and reopening a deal shows the close date message with its button (D6).
3. Add the board's Add buttons (B6), which use the deal form.
4. Build the record pages, timelines and activity forms (P1 to P6), with the Late label on the deal page (D7). Clicking a card on the board now opens its deal, which completes B1.
5. Add loading, empty, no-match and error states.

**Done when:** a person can do everything in the spec except use the dashboard.

### Phase 6: Dashboard (done)

1. Build the key figures and the funnel band. The band is a small SVG of our own, because Recharts has no matching shape.
2. Add the line and bar charts with Recharts, with tooltips.
3. Add follow-ups with Mark done and Undo, and recent activity.

**Done when:** H1 to H8 pass, and the page matches the mockup side by side at 1440 and 1280 pixels.

### Phase 7: Finish (done)

1. Fill any gaps in the end-to-end tests, and run the speed test.
2. Run the app with the network off.
3. Walk through every section and action in a real browser, as success criterion 8 asks. Fix the root cause of anything wrong and add a test for it.
4. Write how to install, start, reset and test the app in `docs/STATUS.md`.

**Done when:** all eight success criteria are met, each with evidence.

## Risks

| Risk | What we do about it |
|---|---|
| **Dragging is slow with 500 cards** (the riskiest step) | Built and measured in phase 4. Cards redraw only when their own data changes. If that isn't enough, draw only the cards in view |
| **Quick drags overlap, or a refresh undoes a drop** | Moves are queued, and board refreshes wait until the queue is empty. The backend renumbers a column in one transaction |
| **Stage rules drift apart** between the board and the form | One backend function applies them. The form uses a copy of the probabilities for display, and a test compares it with the backend's list |
| **Dashboard figures are subtly wrong** | Tests use a small set of deals worked out by hand, including lost, skipped, reopened and wrongly dropped ones |
| **The frontend's types drift from the backend's**, as both are written by hand | All the CRM types are in one file, and the end-to-end tests use every kind of record against the real backend. Look at generating them again once a tool supports TypeScript 7 |
| **Dates shift by a day** between UTC and local time | Calendar dates stay as plain text and are never turned into times. Tests cover late evening and the end of a month and year |
| **Deleting loses history** | Tests cover each row of the spec's Deleting table and check the preview counts against what happens |
| **Startup differs on Windows, Mac and Linux** | Commands avoid shell syntax and scripts are written in Node. We can only try Windows here, so Mac and Linux stay unproven until someone runs them |
| **New major versions**: TanStack Table 9, TypeScript 7, React Router 8, Vitest 5 | Read the current documentation first. Install everything together in phase 1 so conflicts show early, and keep the lock files |
| **`npm test` overloads the computer or gives uneven results** | End-to-end tests start with two workers. The speed test runs last and alone, so other tests can't affect its timings |

**What could this break?** There is no app yet, so the only thing at risk is data. Tests refuse to run against `data/accountable.db`. `npm run seed` does erase the user's own records, by design, and `docs/STATUS.md` will say so.

**Decided against:**

- **Building all of the screens before the board:** a drag problem found late would be costly.
- **Search and sort in the backend:** the browser handles 1,000 rows easily, and it means fewer requests.
- **A migration tool now:** there is no older data to convert. It comes with the first change to the tables.
- **Uvicorn's auto-reload in `npm run dev`:** this command is also how the owner runs the app, and a plain process stops more cleanly on Windows.
- **Repository classes, a service layer, base classes for records, or a plugin system:** plain functions are enough, and sign-in can be added later at the point where a request gets its database connection.
- **Generating the frontend's types from the API:** the current `openapi-typescript` supports TypeScript 5, and we use 7. The types are written by hand for now.
- **Reusing the mockup's code:** it has hand-made charts and dragging that the libraries do better.

## Proof

### Backend unit tests (pytest)

- **Records:** add, edit and delete each kind; required fields, email, website, value, probability and dates are checked; duplicate names are accepted; removing a follow-up date clears "done"; a deal whose organization was deleted can still be saved, but an organization can't be removed by hand.
- **Stages:** each part of D1, from both the board and the form; probability set by hand lasts until the next stage change; Won and Lost are fixed at 100% and 0%; creating a Won or Lost deal, with no stage-change entry; a closed deal's close date can be edited but not set in the future; reopening a deal keeps its close date and its contact's status; moving within a column changes nothing else.
- **Order:** dropping at the top, middle, bottom and in an empty column; positions stay in sequence with no gaps; new deals, and deals whose stage is changed in the form, go to the top.
- **Late:** yesterday is late, today isn't, and closed deals never are.
- **Deletion:** every row of the Deleting table, with preview counts.
- **Timelines:** newest first, no repeats, deal labels, and what happens when the main contact changes; stage-change entries can't be edited or deleted.
- **Dashboard:** every figure, months with no wins, a change of year, rounding, and each funnel case; follow-ups in order, with one due today counted as upcoming; only the 10 latest activities.
- **Data:** kept after a restart; sample data added only once, and not again after deleting every record and restarting; sample data obeys the rules; seeding resets everything.

### Frontend unit tests (Vitest)

- Money in full and shortened, dates, and overdue wording
- **Board totals** and order after a move, and after a failed move
- **Tables:** search, sort with blanks last, stage order, 25 rows to a page, status filter and counts
- **Record forms:** industry suggestions; the chosen organization's contacts listed first, with the rest still available
- **Deal form:** what changes when the stage changes, fixed probability for Won and Lost, and what is sent when saving
- **Funnel band** shape from given figures, including all zeros

### End-to-end tests (Playwright)

Every test fails if the browser's console shows an error.

| Test | Success criterion |
|---|---|
| Open the app, land on the dashboard, and see sample data in all five sections | 1 |
| Add, search, sort, edit and delete an organization, a contact and a deal; check after a refresh and after restarting the backend | 2 |
| Cancel a delete; read the message; check the linked records afterwards | 2 |
| Reset with the seed command | 2 |
| Edit and delete a record of each kind from its own page | 2 |
| Filter contacts by status; follow links between records | 3 |
| Search, sort and filter a table, open a record, go back, and find the table as it was | 2, 3 |
| Drag to another column, within a column and to an empty column; check totals at once, then order, stage and probability after a refresh, and the deals table | 4 |
| Move a card using only the keyboard | 4 |
| Add a deal from a column and see it at the top; change a deal's stage in the form and see it at the top of its new column | 4 |
| Click a card to open its deal | 4 |
| See late deals marked in the table, on the board and on the deal's page | 4 |
| In a window narrower than 1280 pixels, drag a card to a column that starts out of sight | 4 |
| Reopen a deal, see the close date message, and open the form from its button | 4 |
| A failed move puts the card back with a message | 4 |
| Log, edit, mark done and delete an activity in the timelines of a contact and a deal; see stage changes in both, with no edit or delete | 5 |
| See follow-ups in order, overdue first, with "Today" on one due today; mark one done, undo it, and mark it done again | 5 |
| Follow recent activity links to a contact and a deal | 6 |
| Win a deal and see the dashboard and the contact's status change | 6 |
| Load every screen with all outside addresses blocked | Works offline |

### Speed test

With the large database, each screen shows its data within 1 second, taking the middle of five runs. A search or sort shows its result within 100 milliseconds. While a card is dragged across the board, 95% of frames take 33 milliseconds or less.

### Checked by hand

- A fresh clone started with only `npm run dev`
- Each screen beside the mockup and the brand skill, at 1280 and 1440 pixels (criterion 7)
- The whole app used as a salesperson would, with the console open (criterion 8)
- Everything reachable by keyboard, with visible focus
- Each screen in grayscale: stages, statuses, late deals, overdue follow-ups and errors can still be told apart by their words or icons (G8)

Screenshots of every screen go to the owner at the end of phases 4, 5, 6 and 7.

### Where each requirement is covered

"Built in" gives the phase numbers. "Proof" names the test or check above.

| Requirement | Built in | Proof |
|---|---|---|
| G1 | 1, 6 | End to end: open the app. By hand: fresh clone |
| G2 | 1, 7 | End to end: outside addresses blocked. By hand: network off |
| G3 | 2 | Backend: data. End to end: add, edit and delete, then refresh and restart |
| G4 | 3 | Backend: data, including deleting everything and restarting |
| G5 | 3 | Backend: data. End to end: reset |
| G6 | 4, 7 | Speed test |
| G7 | 1, 4 to 6 | By hand: every screen at 1280 and 1440 pixels |
| G8 | 1, 4 to 6 | End to end: keyboard move. By hand: keyboard and grayscale checks |
| R1 | 2, 5 | Backend: records |
| R2 | 5 | Frontend: record forms |
| R3 | 2 | Backend: records |
| R4 | 5 | Frontend: record forms |
| R5 | 2, 5 | Backend: records |
| T1 | 5 | End to end: add, search, sort, edit and delete |
| T2 | 5 | Frontend: tables |
| T3 | 5 | Frontend: tables. End to end: status filter |
| T4 | 5 | End to end: go back to a table |
| P1 | 5 | End to end: links between records |
| P2 | 5 | End to end: links between records |
| P3 | 5 | End to end: links between records |
| P4 | 5 | End to end: edit and delete from record pages |
| P5 | 2, 5 | Backend: timelines. End to end: activities |
| P6 | 2, 5 | Backend: timelines. End to end: activities |
| D1 | 2 | Backend: stages |
| D2 | 5 | Frontend: deal form |
| D3 | 2, 5 | Backend: stages. Frontend: deal form |
| D4 | 2, 5 | Backend: stages |
| D5 | 2, 5 | Backend: stages |
| D6 | 2, 5 | Backend: stages. End to end: reopen a deal |
| D7 | 2, 4, 5 | Backend: late. End to end: late deals |
| B1 | 4, 5 | End to end: open a card. By hand: compared with the mockup |
| B2 | 4 | Backend: order. End to end: drag |
| B3 | 4 | Backend: stages. End to end: drag |
| B4 | 4 | Frontend: board totals. End to end: drag |
| B5 | 4 | Frontend: board totals. End to end: drag, failed move |
| B6 | 2, 5 | Backend: order. End to end: add from a column |
| B7 | 4 | End to end: narrow window. By hand: 1280 pixels |
| H1 | 2, 6 | Backend: dashboard. End to end: win a deal |
| H2 | 2, 6 | Backend: dashboard. By hand: compared with the mockup |
| H3 | 2, 6 | Backend: dashboard. By hand: compared with the mockup |
| H4 | 2, 6 | Backend: dashboard. By hand: compared with the mockup |
| H5 | 2, 6 | Backend: dashboard. Frontend: funnel band |
| H6 | 2, 6 | Backend: dashboard. End to end: follow-ups |
| H7 | 2, 6 | Backend: dashboard. End to end: recent activity links |
| H8 | 6 | End to end: win a deal, follow-ups |
