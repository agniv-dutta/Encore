# IDE Prompt Playbook: Frontend + Full-Stack Integration (Encore Tickets)

Companion to `IDE_PROMPTS.md` (backend). Paste prompts **one phase at a time**, keep the
Red -> Green -> Refactor commit rhythm, and add the AI co-author trailer where AI helped.

> ⚠️ **Submission rule:** the assessment needs your **raw, unedited AI chat exports** in `prompts/`.
> This file is a planning aid, not a replacement. Export every real session untouched
> (redact only secrets / personal data / local paths).

---

## Part A: The design idea (read this first)

### Concept: **"Billposter"**

Most ticketing UIs are a dashboard: a grid of identical rounded cards on a white or dark canvas
with a purple-blue gradient CTA. This one asks a different question: *what does it feel like to
find a gig?* You walk past a wall plastered with posters, pick one, and walk away with a paper stub.

So the whole product is **printed ephemera**:

| Requirement | Metaphor | Why it is more than decoration |
|---|---|---|
| Events dashboard | **The Wall**: overlapping posters, pasted up | The date is the loudest thing on a poster, and that's what people scan for |
| Search & filter | **Pasteboard**: tape tabs, a ruler-style price slider, clerk's slip | Filters feel like tools, not form fields |
| Seats available | **Seat strip**: a row of small squares that stamp out as seats go | Scarcity is *visible*, no number-reading needed |
| Sold out | A big diagonal **rubber stamp** across the poster | Unmissable, and not colour-only |
| Event started | Poster looks **sun-bleached**, stamp says `DOORS CLOSED` | Disabled state that explains itself |
| Book button + ticket count | **Booking slip** (a paper slip slides in), stepper, live total | The quantity decision is the core act, so it gets a real moment |
| My Bookings | **Stub Drawer**: tickets with a perforated tear line | Cancel = **tear along the perforation** |
| Cancelled | Ticket is torn in two halves with a `VOID` stamp | State is physical, so there is no mystery badge |
| Admin | **Stage Door**: dark, monospaced run-sheet | Backstage *should* look different from front-of-house |
| Login required for everything | **Papered-over wall**: decorative posters behind brown paper, "Show your ID" | The API protects the list, so the logged-out view is a teaser, not fake data |

**Brand voice:** terse box-office clerk. "Sorry, that one's gone." Not: "Oops! Something went wrong 😅".

### Palette: risograph inks on newsprint (no blue-purple, no gradients)

```css
/* tokens: put in src/styles/tokens.css, consumed via Tailwind v4 @theme */
:root {
  --paper:       #EDE4CF; /* newsprint, the page */
  --paper-deep:  #DDD1B5; /* folds, shadows, bleached state */
  --ink:         #17140F; /* warm black, all body text */
  --vermilion:   #E4432D; /* concert */
  --pine:        #1E4B3B; /* conference */
  --mustard:     #F0B21A; /* sports */
  --pink:        #F08CB4; /* theatre */
  --stage:       #0F0D0A; /* admin backdrop */
}
```
Rules: text is always `--ink` on paper/mustard/pink/vermilion, and `--paper` on pine/stage.
**Verify every pair >= 4.5:1** (3:1 only for large display text). Category is **never colour-only**
(each also has a glyph + label).

### Type
- **Display:** *Big Shoulders Display* (condensed poster capitals), tight tracking.
- **Accent:** *Instrument Serif* italic, for taglines and the odd flourish.
- **Data:** *IBM Plex Mono*, for prices, codes, seat counts, stamps, timestamps.
- Self-host via `@fontsource/*` (no render-blocking Google CSS). Body copy uses Plex Mono sparingly,
  and a neutral system sans for long text so forms stay readable.

### Texture (CSS3, no images needed)
- **Grain:** inline SVG `feTurbulence` as a fixed overlay at ~6% opacity, `mix-blend-mode: multiply`.
- **Halftone:** `radial-gradient` dot pattern on category bands.
- **Overprint title:** display text with a 2-3px offset duplicate in a second ink (`text-shadow` or
  `::after`), mimicking print misregistration.
- **Deckle edges:** `clip-path: polygon(...)` with slightly irregular points on posters.
- Poster tilt: deterministic from `event.id` (±1.5°), straightens on hover/focus.

### Motion budget (only three signature moments, everything else is instant)
1. **Poster straighten + lift** on hover/focus.
2. **Ticket prints** out of a slot after a successful booking.
3. **Tear** on cancel (press-and-hold, ~700ms, with a one-click keyboard/AT alternative).
Plus a one-time **stamp slam** when a SOLD OUT poster first scrolls into view.
All of it is disabled under `prefers-reduced-motion`.

### The "anti-slop" ban list (give this to the AI)
No purple/blue gradients · no glassmorphism · no Inter-only typography · no uniform
`rounded-2xl shadow-md` card grids · no emoji as icons · no stock illustrations · no
"Supercharge / Seamless / Unlock" copy · no 3-column feature section · no hero with a floating
dashboard screenshot · no generic toast-everything UX · no lorem ipsum.

---

## Part B: Frontend (TDD)

Stack: **Vite + React 18 + TypeScript**, **Tailwind CSS v4** (`@tailwindcss/vite`, tokens via `@theme`),
React Router, TanStack Query, React Hook Form + Zod, date-fns, **Vitest + React Testing Library +
user-event + MSW**. Plain CSS3 for textures/animations. Semantic HTML5.

### F0. Session preamble (paste at the start of EVERY frontend chat)

```
You are pair-programming with me on the FRONTEND of an Event Ticket Booking System (brand: Encore).
Stack: Vite + React 18 + TypeScript, Tailwind CSS v4, React Router, TanStack Query,
React Hook Form + Zod, date-fns, Vitest + React Testing Library + user-event + MSW.
The backend is a FastAPI REST API (JWT auth) already built by me. Repo: /frontend.

DESIGN CONCEPT "Billposter": the app is printed ephemera. Events are posters on a wall; bookings
are paper ticket stubs with a perforated tear line; admin is a dark "stage door" run-sheet.
Palette: paper #EDE4CF, ink #17140F, vermilion #E4432D (concert), pine #1E4B3B (conference),
mustard #F0B21A (sports), pink #F08CB4 (theatre), stage #0F0D0A (admin).
Fonts: Big Shoulders Display (display), Instrument Serif italic (accent), IBM Plex Mono (data).
Voice: terse box-office clerk. No gradients, no glassmorphism, no emoji icons, no stock art,
no generic SaaS conventions, no uniform rounded-card grids.

Rules:
1. STRICT TDD. First write ONLY failing tests (behaviour-focused, via RTL: query by role/label/text,
   never by class or implementation detail) and show them. Stop. I run them and commit RED.
   When I say "green" write the minimum code. Refactor only when I say "refactor".
2. Accessibility is a requirement: semantic HTML, labelled controls, visible 3px focus rings,
   keyboard access for everything (including tear-to-cancel), aria-live for async results,
   contrast >= 4.5:1, never colour-only meaning, respect prefers-reduced-motion.
3. Structure by feature: src/features/{auth,events,bookings,admin}, src/components (design system),
   src/lib (api client, format, time), src/styles. Components are small and typed; no `any`.
4. Server state lives in TanStack Query; UI state stays local; auth in a small context.
5. All network calls go through src/lib/api. Components never call fetch directly.
6. Never trust the client for authorization: hiding admin UI is UX only.
7. Responsive mobile-first (360px up). Test the logic, not pixels.
8. Do not add libraries or features I didn't ask for. Do not edit passing tests.
Acknowledge in one line, then wait for my phase prompt.
```

---

### F1. Scaffold & tooling

**Prompt**
```
Phase F1: scaffold /frontend with Vite + React + TypeScript (strict). Add Tailwind v4 via the Vite
plugin, React Router, TanStack Query, React Hook Form, Zod, date-fns. Add Vitest (jsdom),
React Testing Library, user-event, jest-dom, and MSW (node server wired in a vitest setup file).
Add ESLint (typescript-eslint, jsx-a11y) and Prettier. Path alias @/ -> src/. Scripts:
dev, build, preview, test, test:cov, lint, typecheck.
First write a failing smoke test (src/App.test.tsx): rendering <App/> shows a heading with the
wordmark "Encore". Then, when I say green, make it pass. Create .env.example with
VITE_API_URL=http://localhost:8000 and VITE_CURRENCY=₹.
```
```
git commit -m "chore(frontend): scaffold Vite React TS with Tailwind, Vitest and MSW"
git commit -m "test(app): add failing smoke test for the wordmark"
git commit -m "feat(app): render the Encore wordmark"
```

### F2. Design system (tokens + primitives)

**RED prompt**
```
Phase F2: design system primitives in src/components/. Write failing tests for behaviour:
- <SeatStrip total={n} available={m}/>: renders an accessible summary (role="img" with label
  "m of n seats left"), shows exactly min(n, 40) squares (scale down proportionally when n > 40),
  correct filled/empty ratio, and the label says "Sold out" when m = 0.
- <Stamp text="SOLD OUT"/>: decorative visually but exposes the text to assistive tech once (no
  duplicate announcement); supports tilt prop.
- <Button variant="ink|vermilion|ghost" loading disabled>: native disabled when disabled/loading,
  shows loading label, forwards aria props, never fires onClick when disabled.
- <Field label error hint>: associates label, hint and error via htmlFor/aria-describedby,
  error uses role="alert".
- <CategoryTag category/>: maps each category to colour token + glyph + text label.
- <Countdown to={iso} now?/>: formats "in 3d 4h", "in 5h 10m", "today 19:30", "started 2h ago";
  accepts an injectable `now` for deterministic tests.
Tests only.
```
```
git commit -m "test(ui): add failing tests for SeatStrip, Stamp, Button, Field, CategoryTag, Countdown"
```
**GREEN prompt**
```
Green. Implement the primitives. Also create src/styles/tokens.css (the palette above as CSS vars
and Tailwind v4 @theme entries), src/styles/texture.css (grain overlay, halftone, deckle clip-path,
overprint title, perforation line using a repeating radial-gradient), and self-hosted fonts via
@fontsource. Add a /__kit dev-only route that shows every primitive in every state so I can eyeball it.
```
```
git commit -m "feat(ui): implement Billposter design tokens and primitives"
```
**REFACTOR prompt:** `Refactor: dedupe focus-ring and tilt utilities into Tailwind @utility rules; keep tests green.`

### F3. App shell, routing, auth state

**RED prompt**
```
Phase F3: write failing tests:
- AuthProvider: login(token) stores token (localStorage key "encore.token"), exposes user
  {id, role} decoded from the JWT payload (sub, role, exp); logout() clears it; an expired token
  on load is treated as logged out; malformed token is ignored safely.
- <ProtectedRoute>: anonymous -> redirects to /login and remembers the intended path;
  authenticated -> renders children.
- <AdminRoute>: role "user" sees a "Stage door is staff only" notice (403 page), admin renders children.
- AppShell nav: anonymous sees "Log in" and "Get on the list"; user sees "The Wall", "Stub Drawer",
  "Log out"; admin additionally sees "Stage Door".
- Logged-out home ("/") renders the PAPERED-OVER WALL: decorative placeholder posters (static, no API
  call) behind brown paper with the line "Show your ID to see what's on" and links to log in / register.
- Unknown path -> a 404 in clerk voice with a link home.
Tests only (use MemoryRouter, no real network).
```
```
git commit -m "test(auth): add failing tests for auth context, route guards and shell"
```
**GREEN:** `Green. Implement AuthProvider, ProtectedRoute, AdminRoute, AppShell (mobile: bottom tab bar styled like a strip of tape; desktop: top masthead), routes, and the papered-over landing.`
```
git commit -m "feat(auth): add auth context, route guards, app shell and locked landing"
```

### F4. Register & login pages

**RED prompt**
```
Phase F4: failing tests with MSW handlers for POST /api/auth/register and /api/auth/login:
- Register ("Get on the list"): fields name, email, password (>= 8). Inline field errors on blur/submit
  (Zod). Success -> auto-login flow (call login after register) and redirect to "/wall".
  409 -> "That email's already on the list" on the email field. 422 -> map FastAPI validation
  errors (detail[].loc/msg) onto the right fields. Network failure -> a form-level alert.
- Login ("Back again?"): success stores token and redirects to the originally requested path;
  401 -> one generic message "Name or password doesn't match", never revealing which.
- Submit button is disabled + shows a loading label while pending; double submit is impossible.
- Password field has a show/hide toggle that is keyboard accessible and announced.
Tests only.
```
```
git commit -m "test(auth): add failing tests for register and login forms"
```
**GREEN:** `Green. Implement pages with React Hook Form + Zod and the shared Field/Button. Layout concept: a clipboard "guest list" on paper, not a centred white card.`
```
git commit -m "feat(auth): implement register and login pages"
```

### F5. API client & contract mocks

**RED prompt**
```
Phase F5: src/lib/api. Write failing unit tests:
- request() prefixes VITE_API_URL, sends JSON, attaches "Authorization: Bearer <token>" when a token exists
- non-2xx responses throw ApiError {status, message, fieldErrors?}; message comes from {"detail": string};
  FastAPI 422 arrays {detail:[{loc,msg}]} are normalised to fieldErrors
- 401 on an authenticated request triggers a registered onUnauthorized callback exactly once
  (so the app logs out and redirects), but not for the login endpoint itself
- network errors become ApiError with status 0 and a friendly message
- money arrives as a decimal STRING (e.g. "1499.00"): provide parsePrice() / formatPrice() using
  Intl.NumberFormat with VITE_CURRENCY, no float arithmetic on the wire value for totals shown
  (compute totals with integer minor units)
- query-string builder drops empty/undefined values and encodes dates as ISO UTC
Also create typed endpoint modules (auth, events, bookings) and MSW handlers in src/mocks/ that
mirror the backend contract, including realistic error bodies. Tests first, handlers after green.
```
```
git commit -m "test(api): add failing tests for api client, error normalisation and price helpers"
git commit -m "feat(api): implement api client, typed endpoints and MSW handlers"
```

### F6. The Wall (events list)

**RED prompt**
```
Phase F6: route /wall (protected). Failing tests (MSW + QueryClientProvider per test):
- shows loading skeletons (paper-coloured placeholder posters, aria-busy on the region)
- renders one <article> per event with: huge day number + month, name (as heading), venue, time,
  CategoryTag, price, SeatStrip, and a Countdown ("Doors in 3d 4h")
- the soonest event renders as the large "Tonight's bill" / "Next up" poster
- empty result -> blank wall message "Nothing pasted up yet. Check back."
- API error -> clerk-voice error with a Retry button that refetches
- "Paste up more" button loads the next page and appends (hidden when no more pages)
- poster tilt is deterministic per event id (same id -> same angle across renders)
- region announces result count politely via aria-live (e.g. "12 bills on the wall")
Tests only.
```
```
git commit -m "test(events): add failing tests for the Wall listing states"
```
**GREEN:** `Green. Implement useEvents (infinite query), EventPoster, Wall layout using CSS grid with dense auto-flow (1 col mobile, 2 tablet, 3-4 desktop; first poster spans 2 cols on wide screens). Posters overlap slightly via negative margins on desktop only.`
```
git commit -m "feat(events): implement the Wall with poster cards and pagination"
```
**REFACTOR:** `Refactor: extract poster tilt/seeded-random into src/lib/tilt.ts; ensure poster is one link target plus a separate Book button (no nested interactive elements).`

### F7. Pasteboard (search & filters)

**RED prompt**
```
Phase F7: filters, with ALL state in the URL query string (shareable, back-button friendly). Failing tests:
- search field "Look for a show" (debounced 300ms, fake timers) updates ?q= and refetches via
  GET /api/events/search; clearing all filters falls back to GET /api/events
- category tape tabs (concert/conference/sports/theatre) are a single-select radiogroup with an
  "All" option, arrow-key navigation, aria-checked
- venue text filter; date range via quick chips (Tonight, This weekend, This month) plus custom
  from/to date inputs; price range with TWO accessible number inputs paired with a ruler-style
  dual slider (inputs are the source of truth, the slider is progressive enhancement)
- invalid ranges (min > max, from > to) show an inline error and do NOT call the API
- active filters render as removable "slips" with a "Clear all" action
- on mobile the pasteboard opens as a bottom sheet (dialog with focus trap, Esc closes)
- no results -> "Nothing matches. Loosen a filter?" with one-click clear
Tests only.
```
```
git commit -m "test(events): add failing tests for URL-driven search and filters"
```
**GREEN:** `Green. Implement Pasteboard, useEventFilters (URL <-> state), and wire into the Wall.`
```
git commit -m "feat(events): implement pasteboard search and filter bar"
```

### F8. Booking slip (book N tickets)

**RED prompt**
```
Phase F8: booking flow from a poster. Failing tests:
- "Book" opens a Booking Slip dialog (focus trapped, Esc closes, returns focus to the trigger)
- quantity stepper: starts at 1, min 1, max = seats_available; typing a non-integer, 0, negative or
  > available is corrected/blocked with an inline message; +/- buttons disabled at the bounds
- live total = price x tickets using integer minor units, announced politely (aria-live)
- Confirm calls POST /api/events/:id/book {tickets}; while pending the button is disabled with
  "Printing…"; success shows the printed ticket (booking id, event, qty, total) and updates
  the poster's SeatStrip (invalidate + optimistic decrement that reverts on error)
- Book button is DISABLED (native `disabled`) with a visible reason when: sold out ("Sold out"),
  event already started ("Doors closed"). Disabled posters are not focusable via a dummy trigger,
  and the reason is available to AT (aria-describedby)
- server rejections: 400/409/422 for seats changed meanwhile -> message "Sorry, only k left" and the
  stepper max refreshes; 401 -> logout flow; 404 -> "That show's been taken down"
- hasStarted is derived from a single injectable clock (src/lib/clock.ts)
Tests only.
```
```
git commit -m "test(booking): add failing tests for the booking slip and disabled states"
```
**GREEN:** `Green. Implement BookingSlip with a useBookTickets mutation. Include the "ticket prints from a slot" animation (CSS only, reduced-motion safe).`
```
git commit -m "feat(booking): implement booking slip with ticket quantity and print animation"
```

### F9. Stub Drawer (My Bookings + tear to cancel)

**RED prompt**
```
Phase F9: route /stubs (protected). Failing tests:
- GET /api/bookings/me renders each booking as a ticket: event name, venue, date/time, qty, total,
  booked-at, status, and a short booking code; sorted newest first
- tabs "Upcoming" / "Past & void" (tablist semantics); confirmed+future -> Upcoming;
  cancelled or past -> second tab
- confirmed bookings that can still be cancelled show a "Tear up" control; cancelled/past ones do not
- Tear interaction: pointer press-and-hold ~700ms (fake timers) fills a tear-progress line and then
  fires POST /api/bookings/:id/cancel; releasing early cancels the gesture. Keyboard/AT users get an
  equivalent button "Cancel booking" that opens a confirm dialog. Both paths call the same mutation.
- success: ticket becomes two torn halves with a "VOID" stamp, seat count in cache is refreshed,
  announced via aria-live ("Booking cancelled, 2 tickets returned")
- errors: 409 already cancelled -> sync UI to cancelled; 403/404/400 (event started) -> clear message,
  ticket unchanged
- empty state: "Your drawer's empty. Go find a show." linking to /wall
Tests only.
```
```
git commit -m "test(bookings): add failing tests for stub drawer and tear-to-cancel"
```
**GREEN:** `Green. Implement BookingTicket with perforation + stub, useMyBookings, useCancelBooking, TearToCancel (pointer + keyboard).`
```
git commit -m "feat(bookings): implement stub drawer with tear-to-cancel"
```

### F10. Stage Door (admin)

**RED prompt**
```
Phase F10: route /stage-door (AdminRoute). Dark "run-sheet" theme (--stage background, mono type,
ruled rows). Failing tests:
- run-sheet table of all events with code, name, venue, category, starts, price, seats available/total
  (real <table> with scope headers)
- "Pin up a new bill" form: code, name, venue, category (select), starts_at (datetime-local converted
  to UTC ISO), price, total seats. Zod validation incl. future date, price >= 0, seats >= 1.
  Success -> row appears, form resets. 409 duplicate code -> inline error on the code field
  ("Code already used by another bill"). 403 -> staff-only notice.
- Edit: inline/side-panel edit pre-filled; PUT payload only has changed fields; keeping the same code
  is allowed; 409 mapped to code field; reducing total seats below booked seats surfaces the server message
- Add seats: quick chips (+10, +25, +50) and a custom number input (int >= 1); calls
  POST /api/events/:id/add-seats; row updates seats immediately
- Delete: "Tear down" opens a confirm dialog requiring the user to type the event code; calls DELETE;
  409 (has confirmed bookings) shows the server reason and keeps the row
- timezone: inputs show local time, payloads are UTC, display always converts back
Tests only.
```
```
git commit -m "test(admin): add failing tests for stage door event management"
```
**GREEN:** `Green. Implement admin feature with useAdminEvents mutations and optimistic cache updates that roll back on error.`
```
git commit -m "feat(admin): implement stage door create, edit, delete and add-seats"
```

### F11. Polish, responsiveness, accessibility

```
Phase F11 (audit first, then fix): Review the whole frontend against this checklist and LIST findings
before changing anything:
1. Keyboard-only walkthrough of every flow (no traps, logical order, visible focus)
2. Screen-reader semantics: landmarks, headings order, live regions, dialog roles/labels
3. Contrast of every text/background pair incl. text on halftone/grain (add a solid plate if < 4.5:1)
4. prefers-reduced-motion disables tilt, stamp slam, print and tear animations (functionality intact)
5. 360px, 768px, 1280px layouts; no horizontal scroll; tap targets >= 44px
6. Loading, empty, error states exist for every data view
7. Bundle: route-level code splitting for admin; fonts subsetted; no unused deps
8. No component > ~150 lines without good reason; no duplicated logic
Then implement approved fixes in small commits and add regression tests for anything that was broken.
```
```
git commit -m "refactor(ui): split admin routes and tidy shared hooks"
git commit -m "fix(a11y): restore focus after dialogs and add missing live regions"
git commit -m "feat(ui): honour reduced motion across signature animations"
```

### F12. Frontend quality gate
```
Run: npm run lint && npm run typecheck && npm run test:cov. List uncovered branches in features/*
and propose meaningful tests (behaviour, not line padding). Target >= 85% statements overall and
>= 90% in features/bookings and features/admin. Output a short test-report summary I can paste in the README.
```
```
git commit -m "test(frontend): raise coverage on booking and admin flows"
```

---

## Part C: Full-stack integration

### I0. Integration preamble (paste at the start of each integration chat)

```
We now integrate the finished FastAPI backend (/backend) with the React frontend (/frontend) in one
monorepo. Same rules as before: TDD, small commits, no scope creep. When the contract and the frontend
disagree, FIX THE CONTRACT DELIBERATELY (with a backend test first), don't hack around it in the UI.
Backend: FastAPI + SQLAlchemy + JWT. Frontend: Vite React TS. Prefer generated types over hand-written ones.
Acknowledge in one line, then wait.
```

### I1. Contract gap review (before writing integration code)
```
Compare the OpenAPI schema (GET /openapi.json) with what the frontend assumes. Produce a table of gaps
and proposed fixes. Specifically check: (1) a way for the SPA to learn the current user + role
(propose GET /api/auth/me), (2) event responses carrying server-computed `is_sold_out` and `has_started`
so UI state matches server rules even with clock skew, (3) bookings embed an event summary and `can_cancel`,
(4) consistent error shape {"detail": ...} for 400/401/403/404/409/422, (5) Decimal fields serialise
as strings, (6) pagination envelope {items, total, page, page_size}, (7) all datetimes are UTC ISO-8601
with offset, (8) search filter param names match what the frontend sends.
Do NOT change code yet. List findings and wait for my approval.
```

### I2. Backend contract fixes (TDD, backend repo)
```
For each approved gap: write failing backend tests first (RED), then implement (GREEN). Start with
GET /api/auth/me and the computed is_sold_out / has_started / can_cancel fields. Do not break existing tests.
```
```
git commit -m "test(auth): add failing tests for GET /api/auth/me"
git commit -m "feat(auth): add current-user endpoint"
git commit -m "test(events): add failing tests for computed is_sold_out and has_started"
git commit -m "feat(events): expose server-computed availability flags"
```

### I3. CORS, env and dev proxy
```
Add CORS to FastAPI driven by a CORS_ORIGINS setting (comma-separated, default http://localhost:5173).
Write a failing test first: a preflight OPTIONS from an allowed origin returns the right headers and a
disallowed origin does not. Allow Authorization and Content-Type headers, methods GET/POST/PUT/DELETE.
No wildcard with credentials. Document the env var in .env.example.
```
```
git commit -m "test(core): add failing CORS preflight tests"
git commit -m "feat(core): configure CORS from environment"
```

### I4. Typed client generated from OpenAPI
```
Replace the hand-written frontend API types with generated ones. Add a script that exports the schema
from the backend (python -c "import json; from app.main import app; print(json.dumps(app.openapi()))"
> openapi.json) and runs openapi-typescript to produce src/lib/api/schema.d.ts. Update the endpoint
modules and the MSW handlers to use those types so a backend change breaks `npm run typecheck`.
Add a CI-able check `npm run contract:check` that regenerates types and fails if git diff is non-empty.
```
```
git commit -m "build(contract): generate TypeScript API types from OpenAPI"
git commit -m "refactor(api): use generated types in endpoints and mocks"
```

### I5. Auth lifecycle against the real API
```
Using the real backend (docker or local), verify and fix: token stored after login, expired token ->
automatic logout with a "Session ended, show your ID again" notice, 401 mid-session clears cache
(queryClient.clear()), role from /api/auth/me matches what the UI shows, an admin-only call from a user
token yields the staff-only notice. Write the failing integration-level tests first where they can
run under MSW; list what can only be proven in E2E.
```
```
git commit -m "fix(auth): clear query cache and show notice on session expiry"
```

### I6. Deterministic E2E data
```
Add backend/scripts/seed_e2e.py (idempotent, uses a dedicated e2e database URL) creating:
an admin and a normal user with known credentials from env; 6 future events across all categories;
one SOLD OUT event; one event that STARTED already (insert directly via the repository because the API
rightly forbids creating past events); one event with exactly 2 seats left; one booking for the user.
Add a test for the script. Add `make e2e-seed`.
```
```
git commit -m "test(dev): add failing tests for e2e seed script"
git commit -m "feat(dev): add deterministic e2e seed script"
```

### I7. Playwright end-to-end journeys
```
Set up Playwright in /e2e (or /frontend/e2e) running against the real stack (API + seeded DB + Vite
preview). Write these specs; each must be independent and reset data via the seed script:
1. register -> auto-login -> lands on the Wall
2. login failure shows the generic message; logout works; protected route redirects with return path
3. search by name, category tab, price range, date chip; URL reflects filters; reload keeps them
4. book 2 tickets: slip total correct, SeatStrip decreases, ticket appears in the Stub Drawer
5. sold-out poster: Book is disabled, stamp visible; started event: "Doors closed", disabled
6. requesting more tickets than available is blocked client-side AND rejected server-side when forced
7. cancel via tear (hold) and via keyboard button: seats restored, ticket shows VOID, cancel twice impossible
8. non-admin cannot see Stage Door nav and gets the staff-only page on direct URL
9. admin: create event (duplicate code shows inline error), edit, add 50 seats (poster updates), delete with typed code
10. two browser contexts race for the last 2 seats: exactly one succeeds, seats never negative
11. mobile viewport (375px): bottom tab bar, filters bottom sheet, booking slip usable
Use role/label locators only. Capture trace on failure. Add an axe-core accessibility check on each main page.
```
```
git commit -m "test(e2e): add failing journeys for auth, search, booking and cancellation"
git commit -m "test(e2e): add admin and concurrency journeys"
git commit -m "fix: resolve integration issues surfaced by e2e"
```
(Keep the "fix" commits honest: each one should reference what E2E caught. That is great interview material.)

### I8. Full-stack Docker Compose
```
Extend docker-compose.yml: services db (postgres, healthcheck), api (waits for db, runs alembic upgrade
head, exposes 8000, healthcheck on /health), web (multi-stage build: node build -> nginx serving the SPA
with history-fallback to index.html, runtime API URL via build arg). One `docker compose up --build`
should give a working app, plus `make seed`. Document ports and env in .env.example.
```
```
git commit -m "build(docker): add web service and wire compose healthchecks"
```

### I9. CI pipeline
```
GitHub Actions with jobs: backend (ruff, pytest --cov, junit + html coverage artifacts), frontend (lint,
typecheck, vitest --coverage, contract:check), e2e (compose up, seed, playwright, upload report + traces on
failure). Cache pip and npm. Require all jobs on PRs. Add status badges to the README.
```
```
git commit -m "ci: add backend, frontend and e2e workflows with artifacts"
```

### I10. (Brownie points) Deploy
```
Deploy: Postgres on Neon (or Supabase), API on Render/Fly/Railway (alembic upgrade on release, secrets
via env, CORS_ORIGINS = the frontend origin), frontend on Vercel/Netlify (VITE_API_URL, SPA rewrite to
index.html). Add a seed step for demo data and a read-only demo admin note in the README. Verify the live
URL end-to-end with the Playwright suite pointed at it (read-only subset). Remember free-tier cold starts:
show a friendly "Waking the box office…" state if the first request takes > 3s.
```
```
git commit -m "docs(deploy): document production deployment and environment"
```

### I11. README assembly & final audit
```
Draft the README with: 1) what Encore is and the Billposter concept, 2) architecture diagram (mermaid),
3) setup for backend, frontend and docker, 4) env var table, 5) API summary table, 6) how to run every
test suite, 7) a TEST REPORT section pasted from real runs (pytest summary + coverage %, vitest coverage %,
playwright results), 8) screenshots, 9) a "My AI Usage" section skeleton that I will fill with honest
specifics (tools used, what for, where I overrode or rejected AI output, reflection), 10) design decisions
and trade-offs (e.g. localStorage token vs httpOnly cookie, atomic seat decrement). Do NOT invent results,
leave clearly marked TODOs where real numbers or screenshots are required.
```
Screenshot script prompt:
```
Write a Playwright script e2e/screenshots.ts that logs in as the seeded users and saves full-page and
mobile screenshots (Wall, filters open, booking slip, printed ticket, Stub Drawer, torn ticket, Stage Door,
login, locked landing) into docs/screenshots/ with stable file names.
```

**Final pre-submission audit prompt**
```
Act as a strict reviewer for this assessment. Check against the brief and report PASS/FAIL with evidence:
- every endpoint and business rule in the spec is implemented and tested (unique code, ticket bounds,
  no past booking, booking record fields, cancel rules)
- frontend: register/login, upcoming list, search/filter, Book with quantity + disabled states,
  My Bookings with Cancel, admin add/update/delete + add seats
- git log shows RED (test:) before GREEN (feat:) pairs; commits are small and descriptive
- AI co-author trailer present on AI-assisted commits
- README has explanation, setup, screenshots, test report, "My AI Usage"
- prompts/ contains raw unedited exports of every session (flag anything that looks summarised)
- no secrets committed (.env, tokens), .gitignore sane, first commit date is after the assessment date
- repository is brand new (no reused code from earlier katas)
List gaps in priority order. Do not fix anything yet.
```
```
git bundle create <your-full-name>.bundle --all
git bundle verify <your-full-name>.bundle
```

---

## Quick reference

**Commit types:** `test` = RED · `feat`/`fix` = GREEN · `refactor` · `docs` · `chore` · `build` · `ci`.
RED and GREEN go in **separate** commits.

**Co-author trailer** (two blank lines before it, per the brief; template is `.gitmessage`):
```
feat(booking): implement booking slip with ticket quantity


Co-authored-by: Claude <noreply@anthropic.com>
```

**Phase Definition of Done:** tests green · lint/typecheck clean · keyboard-usable · works at 360px ·
loading/empty/error states present · committed with a message that tells the story.
