# Architecture

## Structure

```
package.json            npm scripts, frontend workspace
pyproject.toml          backend dependencies, with uv.lock
scripts/                setup check that runs before dev, seed and test
backend/
  accountable/          settings, clock, database connection, sign-in check, reset command
    migrations/         changes to the database tables
    crm/                tables, rules, queries, API addresses, sample data
  tests/
frontend/src/
  components/  lib/     shared by every business area
  crm/                  a folder each for organizations, contacts, deals,
                        pipeline, activities and dashboard
e2e/                    Playwright tests
data/                   accountable.db (ignored by git)
render.yaml             how the app is built and run on Render
```

Code is grouped by business area. The CRM is the only one so far; a later area, such as invoicing, goes in its own folder beside `crm/`. Database queries are plain functions kept apart from the API addresses.

## Running and hosting

| | Frontend and API | Database | Sign-in |
|---|---|---|---|
| `npm run dev` | Vite on port 5173 passes `/api` to FastAPI on port 8000 | Local SQLite file | Supabase Auth |
| `npm start` | FastAPI serves the built frontend and the API on port 8000 | `DATABASE_URL` | Supabase Auth |
| Render | The same, on the port Render gives | `DATABASE_URL` | Supabase Auth |
| Tests and ui-check (`npm run dev:test`) | Their own ports | Temporary SQLite file | A local stand-in |

Only the built app reads `DATABASE_URL`. On this computer both servers accept connections from this computer only, and refuse requests sent under any other host name. On Render the app also accepts its own `onrender.com` name, and no other. If a port is in use, startup stops with a message saying which one.

When FastAPI serves the built frontend, any address outside `/api` that isn't a file returns the app, so a refresh or a shared link to a record works. An unknown address under `/api` returns 404.

`render.yaml` describes the one web service: how to build it, how to start it, the health check, the time zone (`TZ`, `Europe/London`) and the names of the three settings. Their values are entered in Render and are not in the file. Render deploys `main` once CI passes.

## Sign-in and security

- The browser signs in with Supabase Auth, using the project URL and publishable key, which are the only Supabase settings it gets. It sends the access token with every API request.
- The backend checks each token's signature against the project's published public keys, along with its expiry and issuer. It needs no secret key, and the project must use asymmetric signing keys.
- Every address under `/api` returns 401 without a valid token, except `GET /api/health`, which Render calls and which says only whether the database can be reached. If the public keys can't be fetched, it returns 503.
- The built app doesn't serve FastAPI's documentation pages.
- Every table on Supabase has row level security on with no policies, so the publishable key can't read or change them through Supabase's own data API. The backend connects as the tables' owner. Migrations turn it on for each new table, the one place raw SQL is allowed.
- Sign-ups are turned off in Supabase.

## Libraries

| Need | Choice |
|---|---|
| Server data and instant updates | TanStack Query |
| Tables | TanStack Table |
| Pages and web addresses | React Router |
| Forms and checks | React Hook Form with Zod |
| Dialogs and pop-ups | Radix UI, styled to the brand |
| Searchable pickers | cmdk |
| Messages | Sonner |
| Icons | Lucide |
| Styling | Tailwind CSS, with brand colors as named tokens |
| Charts | Recharts |
| Drag and drop | `@dnd-kit/core` and `@dnd-kit/sortable`, which support the keyboard. The newer `@dnd-kit/react` is still 0.x |
| Fonts | Fontsource packages of the three brand fonts |
| Sign-in in the browser | Supabase's JavaScript client |
| Database changes | Alembic |
| Starting both servers | concurrently |

## Data

Six tables. Every record has an integer `id`, `created_at` and `updated_at`, except `stage_changes`, which only needs `id` and its own time, and `people`, whose `id` is the Supabase user's.

| Table | Columns |
|---|---|
| `people` | name, email |
| `organizations` | name, website, industry, notes |
| `contacts` | name, email, phone, job_title, organization_id, status |
| `deals` | name, organization_id, contact_id, stage, value, probability, close_date, position |
| `activities` | type, description, happened_at, contact_id, deal_id, follow_up_date, done |
| `stage_changes` | deal_id, from_stage, to_stage, changed_at, changed_by |

`organizations`, `contacts`, `deals` and `activities` also have `created_by` and `updated_by`, which link to `people`, as `changed_by` does. The backend adds or updates a person's row from their token, so names can be shown without reading Supabase's own tables. A reserved row stands for "Sample data". A blank link shows as "Unknown" (A10).

The id of a deleted record is never reused. A small `app_meta` table records that the sample data has been added (G4).

- **Links:** deleting an organization or contact sets the links to it to null. Deleting a deal nulls `activities.deal_id` and deletes its `stage_changes`. Activities left with no contact and no deal are deleted in the same transaction. SQLite's foreign key checks are switched on through Python's `sqlite3` connection settings, so no raw SQL is needed.
- **Money** is stored as whole dollars in an integer.
- **Dates:** close and follow-up dates are plain calendar dates. Times are stored in UTC and shown in local time. "Today" is the server's local date, read in one place in the backend so tests can set it. On this computer that is the computer's date. On Render it is the date in the team's time zone, which `TZ` in `render.yaml` sets to `Europe/London`.
- **Position** is the card's place in its column, counted from 0. A move renumbers the affected columns in one transaction. Changes made by different people at the same moment can't interleave, on SQLite or on Postgres.
- **Two databases:** the same SQLAlchemy Core code runs on SQLite and on Postgres.
- **Migrations** run when the app starts, on either database, and keep the data already there, including a local file made before sign-in. A migration that fails changes nothing.

## API

All JSON, under `/api`.

| Request | Purpose |
|---|---|
| `GET`, `POST /organizations`, `/contacts`, `/deals` | List all, add one |
| `GET`, `PATCH`, `DELETE` on `/{kind}/{id}` | Open, edit, delete one |
| `GET /{kind}/{id}/delete-preview` | Counts for the delete message |
| `POST /deals/{id}/move` | Body: `stage` and `before_id` (the card it lands above, or null for the bottom) |
| `GET /contacts/{id}/timeline`, `/deals/{id}/timeline` | Activities and stage changes together |
| `POST /activities`, `PATCH`, `DELETE /activities/{id}` | Log, edit, mark done, delete |
| `GET /dashboard` | Every dashboard figure and list |
| `GET /health` | Whether the backend can reach the database. Needs no sign-in |
| `GET /me` | The signed-in person's name and email |

- Lists return every record, with linked names and counts. Search (both the top bar's and the tables'), sort and paging happen in the browser, which is quick at this size and ignores case the same way whichever database is behind it.
- Records and timeline entries include the names of who added and last changed them. No request can set them.
- `PATCH` sends only the fields that changed. When the stage changes, the form also sends probability and close date (D2). If either is missing, the backend fills it in using D1.
- The backend enforces every rule. A stage change and everything that follows from it is one transaction, and the move and edit requests share the same code.
- Invalid input returns 422 with a message per field, a missing record returns 404, a missing or invalid sign-in returns 401, and a sign-in that can't be checked returns 503.
- Board moves are sent one at a time, in order, so quick successive drags can't overtake each other.
