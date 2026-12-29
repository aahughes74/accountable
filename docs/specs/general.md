# General

- **G1.** `npm run dev` starts everything and prints the address to open, `http://localhost:5173`. The app opens on the dashboard. It first installs whatever is missing, which needs Node.js 24 or later, uv and, the first time, an internet connection.
- **G2.** After the first run, no screen or action needs the internet. Fonts are bundled with the app.
- **G3.** Every change to the records is saved to the database when it is made, and survives a refresh and a restart. The choice of light or dark mode is kept in the browser instead (M3).
- **G4.** Sample data is added only when the database is new. Deleting every record and restarting does not bring it back.
- **G5.** `npm run seed` replaces all data with the sample data. It works whether or not the app is running; refresh the browser afterwards. It also erases anything the user added.
- **G6.** With 500 organizations, 1,000 contacts and 500 deals, each screen shows its data within 1 second on a normal laptop, search and sort feel immediate, and cards drag smoothly.
- **G7.** The app has a light and a dark mode, and is designed for windows 1280 pixels wide and up.
- **G8.** Everything can be done with a keyboard, focus is visible, and color is never the only signal.
