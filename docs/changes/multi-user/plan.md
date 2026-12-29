# Plan: sign-in, search and a user menu

## Files that change

No file is in two parts. `+` marks a new file.

**A. Run, build and host** (dependencies, settings, deploy)
- `package.json`, `package-lock.json`, `frontend/package.json`, `pyproject.toml`, `uv.lock`
- `frontend/vite.config.ts`, `playwright.config.ts`, `scripts/check.mjs`, `scripts/setup.mjs`, `+scripts/start.mjs`, `+render.yaml`, `+.env.example`
- New dependencies: `pyjwt[crypto]` (check token signatures), `alembic` (change tables and keep data), `psycopg[binary]` (Postgres driver), `@supabase/supabase-js` (sign-in and token refresh). Writing any of these by hand would be risky.
- Only `dev` and `start` load `.env`, using Node's built-in loader. The build passes just the URL and publishable key to the browser.

**B. Test stand-in for Supabase**
- `+backend/tests/auth_stand_in.py` (sign-in, refresh, sign-out, public keys, made-up people), `+scripts/dev-test.mjs`

**C. Backend: database, sign-in check, who did what**
- `backend/accountable/`: `main.py`, `config.py`, `db.py`, `errors.py`, `seed.py`, `+auth.py`, `+people.py`, `+migrations/`
- `backend/accountable/crm/`: `tables.py`, `schemas.py`, `routes.py`, `organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `timeline.py`, `dashboard.py`, `sample_data.py`
- `backend/tests/`: `conftest.py`, `large_data.py`, existing `test_*.py` as needed, `+test_auth.py`, `+test_authorship.py`, `+test_migrations.py`, `+test_config.py`

**D. Frontend: sign-in and names**
- `frontend/src/`: `main.tsx`, `App.tsx`, `App.test.tsx`, `api.ts`, `api.test.ts`, `+lib/auth.ts`, `+components/SignIn.tsx`, `+components/TopBar.tsx`
- `frontend/src/crm/`: `types.ts`, `RecordPage.tsx`, `activities/Timeline.tsx`, `dashboard/RecentActivity.tsx`, `testDeals.ts`, `app.test-helpers.tsx`, and their tests
- D also creates empty `crm/search/SearchBox.tsx` and `components/UserMenu.tsx` and puts them in the top bar, so E and F never touch D's files.

**E. Search**
- `frontend/src/crm/search/`: `SearchBox.tsx`, `+match.ts`, `+match.test.ts`, `+SearchBox.test.tsx`
- `+e2e/search.spec.ts`

**F. User menu and theme**
- `frontend/src/`: `components/UserMenu.tsx`, `+components/UserMenu.test.tsx`, `components/Sidebar.tsx`, `components/Sidebar.test.tsx`, `lib/theme.ts`, `lib/theme.test.ts`, `theme.css`, `../index.html`
- `e2e/theme.spec.ts`, `+e2e/menu.spec.ts`, `.claude/agents/ui-check.md`

**G. End-to-end setup and sign-in tests**
- `e2e/fixtures.ts` (start the stand-in, sign in, send the token on direct API calls), the other existing `e2e/*.ts`, `+e2e/sign-in.spec.ts`, `+e2e/built-app.spec.ts`

**H. Docs**
- `docs/STATUS.md`, `docs/TECH_STACK.md`, and `docs/spec.md` or `docs/specs/` where building settles something new

## Order of work

**Phase 1: sign-in and the database**
1. Agree the shared details. API fields `created_by`, `updated_by` and `changed_by` hold names. `lib/auth.ts` gives the person, token and sign-out. The `ACCOUNTABLE_DATABASE_URL` override stays for tests.
2. A adds the dependencies and settings. B builds the stand-in.
3. C and D work side by side.
   - C: migrations (baseline for today's tables, then people and authorship), token check, person passed into every change, Postgres locking, serving the built app.
   - D: sign-in screen, token on each request, clearing data on sign-out, top bar, names.
4. A finishes `npm start` and `render.yaml`. G moves the existing end-to-end tests to signed-in. `npm run check` passes.
5. You set up Supabase (asymmetric signing keys, sign-ups off, people, `.env`). Then we try `npm start` against it.

**Phase 2: search**

6. E builds the box over the lists the app already loads. No backend change.

**Phase 3: user menu**

7. F builds the menu with Light, Dark and System, and removes the sidebar toggle. E and F share no files, so they can run together if you like.

**Finish**

8. H updates the docs, then review, fixes, `docs/IMPROVE.md`, merge. Then enter the settings in Render and check the live site.

## Risks

- **Losing local data in the migration.** Rebuilding a SQLite table with foreign keys on can blank links, and can let deleted ids be reused. Turn the checks off during migration, keep the id counter, and test both on an old database.
- **Postgres is never tested automatically.** The current write lock does nothing there, so it needs a Postgres advisory lock. Check by hand with two browsers.
- **Seeding or tests reaching the team's data.** Only the built app reads `DATABASE_URL`. Tests remove it from their environment.
- **Supabase's public keys unreachable.** Answer 503, not 401, so people aren't signed out. This goes in the spec.
- **Public tables.** Row level security must cover every table, including Alembic's own.
- **Render.** It likely needs Supabase's session pooler address (IPv4). The build needs Node and uv, with dev dependencies included.
- **Speed.** Sign-in and migrations could push unit tests past 1 second or screens past G6. Reuse one test key, cache public keys and measure.
- **Open from dark mode.** `docs/STATUS.md` lists an Important issue: the dragged card has no visible edge in dark mode. It isn't in this plan.

## Proof

**Backend unit tests**
- Every `/api` route refuses a missing, expired, wrong-issuer or badly signed token. Health needs none. Unreachable keys give 503.
- The person comes from the token only. Sending `created_by` is refused. Names fall back to email.
- Each case in A6 to A8 and A10, including a contact made customer by a won deal.
- An old database migrates with data, links and id counters intact. The Postgres migration SQL turns on row level security for every table.
- Seed and dev never use `DATABASE_URL`. A missing setting is named. The built app serves pages, 404s unknown API paths and checks host names.

**Frontend unit tests**
- Sign-in screen: wrong password, Supabase unreachable, loading state. Sign-out and 401 clear the loaded data. Names on record pages, timelines and recent activity.
- Search: S1 to S7, including case, spaces, order, the 5-result limit, keyboard, loading, error and no matches.
- Menu and theme: initials, keyboard use, the three choices, System following the device, the choice kept.

**End-to-end tests**
- Signed out, each address shows sign-in, then the right page. Sign-in survives a reload. Sign-out works.
- A second person's edit shows their name as "Last changed by".
- Search finds an organization, a contact and a deal, by mouse and keyboard.
- Each theme is chosen and kept after a reload. System follows the device. No flash on load.
- The built app serves its own pages and a refreshed record link. No console errors.
- All existing tests pass signed in, including the speed tests.

**Checks**
- `npm run check` passes with and without `.env`, and no unit test takes 1 second or more.
- By hand: `npm start` against Supabase, both themes at 1280 and 1440 pixels, then the Render site.
