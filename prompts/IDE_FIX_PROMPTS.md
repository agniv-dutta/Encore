# IDE Fix Prompts: Encore Tickets (gaps found from screenshots + uvicorn log)

Use after the build phases in `IDE_PROMPTS.md` and `IDE_PROMPTS_FRONTEND_FULLSTACK.md`.
Same rules: **reproduce with a failing test first (RED, `test:` commit), then fix (GREEN, `fix:` commit)**.
Add the AI co-author trailer on AI-assisted commits, and export these sessions **raw** into `prompts/`.

---

## 1. Triage: what the evidence shows

| # | Observation (evidence) | Likely cause | Severity |
|---|---|---|---|
| 1 | **Stub Drawer stuck on "Opening the drawer…"**, tabs show `(0)` (screenshot 2). The uvicorn log contains `/api/auth/me` and `/api/events` calls but **no `GET /api/bookings/me` at all** | Query never fires (`enabled` depends on a field that is `undefined`, e.g. `/me` shape mismatch) **or** the page treats a disabled/pending query as "loading" forever (TanStack v5: `isPending` is true for disabled queries). Possibly backend Phase 8 isn't built yet | 🔴 P0 |
| 2 | Wall shows **0 bills** for `theatre` (screenshot 1); log shows all four category searches returned 200 | Probably an **empty/under-seeded DB**, so you can't see posters, book, or judge the design | 🔴 P0 |
| 3 | Category tabs: **All/Concert/Conference/Sports are mustard, Theatre is black** | Selected state is "black" while unselected are all one colour, so category colour-coding is lost and "All" looks like a category | 🟠 P1 |
| 4 | **Two separate sliders** under Min/Max price, one with an empty track and one solid black; max placeholder `10000` is hardcoded | Not a dual-thumb ruler; bounds not derived from real data | 🟠 P1 |
| 5 | Pasteboard panel fills the whole first screen; the posters (the point of the page) are pushed below the fold | Filters should be compact/collapsible, results first | 🟠 P1 |
| 6 | Search calls are `/api/events/search?category=x` with **no `page`/`page_size`**, while the list uses `?page=1&page_size=10` | Search and list contracts are inconsistent, so "Paste up more" and totals may break under filters | 🟠 P1 |
| 7 | Header shifts ~9px between pages (logo at x=330 vs 339) | Scrollbar appears on one page only (layout shift) | 🟡 P2 |
| 8 | Tab counts `(0)` render while data is still loading | Counts derived from an empty array before load | 🟡 P2 |
| 9 | The UI is flat beige: no grain, halftone, deckle edges, tilt or perforation visible yet | Concept's signature pieces not built or not visible in these states | 🟡 P2 |
| 10 | Repeating `GET /health 200` then `GET /v1/models 404` every few seconds | **Not your app.** Something on your machine (very likely an IDE AI extension or local-LLM probe) scans `localhost:8000` for an OpenAI-compatible server. Harmless | ⚪ Info |

Also good news from the log: CORS preflights return 200, register → login → `/api/auth/me` → `/api/events`
works end-to-end, and the single `401` is just a login attempt before registering.

---

## 2. Fix-mode preamble (paste at the start of each fix chat)

```
We are in FIX MODE on a working repo (FastAPI backend in /backend, React+Vite+TS frontend in /frontend).
Rules:
1. Diagnose before changing anything. State the root cause in <= 3 lines with evidence from the code.
2. Reproduce with a FAILING test first and show it. Stop for me to commit RED. Only then write the minimal fix.
3. Smallest possible diff. No unrelated refactors, no new dependencies unless I approve.
4. Never delete or weaken an existing test to make something pass.
5. Keep the Billposter design language (paper #EDE4CF, ink #17140F, vermilion/pine/mustard/pink by category,
   Big Shoulders Display / Instrument Serif / IBM Plex Mono). No gradients, no generic SaaS styling.
6. Accessibility stays intact: labelled controls, visible focus, aria-live for async states, reduced motion.
Acknowledge in one line, then wait for my fix prompt.
```

---

## 3. P0 fixes

### FIX-1: Stub Drawer never finishes loading

**Step 1: Diagnose (no code changes)**
```
Bug: the Stub Drawer page (/stubs) is stuck on "Opening the drawer…" and the tab counts show (0).
Evidence: the backend access log shows GET /api/auth/me and GET /api/events succeeding, but there is NO
request to GET /api/bookings/me at all, so the query probably never fires.
Without changing code, inspect useMyBookings, the StubDrawer page, AuthProvider and the bookings API module.
Report: (a) the exact condition under which the query is enabled, (b) what the loading branch checks
(isLoading vs isPending vs isFetching, and whether it handles status 'error'), (c) whether the user id/role
read from /api/auth/me matches the actual response keys, (d) whether the backend GET /api/bookings/me route
exists and is mounted with the prefix the frontend calls. Rank hypotheses by likelihood and tell me what to
look at in the browser Network tab to confirm.
```
Check the backend yourself (PowerShell; adjust credentials/body to your login contract):
```powershell
$t = (Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/api/auth/login `
  -ContentType 'application/json' -Body '{"email":"you@example.com","password":"yourpassword"}').access_token
Invoke-RestMethod -Uri http://127.0.0.1:8000/api/bookings/me -Headers @{ Authorization = "Bearer $t" }
```
A `404` here means backend Phase 8 isn't built: do it first with `IDE_PROMPTS.md` Phases 6-8
(booking → add-seats → my-bookings/cancel), then return.

**Step 2: RED**
```
Write failing tests (src/features/bookings/StubDrawer.test.tsx, MSW + QueryClientProvider) that reproduce the bug:
1. On mount with an authenticated user, GET /api/bookings/me is requested exactly once with the
   Authorization header (spy on the MSW request).
2. Response [] -> shows the empty state "Your drawer's empty. Go find a show." (NOT the loading text).
3. Response with 2 bookings -> renders 2 tickets; tab counts reflect them.
4. Response 500, 404 and a network error -> shows an error with role="alert" and a Retry button; clicking
   Retry refetches. It must never stay on the loading text.
5. While loading: region has aria-busy="true", a ticket-shaped skeleton is shown, and tab counts are NOT
   rendered as (0) (hide or show "…").
6. If the auth user is still resolving, the page waits (loading) but resolves once the user arrives.
7. The bookings API module validates the response with a Zod schema; a malformed payload produces a clear
   error state instead of `undefined` crashes.
Tests only.
```
```
git commit -m "test(bookings): add failing tests reproducing stuck stub drawer loading"
```

**Step 3: GREEN**
```
Green. Fix the root cause you identified (e.g. derive `enabled` from a reliably-present token/user id, correct
the /me field mapping, use isPending/fetchStatus correctly, add error and empty branches). Add the Zod
response schema in the bookings API module. Minimal diff, all tests green.
```
```
git commit -m "fix(bookings): load my bookings reliably and surface empty and error states"
```

### FIX-2: Make sure the backend bookings contract is real (only if FIX-1 showed 404/500)
```
Write failing backend tests (tests/test_bookings_me.py) for GET /api/bookings/me: a brand-new user gets 200 with
an empty list; only the caller's bookings are returned, newest first; each item embeds an event summary
(id, name, venue, starts_at) and `can_cancel`; anonymous -> 401. Then implement minimally.
```
```
git commit -m "test(booking): add failing tests for my-bookings contract"
git commit -m "feat(booking): implement my-bookings endpoint"
```

### FIX-3: Seed demo data so the Wall isn't empty
```
Phase: dev seed. Write failing tests for backend/scripts/seed.py (add scripts/__init__.py so it runs as
`python -m scripts.seed` on Windows), then implement. It must be idempotent (re-running creates no duplicates;
match on event code) and create:
- an admin and a normal user (credentials from env, with safe defaults for local dev)
- ~14 events spread across ALL four categories, dates from tomorrow to ~90 days out, prices spread widely
  (free-ish to premium) so price filters can be exercised
- one SOLD OUT event, one with exactly 2 seats left, one that has ALREADY STARTED (insert via the repository,
  since the API correctly rejects past events), and one with a very long name/venue to test layout
- realistic names/venues (Mumbai venues are fine), no lorem ipsum
Print a short summary of what it created. Document it in the README.
```
```
git commit -m "test(dev): add failing tests for idempotent seed script"
git commit -m "feat(dev): add demo seed script covering all event states"
```
Run: `cd backend; python -m scripts.seed`

---

## 4. P1 fixes (UX and contract)

### FIX-4: Category tabs: colour logic and selected state
```
Bug: on the Wall, the category tabs All/Concert/Conference/Sports all render mustard while the selected one
(Theatre) is black. Colour carries no meaning and "All" looks like a category.
Write failing tests first: it is a radiogroup; exactly one option has aria-checked="true"; unselected options
are neutral (paper with ink outline); the selected option shows its category identity (glyph + label) with
aria-checked; "All" has no category colour; arrow keys move selection; each option shows a glyph + text
(colour is never the only signal).
Then implement: unselected = paper/outline with a small category-coloured marker (vermilion=concert,
pine=conference, mustard=sports, pink=theatre); selected = filled with that category colour, ink text
(cream on pine), 3px ink border; "All" selected = ink fill. Verify contrast >= 4.5:1.
```
```
git commit -m "test(filters): add failing tests for category tab semantics"
git commit -m "fix(filters): use category colours only for the selected tab"
```

### FIX-5: Price range control
```
Bug: the price filter renders two independent sliders (one under Min, one under Max), with a hardcoded max
of 10000 and inconsistent track fills.
Write failing tests: a single dual-thumb range where the two number inputs are the source of truth;
thumbs cannot cross; arrow keys adjust by one step (Shift = 10 steps); typing a value updates the thumb and
the URL (?min_price=&max_price=); min > max shows an inline error and makes NO API call; bounds come from
props (derived from the data/seed, not hardcoded); formatted with the configured currency; fully usable
with keyboard and screen reader (each thumb has a label and aria-valuemin/max/now/text).
Then implement as a ruler-style control with a filled track BETWEEN the thumbs, using two overlapped native
range inputs (progressive enhancement). Expose price bounds either from a lightweight endpoint
(e.g. GET /api/events/price-range, with a backend test) or a documented sensible default.
```
```
git commit -m "test(filters): add failing tests for dual-thumb price range"
git commit -m "fix(filters): replace twin sliders with a single dual-thumb price ruler"
```

### FIX-6: Pasteboard layout: results first
```
UX bug: the filter panel takes the whole first screen so no posters are visible without scrolling.
Write failing tests: on desktop the pasteboard is a compact one-row bar (search + category tabs) with a
"More filters" toggle (aria-expanded) that reveals venue/date/price; active filters appear as removable slips
beside the result count; the count is announced via aria-live; on mobile the full pasteboard opens as a
bottom-sheet dialog (focus trapped, Esc closes). Filter state remains in the URL.
Then implement. Goal: at 1280x720 at least one full row of posters is visible above the fold, with the
pasteboard optionally sticky under the masthead (never covering content).
```
```
git commit -m "test(filters): add failing tests for compact collapsible pasteboard"
git commit -m "fix(ui): make the pasteboard compact so posters lead the page"
```

### FIX-7: Search vs list contract consistency
```
Inconsistency: GET /api/events uses ?page=1&page_size=10 but GET /api/events/search is called with only
?category=... Review both endpoints and the frontend hooks. Decide ONE envelope {items,total,page,page_size}
for both and make search accept page/page_size (same defaults and max).
Write failing BACKEND tests (pagination on search, total counts respect filters, page beyond range returns
empty items, invalid page/page_size -> 422, filter combinations still work) and failing FRONTEND tests
("Paste up more" appends the next page under active filters; changing a filter resets to page 1; total drives
the "N bills on the wall" count). Then implement minimally on both sides and regenerate the OpenAPI types
if you already added contract:check.
```
```
git commit -m "test(events): add failing tests for paginated search"
git commit -m "feat(events): paginate search with the same envelope as list"
git commit -m "fix(events): keep pagination consistent under active filters"
```

---

## 5. P2 fixes (polish)

### FIX-8: Layout shift, scrollbar, and base finish
```
Polish with tests where behaviour is involved:
- Eliminate the ~9px header shift between routes: add `scrollbar-gutter: stable` on html (and verify with a
  note on how to check it).
- Style the scrollbar to the palette (scrollbar-color / ::-webkit-scrollbar), keep it usable.
- ::selection in vermilion with ink text; color-scheme: light; theme-color meta in paper.
- Per-route document.title ("The Wall · Encore", "Stub Drawer · Encore") via a tiny useDocumentTitle hook
  (write the failing hook test first), and a favicon in the brand (a ticket-stub glyph as SVG).
- Tab counts show "…" until data has loaded (covered by FIX-1 test 5; confirm).
```
```
git commit -m "fix(ui): stabilise scrollbar gutter and add themed finish"
git commit -m "feat(ui): set per-route document titles and brand favicon"
```

### FIX-9: Billposter fidelity audit (the concept isn't visible yet)
```
Audit (no code changes yet): compare the current UI with the Billposter concept and list what is MISSING or
too subtle, then rank by visual impact. Checklist: paper grain overlay, halftone on category bands, deckle-edge
posters, deterministic per-id tilt that straightens on hover, overlapping poster layout on desktop only,
overprint misregistration on poster titles, seat-strip squares, SOLD OUT / DOORS CLOSED stamps, perforated
tickets with a stub, torn-halves cancelled state with VOID stamp, bleached state for started events,
clerk-voice microcopy in every empty/error/loading state, reduced-motion fallbacks, readable text on textured
backgrounds (>= 4.5:1, add a solid plate where needed).
For each gap propose the smallest CSS/component change and the test (if behavioural). Wait for my approval.
```
```
git commit -m "feat(ui): add paper grain and deckle edges to posters"
git commit -m "feat(ui): add stamps for sold-out and started events"
git commit -m "feat(ui): add perforation and void state to tickets"
```

### FIX-10: Quiet the log noise (optional)
First, the `GET /health` + `GET /v1/models` pairs are **not from Encore**. Quick check: stop uvicorn, run it on
`--port 8001` (update `VITE_API_URL`), and see whether the probes follow. If you want cleaner logs:
```
Add a logging filter that drops uvicorn access-log lines for GET /health only (keep every other request, and keep
errors). Write the failing test first using caplog: a /health request produces no access log record, other paths
still do. Wire it in create_app() or logging config, and document it in the README.
```
```
git commit -m "test(core): add failing test for health access-log filter"
git commit -m "feat(core): filter health-check requests from access logs"
```

---

## 6. Re-verification checklist (do after each fix)

- [ ] `cd backend; pytest`: green, coverage not lower
- [ ] `cd frontend; npm run test; npm run lint; npm run typecheck`: clean
- [ ] Browser Network tab: `/stubs` fires `GET /api/bookings/me` once and renders ticket, empty or error state
- [ ] Wall shows posters in every category after seeding; sold-out, started and 2-seats-left cases visible
- [ ] Switching routes doesn't shift the header; keyboard-only pass over filters works
- [ ] 360px viewport: pasteboard is a bottom sheet, posters are one column, no horizontal scroll
- [ ] New screenshots taken for the README (Wall, filters, booking slip, ticket, Stub Drawer, Stage Door)

## Reminders
- Keep RED and GREEN as **separate commits**, so your history shows the bug being caught and fixed.
- These fix sessions belong in `prompts/` **as raw exports**, not summarised.
- In "My AI Usage", note the diagnose-first approach for FIX-1 and where you overrode the AI's first guess.
