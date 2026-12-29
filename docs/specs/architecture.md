# Architecture

## Structure

```
package.json            npm scripts, frontend workspace
pyproject.toml          backend dependencies, with uv.lock
scripts/                setup check that runs before dev, seed and test
backend/
  accountable/          settings, clock, database connection, reset command
    crm/                tables, rules, queries, API addresses, sample data
  tests/
frontend/src/
  components/  lib/     shared by every business area
  crm/                  a folder each for organizations, contacts, deals,
                        pipeline, activities and dashboard
e2e/                    Playwright tests
data/                   accountable.db (ignored by git)
```

Code is grouped by business area. The CRM is the only one so far; a later area, such as invoicing, goes in its own folder beside `crm/`. Database queries are plain functions kept apart from the API addresses.

The database is set by a URL that defaults to the local SQLite file, so moving to Supabase later doesn't need changes throughout the code.

The browser talks only to Vite on port 5173, which passes `/api` requests to FastAPI on port 8000. Both accept connections from this computer only, because there is no sign-in, and refuse requests sent under any other host name. If a port is in use, startup stops with a message saying which one.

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
| Starting both servers | concurrently |

## Data

Five tables. Every record has an integer `id`, `created_at` and `updated_at`, except `stage_changes`, which only needs `id` and its own time.

| Table | Columns |
|---|---|
| `organizations` | name, website, industry, notes |
| `contacts` | name, email, phone, job_title, organization_id, status |
| `deals` | name, organization_id, contact_id, stage, value, probability, close_date, position |
| `activities` | type, description, happened_at, contact_id, deal_id, follow_up_date, done |
| `stage_changes` | deal_id, from_stage, to_stage, changed_at |

The id of a deleted record is never reused. A small `app_meta` table records that the sample data has been added (G4).

- **Links:** deleting an organization or contact sets the links to it to null. Deleting a deal nulls `activities.deal_id` and deletes its `stage_changes`. Activities left with no contact and no deal are deleted in the same transaction. SQLite's foreign key checks are switched on through Python's `sqlite3` connection settings, so no raw SQL is needed.
- **Money** is stored as whole dollars in an integer.
- **Dates:** close and follow-up dates are plain calendar dates. Times are stored in UTC and shown in local time. "Today" is the computer's local date, read in one place in the backend so tests can set it.
- **Position** is the card's place in its column, counted from 0. A move renumbers the affected columns in one transaction.
- **Later moves:** column types are ones Postgres also supports, ready for Supabase. The app creates its tables at startup; a migration tool comes with the first change to the tables.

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
| `GET /health` | Whether the backend can reach the database |

- Lists return every record, with linked names and counts. Search, sort and paging happen in the browser, which is quick at this size.
- `PATCH` sends only the fields that changed. When the stage changes, the form also sends probability and close date (D2). If either is missing, the backend fills it in using D1.
- The backend enforces every rule. A stage change and everything that follows from it is one transaction, and the move and edit requests share the same code.
- Invalid input returns 422 with a message per field, and a missing record returns 404.
- Board moves are sent one at a time, in order, so quick successive drags can't overtake each other.
