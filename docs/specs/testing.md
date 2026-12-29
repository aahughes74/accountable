# Testing

`npm test` runs every set below that isn't by hand, and fails if any test fails. Tests use their own ports and a temporary database, never `data/accountable.db`.

- **Backend (pytest):** stage rules, card order, timelines, links after deletion, every dashboard formula, input checks, sample data, and data surviving a restart.
- **Frontend (Vitest):** money and date formatting, form behavior when the stage changes, table search and sort, board totals, and type checks.
- **End to end (Playwright with Chrome):** each section and action, including dragging within and between columns, refreshing, switching to dark mode and keeping it after a reload, and no console errors.
- **Volume:** the limits in G6, using generated data in a temporary database.
- **By hand:** a full walk through every section and action in a real browser, checking each screen by eye at 1280 and 1440 pixels, in both modes.
