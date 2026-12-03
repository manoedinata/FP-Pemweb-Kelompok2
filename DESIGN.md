# StudentHub ITS: design guide

Read this before you add or change any UI in `frontend/`. It describes the look the app already has, so new pages match it. Humans and AI assistants follow the same rules.

## Direction

- **Product:** one place where ITS students find events, scholarships, seminars, competitions and verified student achievements, and track their registrations.
- **Character:** orderly, warm, informative. Like a well kept campus notice board, not a startup landing page.
- **Quiet chrome, rich content:** navigation, buttons, borders and text stay neutral. Color comes from the content: activity posters, achievement photos and status badges.
- **One accent:** StudentHub blue `#0b4f9c`, used for the primary action, the active tab or link, and the logo. Nothing else is blue.
- **Signature detail:** the `/` keycap in the search bar. Keyboard shortcuts are shown as keycaps, nothing else gets that style.

## Styling: Tailwind CSS v4

The frontend uses Tailwind CSS v4 (`@tailwindcss/vite`). Style with utility classes in `className`. The design tokens below live in the `@theme` block of `frontend/src/index.css` and become classes like `bg-surface`, `text-fg-muted`, `rounded-card`, `shadow-float`, `ease-soft`.

- Use the token classes, never raw hex (`text-[#525252]`) or Tailwind's default palette (`text-gray-600`, `bg-blue-700`). If a value you need is missing, add a token to `@theme` and to this file.
- No new CSS files. `index.css` only holds `@theme`, base styles for plain `h1`/`h2`/`a`, and the shared `.button` class.
- Long class lists that repeat go in a constant in the same file, or a small shared module next to the components (see `components/cardClasses.js`), not in `@apply` rules.

## Tokens

### Color

| Class suffix | Value | Use |
| --- | --- | --- |
| `page` | `#fafafa` | page background (set on `body`) |
| `surface` | `#ffffff` | navbar, footer, cards, dropdowns, inputs |
| `raised` | `#f4f4f5` | hover row, muted badge |
| `fg` | `#171717` | primary text, headings |
| `fg-secondary` | `#525252` | card copy, nav links, footer |
| `fg-muted` | `#737373` | meta: dates, captions, placeholders, keycaps |
| `hairline` | `rgb(23 23 23 / 0.08)` | dividers and card borders |
| `border` | `rgb(23 23 23 / 0.16)` | inputs, icon buttons, card hover, dashed empty state |
| `accent` | `#0b4f9c` | primary button, active tab/link, logo, focus ring |
| `accent-hover` | `#093f7d` | hover/pressed accent |
| `accent-soft` | `#e8f0fa` | selected icon button, image placeholder, info badge |

Use them with any color utility: `bg-surface`, `text-fg-muted`, `border-hairline`, `outline-accent`. Three text roles only: `text-fg`, `text-fg-secondary`, `text-fg-muted`. White text is allowed only on `bg-accent`.

Status colors carry meaning only and are used by `StatusBadge`: `warning`/`warning-soft` (pending), `success`/`success-soft`, `danger`/`danger-soft`; info is `accent`/`accent-soft`, neutral is `raised` with `fg-secondary`.

### Spacing

Everything sits on a 4px grid: Tailwind's spacing scale (`p-1` = 4px, `gap-2` = 8px, `px-3` = 12px, `p-4` = 16px, `mb-6` = 24px, `py-8` = 32px, `py-10` = 40px). No half steps (`p-1.5` only inside small controls like keycaps) and no arbitrary values like `mt-[13px]`.

- Inside controls: 4 to 12. Between items in a list: 4 to 8. Between groups: 12 to 24. Between sections: 32 to 48.
- Page gutters: `px-4` on small screens, `nav:px-8` from the `nav` breakpoint. Content, navbar and footer share one width: max 1280px.
- Card padding `p-4`. Dropdown rows `px-4 py-2` (desktop) or `px-4 py-3` (mobile menu).

### Type

- Family: the system UI stack (`font-sans`), base size 15px, line height 1.5.
- Weights: `font-normal` for text, `font-medium` for headings, buttons, active states and names. `font-semibold` only for the logo. Never `font-bold`.
- Sentence case everywhere. No uppercase labels, no letter spacing on small text, no italic for emphasis.
- Dates and numbers use `tabular-nums` and one format (`formatDateRange` in `lib/format.js`, Indonesian short month: `12 Des 2026 – 14 Des 2026`).

| Use | Size |
| --- | --- |
| Page title (plain `h1`, styled in base) | 28px, `font-medium` |
| Section title (plain `h2`, styled in base) | 20px, `font-medium` |
| Card title, logo | `text-base` to `text-lg` |
| Body | 15px (set on `body`) |
| Card text, secondary copy | `text-sm` (14px) |
| Meta, captions, emails | `text-[13px]` |
| Badges, keycaps, small labels | `text-xs` (12px) |

### Radius

| Class | Value | Use |
| --- | --- | --- |
| `rounded-tag` | 6px | status badges, small tags (keycaps use `rounded`, 4px) |
| `rounded-control` | 8px | buttons, inputs, icon buttons |
| `rounded-card` | 12px | cards, dropdown panels, empty state |

Avatars and the scroller arrows are `rounded-full`. Nothing else is a pill.

### Depth and motion

- Depth comes from `bg-surface` on the page plus a hairline border. Floating things (dropdowns, scroller arrows) use `shadow-float` (`0 8px 24px rgb(0 0 0 / 0.06)`). No colored shadows, no glows.
- One easing curve: `ease-soft` (`cubic-bezier(0.22, 1, 0.36, 1)`). Hover/press `transition-colors duration-150 ease-soft`. Dropdowns use `animate-menu-in` (180ms fade + 4px drop).
- Never `transition-all`, never `hover:scale-*` on cards. Buttons scale to 0.98 on press.
- Add `motion-reduce:animate-none` (or a slower duration) to every animation.

## Components

Reuse these before building new UI. All live in `frontend/src/components/`.

| Component | Props | Notes |
| --- | --- | --- |
| `ActivityCard` | `activity` | 4:3 poster (placeholder shows the category), title, date range, 3 line summary, "Informasi detail" button, `BookmarkButton` |
| `AchievementCard` | `achievement` | 1:1 photo, "rank · level", title, student name; whole card links to `/apresiasits/:id` |
| `HorizontalScroller` | `label`, `children` | one row of cards; swipe, mouse drag, arrow buttons (mouse devices only), keyboard |
| `StatusBadge` | `status` | every registration, achievement and invite status, in Indonesian |
| `Loading` | `label?` | spinner + "Memuat..." |
| `EmptyState` | `title`, `children?` | dashed box with a short message and optional action |
| `RegistrationButton`, `BookmarkButton` | `activity`, `activityId` | filled by #22 and #17 |

Shared class in `index.css`: `.button` (the primary action, 36px tall). Add utilities next to it for layout (`className="button w-full"`). Dashboard/Admin tabs come from `layouts/TabLayout.jsx`.

Helpers: `CATEGORIES` (`lib/categories.js`), `ACHIEVEMENT_LEVELS` (`lib/achievements.js`), `formatDateRange` (`lib/format.js`), `api()` (`lib/api.js`), `useAuth()` (`auth/AuthContext.jsx`).

## Layout

- Pages render inside `RootLayout`: navbar, `<main>` (width and gutters already set), footer. Do not add your own page wrapper with another width.
- One `h1` per page with the page name (the browser tab title comes from `handle.title` in `router.jsx`).
- Mobile first. Breakpoints: `sm` (640px) for two-column content and the footer, custom `nav` (1100px, `nav:`) where the navbar switches to one row. Check every page at 400px wide: nothing may scroll sideways.
- Lists of cards on a page use `grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4`; rows on Home use `HorizontalScroller`.

## Copy

- Indonesian, plain and specific. Short labels: `Cari kegiatan`, not `Cari apa saja...`.
- No exclamation marks, no emoji, no greeting headlines with emoji, no hype words.
- Buttons, labels, headings and captions end without a period. Only multi sentence paragraphs keep periods.
- Error messages come from the API (`ApiError.message`, field errors in `ApiError.errors`); show them as they are.

## Do not

- Raw hex colors or Tailwind's default palette (`gray-*`, `blue-*`), new font families or icon sets without updating this file
- Gradients, glows, colored shadows, glass effects, emoji as icons
- `uppercase` labels, `font-bold`, negative `tracking-*` on small text
- `transition-all`, looping animations on things that are not loading
- A second primary button next to the first one; use a plain text link for the secondary action
- New CSS files or `@apply` rules for one page: use utilities in the page, and tokens in `@theme`
