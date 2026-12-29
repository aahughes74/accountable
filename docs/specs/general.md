# General

- **G1.** `npm run dev` runs the app for development: it prints the address to open, `http://localhost:5173`, and the app opens on the dashboard after sign-in. It first installs whatever is missing, which needs Node.js 24 or later, uv and, the first time, an internet connection. It keeps its data in the local SQLite file, never in `DATABASE_URL`, and signs people in through Supabase Auth. If `SUPABASE_URL` or `SUPABASE_PUBLISHABLE_KEY` is missing, it stops with a message naming it.
- **G2.** The app needs an internet connection, for Supabase. Fonts are bundled with it. The tests run without a connection, once everything is installed.
- **G3.** Every change to the records is saved to the database when it is made, and survives a refresh and a restart. The theme choice is kept in the browser instead (M3).
- **G4.** Sample data is added only when the database is new. Deleting every record and restarting does not bring it back. The shared database on Supabase starts with the sample data, and nothing is copied into it from a local file.
- **G5.** `npm run seed` replaces all data in the local SQLite file with the sample data. It never touches `DATABASE_URL`. It works whether or not the app is running; refresh the browser afterwards. It also erases anything the user added.
- **G6.** With 500 organizations, 1,000 contacts and 500 deals, run on this computer with the local database, each screen shows its data within 1 second on a normal laptop, search and sort feel immediate, and cards drag smoothly.
- **G7.** The app has a light and a dark theme, and is designed for windows 1280 pixels wide and up.
- **G8.** Everything can be done with a keyboard, focus is visible, and color is never the only signal.
- **G9.** Everyone works on the same data. Another person's changes appear when a page is opened or the window is returned to; they are not pushed to open pages.
- **G10.** If two people change the same record, each save changes only the fields that person edited, and for a field both changed the later save wins. Saving to a record that someone else has deleted says it no longer exists.
- **G11.** The app is hosted as one web service on Render's free plan, at its `onrender.com` address, and keeps its data on Supabase. The free plan puts it to sleep after 15 minutes without visits, and the next visit takes about a minute.
- **G12.** `npm start` builds the app and runs it on this computer the way Render does, at `http://localhost:8000`, using `DATABASE_URL`. It needs all three settings, and stops with a message naming any that is missing.

The settings are `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. On this computer they are in `.env`, which git ignores; on Render they are entered in the dashboard.
