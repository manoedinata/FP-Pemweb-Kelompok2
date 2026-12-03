# StudentHub ITS: design guide

Read this before you add or change any UI in `frontend/`. It describes the look the app already has, so new pages match it. Humans and AI assistants follow the same rules.

## Direction

- **Product:** one place where ITS students find events, scholarships, seminars, competitions and verified student achievements, and track their registrations.
- **Character:** orderly, warm, informative. Like a well kept campus notice board, not a startup landing page.
- **Quiet chrome, rich content:** navigation, buttons, borders and text stay neutral. Color comes from the content: activity posters, achievement photos and status badges.
- **One accent:** StudentHub blue `#0b4f9c`, used for the primary action, the active tab or link, and the logo. Nothing else is blue.
- **Signature detail:** the `/` keycap in the search bar. Keyboard shortcuts are shown as keycaps, nothing else gets that style.

## Tokens

All tokens are CSS custom properties in `frontend/src/index.css` (`:root`). Use the variable, never a raw hex value. If a value you need is missing, add a token there instead of hard coding it.

### Color

| Token | Value | Use |
| --- | --- | --- |
| `--page` | `#fafafa` | page background |
| `--surface` | `#ffffff` | navbar, footer, cards, dropdowns, inputs |
| `--raised` | `#f4f4f5` | hover row, muted badge, pressed surfaces |
| `--text` | `#171717` | primary text, headings |
| `--text-secondary` | `#525252` | body copy in cards, nav links, footer |
| `--text-muted` | `#737373` | meta: dates, captions, placeholders, keycaps |
| `--hairline` | `rgb(23 23 23 / 0.08)` | dividers and card borders |
| `--border` | `rgb(23 23 23 / 0.16)` | inputs, icon buttons, card hover, dashed empty state |
| `--accent` | `#0b4f9c` | primary button, active tab/link, logo, focus ring |
| `--accent-hover` | `#093f7d` | hover/pressed accent |
| `--accent-soft` | `#e8f0fa` | selected icon button, image placeholder, info badge |

Three text roles only: `--text`, `--text-secondary`, `--text-muted`. White text is allowed only on `--accent`.

Status colors live in `components/StatusBadge.css` and carry meaning only: warning (pending) `#fff4d6`/`#8a5a00`, success `#ddf4e4`/`#1a6b36`, danger `#fde4e4`/`#a12020`, info = accent soft, muted = raised.

### Spacing

Everything sits on a 4px grid. In CSS use rem steps: `0.25rem` (4), `0.5rem` (8), `0.75rem` (12), `1rem` (16), `1.25rem` (20), `1.5rem` (24), `2rem` (32), `2.5rem` (40), `3rem` (48). No values like `0.35rem` or `13px`.

- Inside controls: 4 to 12. Between items in a list: 4 to 8. Between groups: 12 to 24. Between sections: 32 to 48.
- Page gutters: `1rem` on small screens, `2rem` from 1100px. Content, navbar and footer share one width: max 1280px.
- Card padding `1rem`. Dropdown rows `0.5rem 1rem` (desktop) or `0.75rem 1rem` (mobile menu).

### Type

- Family: the system UI stack (`system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`), base size 15px, line height 1.5.
- Weights: 400 for text, 500 for headings, buttons, active states and names. 600 only for the logo. Never 700+.
- Sentence case everywhere. No uppercase labels, no letter spacing on small text, no italic for emphasis.
- Dates and numbers use `font-variant-numeric: tabular-nums` and one format (`formatDateRange` in `lib/format.js`, Indonesian short month: `12 Des 2026 – 14 Des 2026`).

| Use | Size |
| --- | --- |
| Page title (`h1`) | `1.75rem` (28px), weight 500 |
| Section title (`h2`) | `1.25rem` (20px), weight 500 |
| Card title, logo | `1rem` to `1.125rem` |
| Body | 15px |
| Card text, secondary copy | `0.875rem` (14px) |
| Meta, captions, emails | `0.8125rem` (13px) |
| Badges, keycaps, small labels | `0.75rem` (12px) |

### Radius

| Token | Value | Use |
| --- | --- | --- |
| `--radius-tag` | 6px | status badges, small tags (keycaps use 4px) |
| `--radius-control` | 8px | buttons, inputs, icon buttons |
| `--radius-card` | 12px | cards, dropdown panels, empty state |

Avatars and the scroller arrows are circles. Nothing else is a pill.

### Depth and motion

- Depth comes from `--surface` on `--page` plus a hairline. Floating things (dropdowns, scroller arrows) use `--shadow-float` (`0 8px 24px rgb(0 0 0 / 0.06)`). No colored shadows, no glows.
- One easing curve: `--ease` (`cubic-bezier(0.22, 1, 0.36, 1)`). Hover/press 150ms, dropdowns 180ms (fade + 4px drop, `menu-in` keyframes).
- Transition only `color`, `background-color`, `border-color`, `opacity`, `transform`. Never `transition: all`, never `hover: scale` on cards. Buttons scale to 0.98 on press.
- Respect `prefers-reduced-motion`.

## Components

Reuse these before building new UI. All live in `frontend/src/components/`, each with its own CSS file next to it.

| Component | Props | Notes |
| --- | --- | --- |
| `ActivityCard` | `activity` | 4:3 poster (placeholder shows the category), title, date range, 3 line summary, "Informasi detail" button, `BookmarkButton` |
| `AchievementCard` | `achievement` | 1:1 photo, "rank · level", title, student name; whole card links to `/apresiasits/:id` |
| `HorizontalScroller` | `label`, `children` | one row of cards; swipe, mouse drag, arrow buttons (mouse devices only), keyboard |
| `StatusBadge` | `status` | every registration, achievement and invite status, in Indonesian |
| `Loading` | `label?` | spinner + "Memuat..." |
| `EmptyState` | `title`, `children?` | dashed box with a short message and optional action |
| `RegistrationButton`, `BookmarkButton` | `activity`, `activityId` | filled by #22 and #17 |

Shared classes in `index.css`: `.button` (primary action, 36px tall), `.container` (page width), `.tabs` (Dashboard/Admin tabs), `.icon-button`, `.avatar`.

Helpers: `CATEGORIES` (`lib/categories.js`), `ACHIEVEMENT_LEVELS` (`lib/achievements.js`), `formatDateRange` (`lib/format.js`), `api()` (`lib/api.js`), `useAuth()` (`auth/AuthContext.jsx`).

## Layout

- Pages render inside `RootLayout`: navbar, `<main class="container">`, footer. Do not add your own page wrapper with another width.
- One `h1` per page with the page name (the browser tab title comes from `handle.title` in `router.jsx`).
- Mobile first. The navbar switches to the desktop layout at 1100px, the footer columns at 640px. Check every page at 400px wide: nothing may scroll sideways.
- Lists of cards on a page use a CSS grid (`repeat(auto-fill, minmax(240px, 1fr))`, gap `1rem`); rows on Home use `HorizontalScroller`.

## Copy

- Indonesian, plain and specific. Short labels: `Cari kegiatan`, not `Cari apa saja...`.
- No exclamation marks, no emoji, no greeting headlines with emoji, no hype words.
- Buttons, labels, headings and captions end without a period. Only multi sentence paragraphs keep periods.
- Error messages come from the API (`ApiError.message`, field errors in `ApiError.errors`); show them as they are.

## Do not

- Raw hex colors, new font families or icon sets without updating this file
- Gradients, glows, colored shadows, glass effects, emoji as icons
- Uppercase labels, weights 700+, negative letter spacing on small text
- `transition: all`, looping animations on things that are not loading
- A second primary button next to the first one; use a plain text link for the secondary action
- Editing `index.css` for one page: put page styles in a CSS file next to the page and use the tokens
