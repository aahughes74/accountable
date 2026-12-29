# Design

## Light and dark mode

- **M1.** The user menu (A11) offers three themes: Light, Dark and System. System follows the device's setting, and changes with it while the app is open.
- **M2.** Light is the default, whatever the device's setting.
- **M3.** The choice is remembered in the browser (local storage), so it survives a refresh, a restart and signing out. It is not in the database, so another browser starts in light mode, and `npm run seed` leaves it alone.
- **M4.** The mode applies to the whole app at once: every screen and state, including the sign-in screen, charts, tooltips, dialogs, menus, search results, pickers, messages and the browser's own controls, such as date pickers and scrollbars.
- **M5.** A page is in the right mode from the start, with no flash of the other one.

## Screens

| Address | Screen |
|---|---|
| `/` | Dashboard |
| `/organizations`, `/organizations/:id` | Table, record page |
| `/contacts`, `/contacts/:id` | Table, record page |
| `/deals`, `/deals/:id` | Table, record page |
| `/pipeline` | Board |

Signed out, every address shows the sign-in screen (A1): a single panel in the middle of the page with the logo mark, the name Accountable, the two fields and the "Sign in" button, with no sidebar or top bar. Errors show inside the panel. While the app is checking whether someone is signed in, it shows neither the sign-in screen nor any data.

A slim sidebar on the left, white in light mode and black in dark, holds the logo mark and the five sections, each an icon with its name below. A top bar runs across the rest of the window, with the search box (S1) on the left and the initials button on the right. It stays in view when the page scrolls, has the page background and no line under it. The search results, the user menu, picker lists and a card being dragged are rounded panels that sit clearly above the page in both modes: white in light mode and `#073948` in dark, with a shadow. The highlighted row in them is the page color.

Add and edit forms open in a dialog over the current page. Closing a form with unsaved changes asks first. An address for a record that doesn't exist says so, and any other unknown address shows "Page not found".

The dashboard has one large panel at the top with the key figures and the funnel. Below it, the line chart sits above the bar chart on the left, with follow-ups on the right in a panel that is Midnight in both modes. Recent activity runs across the bottom in two columns. A long follow-up list scrolls inside its panel.

Every screen also has these states:

- **Loading:** grey placeholders in the shape of the content.
- **Empty:** a short line and the Add button, such as "No deals yet. Add your first deal." If there are no organizations, the deal form says to add one first.
- **No matches:** "No contacts match your search", with a button to clear it.
- **Error:** what went wrong and a Try again button. A failed save keeps the form open with its contents.

## Look

It should feel sharp, modern and professional, and be a pleasure to use. The brand guidelines take priority over any general design guidance.

The design of the dashboard and the pipeline is **Flow**: `docs/mockups/3-flow.html`, with screenshots `3-flow-dashboard.png` and `3-flow-pipeline.png` beside it. The tables, record pages, forms, sign-in screen, top bar and menus have no mockup, so they use the same sidebar, rounded panels, type and buttons. On record pages, "Added by" and "Last changed by" are secondary text under the record's name. The initials button is a circle in the selected-item colors. The mockup shows light mode only; dark mode has the same layout, with the colors below. Where the mockup and the requirements differ, the requirements win.

## Brand

**Fonts:** Instrument Sans for headings and body, JetBrains Mono for money, percentages, dates and counts. Instrument Serif is only for an accent, such as a line under the dashboard heading.

**Surfaces and text:**

| | Light mode | Dark mode |
|---|---|---|
| Page background | `#F0F4F5` | `#04232E` |
| Panels, cards, sidebar and dialogs | White | Black |
| Text | Midnight `#073B4C` | Sea Mist `#CDD8DB` |
| Secondary text | `#4A6B78` | `#8FA9B3` |
| Button hover | `#CDD8DB` | `#073B4C` |
| Chart grid lines | `#DCE5E7` | `#1B3A45` |
| Chart axis | `#CDD8DB` | `#4A6B78` |

Messages are white in light mode. In dark they are the page color with a `#073B4C` outline.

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
- **Alerts:** Raspberry for late, overdue, errors and delete buttons with a label. The delete icons in table rows and timelines are muted, like the edit icons beside them.
- **Charts:** Sea Green for revenue won, Cerulean for deals won. Bright colors are faint on white, so charts carry value labels or tooltips and don't rely on color alone.

**Money** always shows its currency: `US$48,500`. Tight spaces such as chart axes and column totals may shorten it to `US$48.5K`, with the full figure on hover.

**Wording:** plain business English, short labels, no jargon and no exclamation marks. Buttons say what they do: "Add deal", "Save changes", "Delete contact".
