# Spec: Accountable

What the product does today and how it is built. The stack is in `docs/TECH_STACK.md`, and the brand skill holds the fonts, colors and tone.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a sales CRM shared by a small team on the web: a private Salesforce that does the everyday essentials well. Everyone signs in and works on the same organizations, contacts and deals, and each record shows who added it. For now it is a demo, mostly used with the sample data.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance.
- **Organizations:** the companies we do business with.
- **Contacts:** the people we deal with, including leads and customers. A lead is a contact with the lead status.
- **Deals:** the potential sales.
- **Pipeline:** the open and closed deals as cards on a board, one column per stage.

Every page has a top bar with a search box that finds any organization, contact or deal, and a menu under the person's initials for the theme (light, dark or system) and signing out.

It runs on the web, hosted on Render, with its data and sign-in on Supabase. It can also be run on Mac, Linux and Windows. It has no sign-up page, password reset, or signing in with Google or a magic link; no roles or permissions; no live updates of other people's changes; no phone layout; no AI features; no email, calendar or phone integrations; no currency but US dollars; no reports beyond the dashboard; no tags or custom fields; no changing the pipeline stages; no importing or exporting; no undo for deletes; and no filters on the board.

## Index

The detail is in `docs/specs/`, one file per area. Read only the files a change touches.

| File | What it covers |
|---|---|
| [general.md](specs/general.md) | Running and hosting the app, saving, sharing, internet use, speed, window size and keyboard use (G1 to G12) |
| [accounts.md](specs/accounts.md) | Sign-in, adding people, who added and changed each record, and the user menu (A1 to A12) |
| [search.md](specs/search.md) | The search box in the top bar (S1 to S7) |
| [records.md](specs/records.md) | Organizations, contacts and deals: fields (R1 to R6), tables (T1 to T4), record pages (P1 to P4) and deleting |
| [activities.md](specs/activities.md) | Activities and timelines (P5, P6) |
| [deals.md](specs/deals.md) | Deal stages, what a stage change does, and late deals (D1 to D7) |
| [pipeline.md](specs/pipeline.md) | The board (B1 to B7) |
| [dashboard.md](specs/dashboard.md) | Figures, charts, funnel, follow-ups and recent activity (H1 to H8) |
| [sample-data.md](specs/sample-data.md) | What the sample data contains |
| [design.md](specs/design.md) | Light, dark and system theme (M1 to M5), screens and their states, look and brand |
| [architecture.md](specs/architecture.md) | Code structure, hosting, security, libraries, data and API |
| [testing.md](specs/testing.md) | What each set of tests covers |
