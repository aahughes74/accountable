# Spec: Accountable

What the product does today and how it is built. The stack is in `docs/TECH_STACK.md`, and the brand skill holds the fonts, colors and tone.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a sales CRM for one person, running on their own computer: a private Salesforce that does the everyday essentials well. Its user is one salesperson, for now the project's owner, who uses it as a demo, mostly with the sample data.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance.
- **Organizations:** the companies we do business with.
- **Contacts:** the people we deal with, including leads and customers. A lead is a contact with the lead status.
- **Deals:** the potential sales.
- **Pipeline:** the open and closed deals as cards on a board, one column per stage.

It runs on Mac, Linux and Windows. It has no sign-in, user accounts or sharing between people; no phone layout; no following the device's dark mode setting; no AI features; no email, calendar or phone integrations; no currency but US dollars; no reports beyond the dashboard; no tags or custom fields; no changing the pipeline stages; no importing or exporting; no undo for deletes; and no filters on the board.

## Requirements

### General

- **G1.** `npm run dev` starts everything and prints the address to open, `http://localhost:5173`. The app opens on the dashboard. It first installs whatever is missing, which needs Node.js 24 or later, uv and, the first time, an internet connection.
- **G2.** After the first run, no screen or action needs the internet. Fonts are bundled with the app.
- **G3.** Every change to the records is saved to the database when it is made, and survives a refresh and a restart. The choice of light or dark mode is kept in the browser instead (M3).
- **G4.** Sample data is added only when the database is new. Deleting every record and restarting does not bring it back.
- **G5.** `npm run seed` replaces all data with the sample data. It works whether or not the app is running; refresh the browser afterwards. It also erases anything the user added.
- **G6.** With 500 organizations, 1,000 contacts and 500 deals, each screen shows its data within 1 second on a normal laptop, search and sort feel immediate, and cards drag smoothly.
- **G7.** The app has a light and a dark mode, and is designed for windows 1280 pixels wide and up.
- **G8.** Everything can be done with a keyboard, focus is visible, and color is never the only signal.

### Light and dark mode

- **M1.** Every page has a toggle at the bottom of the sidebar that switches between light and dark mode. Its label names the mode it switches to, "Dark mode" or "Light mode", beside an icon.
- **M2.** Light mode is the default. The device's own dark mode setting is ignored.
- **M3.** The choice is remembered in the browser (local storage), so it survives a refresh and a restart. It is not in the database, so another browser starts in light mode, and `npm run seed` leaves it alone.
- **M4.** The mode applies to the whole app at once: every screen and state, charts, tooltips, dialogs, pickers, messages and the browser's own controls, such as date pickers and scrollbars.
- **M5.** A page opened in dark mode is dark from the start, with no flash of light.

### Records

An asterisk marks a required field. Text is trimmed, and a required field can't be only spaces.

| Record | Fields |
|---|---|
| Organization | Name*, website, industry, notes |
| Contact | Name*, email, phone, job title, organization, status* (Lead by default) |
| Deal | Name*, organization*, main contact, stage* (New by default), value* (whole US dollars, 0 to 1,000,000,000,000), probability* (0 to 100%), close date* (30 days ahead by default) |
| Activity | Type* (note, call or email), description*, when it happened* (now by default, never in the future), follow-up date, done |

- **R1.** Email must look like an email address. A website typed without `https://` has it added; only `http` and `https` addresses with a dot in the host name are accepted.
- **R2.** Industry is free text with suggestions from the industries already used.
- **R3.** Duplicate names are allowed.
- **R4.** The main contact list shows the chosen organization's contacts first, but any contact can be picked.
- **R5.** An activity belongs to a contact, a deal or both. "Done" applies only when there is a follow-up date; removing the date clears it. An activity logged on a deal is also linked to the deal's main contact at the time, so the contact keeps the history if the deal is deleted.
- **R6.** A new deal needs an organization. A deal left without one because its organization was deleted can still be edited and saved. An organization can be changed on a deal but not removed by hand.

### Tables: Organizations, Contacts and Deals

- **T1.** Each table has a search box, sortable headings, an Add button, and Edit and Delete on each row. The record's name opens its page.
- **T2.** Search ignores case and matches any text column shown. Sorting toggles between ascending and descending; blanks go last. There are 25 rows to a page.
- **T3.** Contacts has a status filter: All, Lead, Qualified, Customer, each with its count. It works together with search.
- **T4.** Search, sort and filter are kept in the web address, so going back from a record restores the table.

| Table | Columns | First sorted by |
|---|---|---|
| Organizations | Name, industry, website, contacts (count), open deals (count), open value | Name |
| Contacts | Name, organization, job title, email, phone, status | Name |
| Deals | Name, organization, main contact, stage, value, probability, close date | Close date, soonest first |

Stage sorts in pipeline order, not alphabetically.

### Record pages

- **P1.** An organization's page shows its details, contacts and deals.
- **P2.** A contact's page shows their details, a link to their organization, the deals where they are the main contact, and their timeline.
- **P3.** A deal's page shows its details, links to its organization and main contact, and its timeline.
- **P4.** Every record page has Edit and Delete.
- **P5.** Timelines are newest first and mix activities with stage changes. A contact's timeline has their own activities plus the activities and stage changes from deals where they are now the main contact. Each entry appears once, and those from a deal carry its name as a link.
- **P6.** Activities can be logged from contact and deal pages, and edited, deleted or marked done in the timeline. Stage-change entries can't be edited or deleted.

### Deal stages

| Stage | New | Qualified | Proposal | Negotiation | Won | Lost |
|---|---|---|---|---|---|---|
| Usual probability | 10% | 25% | 50% | 75% | 100% | 0% |

New, Qualified, Proposal and Negotiation are the open stages.

- **D1.** These rules apply however the stage changes, on the board or in the edit form:
  - The deal takes the new stage's usual probability.
  - Moving to Won or Lost sets the close date to today.
  - Moving to Won makes the main contact a customer.
  - A timeline entry is added: "Moved from Proposal to Negotiation".
- **D2.** In the edit form, choosing a stage updates probability and close date on screen straight away. The user can change the close date, and the probability of an open deal, before saving. What the form shows is what is saved.
- **D3.** Probability is fixed at 100% for Won and 0% for Lost.
- **D4.** The close date of a Won or Lost deal can be edited, but can't be in the future.
- **D5.** A deal can be created as Won or Lost. Its close date defaults to today, and a Won deal's main contact becomes a customer. Creating a deal adds no stage-change entry.
- **D6.** Reopening a deal keeps its close date and its contact's status, and shows a message asking the user to check the close date, with a button that opens the edit form.
- **D7.** A deal is **late** when it is open and its close date is before today. Late deals show a "Late" label with an icon in the table, on the board and on their page.

### Pipeline

- **B1.** There are six columns, one per stage. Each card shows the deal's name, organization, value, close date and, if it applies, "Late". Clicking a card, or pressing Enter on it, opens the deal.
- **B2.** A card can be dropped anywhere in any column, including an empty one, and stays there after a refresh. By keyboard, Space picks a card up and drops it, the arrow keys move it and Escape cancels, with each step read out to screen readers.
- **B3.** Moving a card within its column changes only its place.
- **B4.** Each column shows its number of deals, total value and expected revenue. The top of the board shows both money figures for open deals only, beside an Add deal button. A bar above each open stage compares its value with the other open stages, with the expected revenue as the solid part. Won and Lost have only a thin strip, so that they don't dwarf the open stages.
- **B5.** Figures change as soon as a card is dropped. If saving fails, the card and figures go back and a message explains.
- **B6.** Each column has an Add button that opens the deal form at that stage. New deals, and deals whose stage is changed in the form, go to the top of the column.
- **B7.** Columns scroll on their own. All six fit in a 1280 pixel window; narrower windows scroll sideways, including while dragging.

### Deleting

Deleting always asks first, names the record and gives the real counts.

| Deleting | What happens to linked records |
|---|---|
| Organization | Its contacts and deals are kept, with organization left blank |
| Contact | Their deals are kept, with main contact left blank. Activities also linked to a deal are kept; the rest are deleted |
| Deal | Activities also linked to a contact are kept; the rest are deleted. Its stage history is deleted, and it no longer counts in the dashboard's figures |
| Activity | Nothing else changes. Any follow-up on it goes too |

Example: "Delete Northwind Foods? Its 4 contacts and 2 deals will be kept, with no organization."

### Dashboard

- **H1. Key figures:** open pipeline, expected revenue, revenue won this month, and the number of open and late deals. The number of overdue follow-ups is in the heading of the follow-ups panel. The dashboard also has an Add deal button.
- **H2. Line chart:** revenue won by month.
- **H3. Bar chart:** number of deals won by month.
- **H4. Open pipeline by stage:** value and expected revenue at each open stage, shown under that stage in the funnel, followed by the number of deals won in the last 12 months.
- **H5. Funnel:** value that reached each stage from New to Won, as one full-width band that narrows from stage to stage.
- **H6. Follow-ups:** every follow-up not yet done, overdue first, then upcoming by date. One due today counts as upcoming and is labelled "Today". Each can be marked done here, with an Undo message.
- **H7. Recent activity:** the 10 latest activities and stage changes, linked to their contact or deal.
- **H8.** All figures come from current data and refresh after any change.

How the figures are worked out:

- **Expected revenue** is value times probability, added up over open deals. Only the final figure is rounded, to the nearest dollar.
- **Monthly charts** cover this month and the 11 before it, by the close date of Won deals. Months with none show zero.
- **Funnel:** a deal counts at its own stage and every stage before it. Won deals count at all five. A Lost deal counts up to the last open stage it was in, or at New if it was created as Lost. All deals are included. A card dropped on the wrong stage and moved back within 5 minutes leaves no trace in the funnel: a stage left that soon, to go straight back, doesn't count.

### Sample data

About 24 organizations in at least 6 industries, 60 contacts, 70 deals and 150 activities, all invented, with `example.com` email addresses. It includes:

- contacts at every status and deals at every stage
- won deals in each of the previous 11 months, and lost deals spread over the same time
- open deals closing over the next 3 months, and about 4 late ones
- about 5 overdue follow-ups and 8 due in the next two weeks
- stage history that matches each deal's current stage

The data is the same each time, apart from dates, and obeys every rule in this spec. Dates are set relative to the day the data is created and are never shifted afterwards, so they age: run `npm run seed` before a demo.

## Design

### Structure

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

### Libraries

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

### Data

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

### API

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

### Screens

| Address | Screen |
|---|---|
| `/` | Dashboard |
| `/organizations`, `/organizations/:id` | Table, record page |
| `/contacts`, `/contacts/:id` | Table, record page |
| `/deals`, `/deals/:id` | Table, record page |
| `/pipeline` | Board |

A slim sidebar on the left, white in light mode and black in dark, holds the logo mark, the five sections, each an icon with its name below, and the mode toggle at the bottom. Add and edit forms open in a dialog over the current page. Closing a form with unsaved changes asks first. An address for a record that doesn't exist says so, and any other unknown address shows "Page not found".

The dashboard has one large panel at the top with the key figures and the funnel. Below it, the line chart sits above the bar chart on the left, with follow-ups on the right in a panel that is Midnight in both modes. Recent activity runs across the bottom in two columns. A long follow-up list scrolls inside its panel.

Every screen also has these states:

- **Loading:** grey placeholders in the shape of the content.
- **Empty:** a short line and the Add button, such as "No deals yet. Add your first deal." If there are no organizations, the deal form says to add one first.
- **No matches:** "No contacts match your search", with a button to clear it.
- **Error:** what went wrong and a Try again button. A failed save keeps the form open with its contents.

### Look

It should feel sharp, modern and professional, and be a pleasure to use. The brand guidelines take priority over any general design guidance.

The design of the dashboard and the pipeline is **Flow**: `docs/mockups/3-flow.html`, with screenshots `3-flow-dashboard.png` and `3-flow-pipeline.png` beside it. The tables, record pages and forms have no mockup, so they use the same sidebar, rounded panels, type and buttons. The mockup shows light mode only; dark mode has the same layout, with the colors below. Where the mockup and the requirements differ, the requirements win.

### Brand

**Fonts:** Instrument Sans for headings and body, JetBrains Mono for money, percentages, dates and counts. Instrument Serif is only for an accent, such as a line under the dashboard heading.

**Surfaces and text:**

| | Light mode | Dark mode |
|---|---|---|
| Page background | `#F0F4F5` | `#04232E` |
| Panels, cards, sidebar and dialogs | White | Black |
| Text | Midnight `#073B4C` | Sea Mist `#CDD8DB` |
| Secondary text | `#4A6B78` | `#8FA9B3` |

Panels are rounded with no outline. No borders on a single edge, no line across the top of the page, and gradients at most sparingly.

Colors are named tokens kept in one place. Dark mode changes the values of the tokens, with no overrides scattered through the screens.

| Color | Fill | Text on the fill | Darker shade, for small text on white or behind small white text |
|---|---|---|---|
| Sea Green | `#06D6A0` | Midnight | `#04785A` |
| Marigold | `#FFC145` | Midnight | `#8A5A00` |
| Coral | `#F78C6B` | Midnight | `#A8452A` |
| Cerulean | `#118AB2` | White, large only | `#0D6E8E` |
| Raspberry | `#EF476F` | White, large only | `#C2214B` |

The darker shades are additions to the brand. Each has a contrast of at least 4.9:1 on white and on the light page background, and white text on them passes too.

Dark mode has the same rule: text has a contrast of at least 4.9:1 on black and on the dark page background. The darker shades are too dim there, so small colored text uses the fill color itself for Sea Green, Marigold and Coral, and a lighter shade for Cerulean (`#4FB3D6`) and Raspberry (`#F57391`). Text on a fill is the same in both modes, including Midnight text on bright fills and white text on the darker shades.

**Where colors are used:**

- **Main buttons:** Sea Green with Midnight text.
- **Stages:** New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean. Won is Midnight in light mode and Sea Mist `#CDD8DB` in dark. Lost is Sea Mist in light mode and a dim grey-blue `#4A6B78` in dark. In each mode they are the same on every screen, always with the stage name.
- **Selected items:** the current section in the sidebar and the chosen table filter are Midnight with white text in light mode, and Sea Mist with Midnight text in dark.
- **Follow-ups panel:** Midnight with white text in both modes.
- **Contact status:** Lead Coral, Qualified Marigold, Customer Sea Green, always with the name.
- **Alerts:** Raspberry for late, overdue, errors and delete buttons.
- **Charts:** Sea Green for revenue won, Cerulean for deals won. Bright colors are faint on white, so charts carry value labels or tooltips and don't rely on color alone.

**Money** always shows its currency: `US$48,500`. Tight spaces such as chart axes and column totals may shorten it to `US$48.5K`, with the full figure on hover.

**Wording:** plain business English, short labels, no jargon and no exclamation marks. Buttons say what they do: "Add deal", "Save changes", "Delete contact".

## Testing

`npm test` runs every set below that isn't by hand, and fails if any test fails. Tests use their own ports and a temporary database, never `data/accountable.db`.

- **Backend (pytest):** stage rules, card order, timelines, links after deletion, every dashboard formula, input checks, sample data, and data surviving a restart.
- **Frontend (Vitest):** money and date formatting, form behavior when the stage changes, table search and sort, board totals, and type checks.
- **End to end (Playwright with Chrome):** each section and action, including dragging within and between columns, refreshing, switching to dark mode and keeping it after a reload, and no console errors.
- **Volume:** the limits in G6, using generated data in a temporary database.
- **By hand:** a full walk through every section and action in a real browser, checking each screen by eye at 1280 and 1440 pixels, in both modes.
