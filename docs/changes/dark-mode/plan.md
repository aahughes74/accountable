# Plan: dark mode

Follows `intent.md` and `docs/spec.md` (G3, G7, M1 to M5, "Brand"). Frontend only, with no new dependencies.

## Approach

- `<html>` carries `data-theme="dark"` and `color-scheme: dark`. Light mode is the absence of both.
- Components use tokens named for their job. `theme.css` gives each a light value and a dark value, so no component needs a `dark:` class.
- A short script in `index.html` sets the mode before anything is drawn. `lib/theme.ts` reads and changes it after that, and saves it under `accountable-theme` in local storage.

| Token | Used for | Light | Dark |
|---|---|---|---|
| `page` | Page background, inputs, stripes | `#F0F4F5` | `#04232E` |
| `panel` | Panels, cards, sidebar, dialogs (today `white`) | White | Black |
| `popover` | Picker list, messages, the card being dragged | White | `#04232E` |
| `highlight` | Highlighted picker option | `#F0F4F5` | Midnight |
| `hover` | Hover on quiet and plain buttons | Sea Mist | Midnight |
| `ink` | Text (today `midnight`) | Midnight | Sea Mist |
| `muted` | Secondary text | `#4A6B78` | `#8FA9B3` |
| `selected` / `on-selected` | Current section, chosen filter | Midnight / White | Sea Mist / Midnight |
| `won` | Won stage | Midnight | Sea Mist |
| `lost` | Lost stage | Sea Mist | `#4A6B78` |
| `green-text` | Small green text and icons | `#04785A` | `#06D6A0` |
| `cerulean-text` | Links, activity icons | `#0D6E8E` | `#4FB3D6` |
| `raspberry-text` | Error messages | `#C2214B` | `#F57391` |
| `grid` / `axis` | Chart lines | `#DCE5E7` / Sea Mist | `#1B3A45` / `#4A6B78` |

The brand colors (`midnight`, `mist`, `green` and the rest) keep one value in both modes. They stay in use for text on bright fills, white text on darker fills, the follow-ups panel, chart tooltips, the dialog backdrop and the logo.

Choices that the intent and spec don't cover, to confirm before building:

- `popover` is the page color in dark mode. Panels have no outline and shadows don't show on black, so a black picker list on a black dialog would have no visible edge.
- `highlight`, `hover`, `grid` and `axis` have the dark values in the table above.
- The logo stays a Midnight square with a green tick, although the square is faint on the black sidebar.

## Files that change

| File | Change |
|---|---|
| `frontend/index.html` | Script that reads local storage and sets the mode. It falls back to light if storage can't be read |
| `frontend/src/theme.css` | New tokens, dark values under `:root[data-theme='dark']`, message colors for dark mode. `body` uses `ink` |
| `frontend/src/lib/theme.ts` (new) | `useTheme()`: the current mode and a way to switch it |
| `frontend/src/components/Sidebar.tsx` | Toggle at the bottom with a sun or moon icon and the label; `panel`, `selected` |
| `frontend/src/App.tsx` | Passes the mode to `Toaster` |
| `frontend/src/components/ui/styles.ts` | `panel`, `ink`, `hover`, `cerulean-text` |
| `frontend/src/components/ui/Modal.tsx` | `panel` |
| `frontend/src/components/ui/Combobox.tsx` | `popover`, `highlight` |
| `frontend/src/components/DataTable.tsx` | `selected`, `ink` |
| `frontend/src/components/Field.tsx`, `FormDialog.tsx` | `raspberry-text` |
| `frontend/src/crm/DeleteDialog.tsx` | `raspberry-text` |
| `frontend/src/crm/stages.ts` | `bg-won`, `bg-lost` |
| `frontend/src/crm/activities/Timeline.tsx` | `green-text`, `cerulean-text` |
| `frontend/src/crm/dashboard/Summary.tsx` | `panel`, `ink`, `fill-won` |
| `frontend/src/crm/dashboard/RecentActivity.tsx` | `green-text` |
| `frontend/src/crm/dashboard/Charts.tsx` | `ink`, `grid`, `axis`; the bar hover background uses `panel`; no hex values or `white` for surfaces |
| `frontend/src/crm/pipeline/Column.tsx` | `panel` on the Add button |
| `frontend/src/crm/pipeline/DealCard.tsx` | `panel`; `popover` on the dragged card |
| `frontend/src/lib/theme.test.ts`, `theme-colors.test.ts`, `frontend/src/components/Sidebar.test.tsx` (new) | Unit tests |
| `e2e/theme.spec.ts` (new) | End-to-end tests |
| `docs/changes/dark-mode/*.png` (new) | Screenshots |
| `docs/STATUS.md` | What was done |

`FollowUps.tsx`, the backend and the database don't change.

## Order of work

**Phase 0: record light mode.** Before editing anything, seed a temporary database and screenshot every screen, the add and delete dialogs, an open picker, a chart tooltip, a message and a dragged card, at 1280 and 1440 pixels. These are kept in the scratchpad for comparison, using a throwaway script.

**Phase 1: tokens, with no visible change.** Add the tokens with light values only and move the components onto them. Compare with the phase 0 screenshots, which should match exactly. Run `npm run check:quick`.

**Phase 2: switching.** Write `lib/theme.ts`, the script in `index.html` and the sidebar toggle, with their unit tests.

**Phase 3: dark values.** Add the dark values, the message colors and the `Toaster` mode, then the color test. Walk through every screen and state in dark mode and fix what is hard to read, using tokens only.

**Phase 4: finish.** Add the end-to-end tests. Compare light mode with phase 0 again, where the only difference should be the toggle. Save screenshots of the dashboard and pipeline in both modes, run `npm run check` and update `docs/STATUS.md`.

## Risks

| Risk | How it is handled |
|---|---|
| Light mode shifts while colors are renamed | Phase 1 changes names only and is compared with screenshots before dark mode starts |
| A flash of light on load. `npm run dev` adds the styles with JavaScript, so they arrive after the first paint | The script in `index.html` also sets `color-scheme`, so the browser paints a dark background (its own dark grey, briefly) until the styles load. Checked by a test with the app's script blocked |
| A color is missed and stays light or unreadable | The color test rejects `white` surfaces, `text-midnight` outside bright fills and hex values outside `theme.css`. Then the walk-through by eye |
| Sonner has its own dark colors | Override its color variables with our tokens, only under dark mode |
| Tailwind leaves out a variable that only chart code refers to | Declare the theme as `static`, so every token is always present |
| Black surfaces on black lose their edges (picker, message, dragged card) | The `popover` token; checked by eye in phase 3 |
| Test tools and Node differ in how they provide local storage | The theme tests replace it with their own stand-in |
| Sample dates move from day to day, so screenshots differ | Take the "before" and "after" sets with the same data on the same day, or retake "before" from `main` |

Not covered: a second open tab keeps its mode until it is reloaded.

## Proof

### Unit tests (Vitest)

`lib/theme.test.ts`

- Light when nothing is saved, and when the saved value is not recognized
- Switching sets the attribute and `color-scheme` on `<html>` and saves the choice; switching back removes them
- Switching still works when local storage throws
- The script in `index.html`, run against a stand-in: applies a saved dark choice, stays light otherwise, and doesn't fail when storage throws

`components/Sidebar.test.tsx`

- The toggle reads "Dark mode" in light mode and "Light mode" in dark, and clicking it switches

`theme-colors.test.ts`

- Every dark text token has at least 4.9:1 on `panel` and `page`; `ink` also on `popover`, `highlight` and `hover`
- Light values equal today's colors
- No component uses a `white` background, a hex color or a `dark:` class

### End-to-end tests (Playwright, `e2e/theme.spec.ts`)

- Starts light, even when the device asks for dark
- The toggle switches to dark, which is kept after a reload and on another page; switching back is kept too
- With the app's script blocked, a saved dark choice has already set the mode and `color-scheme`
- The toggle is on every address in the spec, including a record that doesn't exist and "Page not found"
- The toggle works with the keyboard
- In dark mode, the computed colors are right for the page, a panel, a dialog, the picker, a message, the chart labels, the Won and Lost stages, the selected section and the follow-ups panel (still Midnight)
- No console errors (the existing fixture)

`npm run check` passing, with the existing tests unchanged, covers the rest.

### By hand

- Every screen and state in both modes at 1280 and 1440 pixels, including date pickers and scrollbars
- Screenshots saved as `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png`
