# Testing

`npm test` runs every set below that isn't by hand, and fails if any test fails. Tests use their own ports and a temporary SQLite database, never `data/accountable.db` or `DATABASE_URL`, and never contact Supabase, with or without the settings in `.env`. CI needs no secrets.

Sign-in in tests goes through a local stand-in for Supabase Auth, with made-up people and passwords and its own signing key. The app checks its tokens the same way it checks Supabase's. ui-check uses the same stand-in: `npm run dev:test` starts the app with it and a temporary database of sample data, and prints the address and a made-up person to sign in as.

Every unit test, backend and frontend, runs in under 1 second on this computer, because CI runs on a much slower machine.

- **Backend (pytest):** stage rules, card order, timelines, links after deletion, every dashboard formula, input checks, sample data, data surviving a restart, refusal of every API address without a valid token, who added and changed each record, and migrating a database made before sign-in.
- **Frontend (Vitest):** money and date formatting, form behavior when the stage changes, table search and sort, top bar search, sign-in and the user menu, board totals, and type checks.
- **End to end (Playwright with Chrome):** each section and action, including dragging within and between columns, refreshing, signing in and out, searching, choosing each theme and keeping it after a reload, System following the device, the built app serving its own pages, and no console errors.
- **Volume:** the limits in G6, using generated data in a temporary database.
- **By hand:** a full walk through every section and action in a real browser, checking each screen by eye at 1280 and 1440 pixels, in both modes. Before release, also `npm start` against Supabase and then the site on Render, signed in as a real person.
