# IDE Final Polish + Submission Prompts: Encore Tickets

Same rules as before: failing test first where behaviour is involved (`test:` commit), then the fix (`fix:`/`feat:`),
AI co-author trailer on AI-assisted commits, and **raw** chat exports in `prompts/`.

---

## 1. Status review (from your 5 screenshots)

### ✅ Working and on-concept
- **The Wall:** 13 live posters with deckle edges, halftone bands, category tags, tilt, "Next up" hero poster, seat strips, doors-in countdown.
- **Pasteboard:** compact (search + category tabs with glyphs + "More filters"), live count "13 bills on the wall". FIX-4/FIX-6 landed.
- **Sold-out poster:** stamp + outlined empty seat strip + faded Book button.
- **Booking slip:** title, price each, seats left, stepper (minus disabled at 1), live total, confirm.
- **Stub Drawer:** FIX-1 resolved. Upcoming/Past tabs with real counts, booking code, qty, total (3 × ₹2,400 = ₹7,200 ✓), tear/cancel controls, cancelled ticket under "Past & void" with a VOID stamp.

### 🟠 Polish issues visible in the screenshots
| ID | Issue | Where |
|---|---|---|
| A | **Long content breaks poster layout**: a very long title runs to ~8 lines, and posters in the same row stretch, leaving the Evening Cricket poster mostly empty with its price/Book pushed off-card | Screenshot 2 |
| B | **Overlap clips content**: the Next-up poster's right edge/tag and time sit under its neighbour; the first poster touches the pasteboard's bottom edge | Screenshot 1 |
| C | **Sold-out clarity**: stamp is small and collides with the THEATRE tag; the disabled button still reads "BOOK" with no reason | Screenshot 1 |
| D | **Price formatting**: free event shows `₹0.00`; `.00` noise everywhere | Screenshot 1 |
| E | **Seed realism**: every event is 18:32 and banners read `DEMO-…` codes, which will look odd in README screenshots | Screenshots 1-2 |
| F | **Seats left** is only visible as a strip, with no number on the poster | Screenshot 1 |
| G | **Stub details**: "Booked" shows a date only (the brief says date **and time**); the cancelled ticket isn't visibly **torn in two** and its perforation looks glitchy; tickets have no category band | Screenshots 4-5 |
| H | **Booking slip** lacks event date/time; slip showed `400 LEFT` while a 3-ticket booking exists for the same event | Screenshot 3 |

> **H check:** if the slip still says 400 after your booking of 3, seats aren't decrementing. If you booked after taking that screenshot, it's fine. Verify in section 3.

### ❓ Not visible in the screenshots (you must verify and screenshot these)
Register/login pages · locked landing · **Stage Door** (create / edit / delete / add seats, duplicate-code error) · 404 page ·
mobile 360px layout · venue/date/price filters · "Paste up more" pagination · over-limit ticket error · keyboard-only flow.
Also note: started events never appear on the Wall (list = upcoming only), so the "Doors closed" state can only be proven by a unit test or a past-inclusive search.

### ❌ Required deliverables still missing (UI can't prove these)
`README.md` (explanation, setup, screenshots, test report, **My AI Usage**) · `prompts/` raw exports (**including your Claude chat**) ·
RED→GREEN git history audit · fresh-repo/first-commit-date check · public repo or verified `.bundle`.
Optional: Docker, CI, deployment.

---

## 2. Polish prompts (frontend)

### Preamble (paste once per chat)
```
FINAL POLISH MODE on a working app (FastAPI backend, React+Vite+TS frontend, Tailwind v4, "Billposter" design:
paper #EDE4CF, ink #17140F, category inks, Big Shoulders Display / Instrument Serif / IBM Plex Mono).
Rules: smallest diffs; write a failing test first for behaviour (RTL, queries by role/label/text); CSS-only
changes need no unit test but must be listed with a manual check; never weaken existing tests; keep a11y,
focus rings and reduced-motion intact; no new dependencies without asking. Report root cause before fixing.
Acknowledge in one line, then wait.
```

### P-A: Poster layout robustness (long content, stretching)
```
Bug: with very long event names/venues the poster grows to ~8 lines and neighbours in the same grid row stretch,
leaving big empty areas with price, seat strip and Book button pushed away from the content.
Failing tests first: EventPoster renders the full name in a `title` attribute and keeps the accessible name
complete; the title is line-clamped to 3 lines and the venue to 2 (assert the clamp class/data attribute and that
full text remains in the DOM for screen readers); the footer (price, seat strip, Book) is always rendered.
Then fix: grid `align-items: start` (or make each poster a flex column with the footer `mt-auto` and a sensible
min-height), `line-clamp` on title/venue, `overflow-wrap: anywhere`, and keep the hero "Next up" poster
height-balanced. List the manual checks: seed's long-name event, 360px, 1280px.
```
```
git commit -m "test(wall): add failing tests for poster text clamping and footer"
git commit -m "fix(wall): clamp long titles and keep poster footers aligned"
```

### P-B: Overlap must never clip content
```
Posters overlap via negative margins, which currently hides part of the Next-up poster's right edge (category
tag and time) and lets the first poster touch the pasteboard.
Fix without losing the pasted-up feel: reduce overlap, ensure overlap only affects empty margin/deckle edge areas
(add inner padding equal to the overlap), keep a z-order where the hovered/focused poster comes to the front,
add margin-top between pasteboard and wall, and disable overlap below the lg breakpoint.
Manual check: no text or tag is ever covered at 1024/1280/1440px.
```
```
git commit -m "fix(wall): prevent poster overlap from clipping text"
```

### P-C: Sold-out and doors-closed clarity
```
Failing tests first for EventPoster/BookButton: sold out -> the disabled button label is "Sold out" (not "Book"),
aria-disabled/disabled and a description exposed; started -> label "Doors closed", disabled; available -> "Book".
The SOLD OUT stamp is large, centred diagonally ACROSS the poster, is announced once, and does not overlap the
category tag. Started posters get the bleached treatment (reduced saturation, not reduced contrast of text).
Then implement. Keep the stamp-slam animation reduced-motion safe.
```
```
git commit -m "test(wall): add failing tests for sold-out and doors-closed labels"
git commit -m "fix(wall): show explicit reasons on disabled book buttons"
```

### P-D: Price and seat-count presentation
```
Failing tests for formatPrice and EventPoster: 0 -> "Free"; whole-rupee amounts show without ".00"
(e.g. "₹850"), amounts with paise show two decimals; thousands separators follow en-IN; totals use integer
minor units. The poster shows a visible mono line "400 left" (and "Last 8 seats" when <= 10% or <= 10 seats) next
to the seat strip, while the strip keeps its accessible label. Apply the same formatter in the booking slip,
Stub Drawer and Stage Door.
```
```
git commit -m "test(format): add failing tests for free price and compact rupee format"
git commit -m "feat(wall): show seats left and tidy price formatting"
```

### P-E: Realistic seed data (for believable screenshots)
```
Update backend/scripts/seed.py (tests first: still idempotent, still covers sold-out, 2-seats-left, started and
long-name events). Use varied start times (19:30, 20:00, 18:00, 21:15, 10:00 for conferences/sports), realistic
event codes (e.g. MUM-CON-001, MUM-CNF-002, MUM-SPT-003, MUM-THR-004) instead of DEMO-*, varied seat counts
(40-2000), and a mix of free and paid prices. Keep ~14 events across all categories, dates spread over ~90 days.
```
```
git commit -m "test(dev): update seed tests for realistic data"
git commit -m "feat(dev): make demo seed data realistic"
```

### P-F: Booking slip completeness
```
Failing tests: the slip shows event date/time (local) and venue, a SeatStrip with "N left", the allowed range
"1 to N", price each, live total; typing above N clamps/blocks with an inline message; Confirm shows
"Printing…" and is disabled while pending; on success the slip transitions to the printed ticket (booking code,
qty, total), the poster's seats-left decreases immediately, and the Stub Drawer cache is invalidated; a server
rejection (seats changed/sold out/started) shows the server message and refreshes the max.
Then implement the missing pieces. Give the slip a paper-notch edge so it reads as a slip, not a generic modal.
```
```
git commit -m "test(booking): add failing tests for slip details and seat refresh"
git commit -m "feat(booking): complete booking slip details and post-booking refresh"
```

### P-G: Stub Drawer details and the torn ticket
```
Failing tests: the ticket shows booked date AND time; the category colour band matches the Wall; a cancelled
ticket renders two halves (upper and stub) marked with data-state="void", is greyscale, shows a VOID stamp, has
no cancel controls, and exposes "Cancelled" to assistive tech; upcoming + confirmed shows "Tear up (hold)" and
"Cancel booking" which opens a confirm dialog; the hold gesture shows progress and is cancellable by early release.
Then fix visuals: clean perforation (single continuous dotted line), torn halves slightly separated and rotated
(+/- 1.5 degrees, reduced-motion safe), two-column ticket grid on >= lg.
```
```
git commit -m "test(bookings): add failing tests for booked time and void ticket state"
git commit -m "fix(bookings): show booked time and render torn void tickets"
```

---

## 3. Verification passes (find what's missing before you submit)

### V-1: Screen-by-screen audit (no code changes)
```
Audit the app against the assessment brief and report PASS/FAIL with evidence (file + test name or manual step)
for EVERY item. Do not change code.
Frontend: register form; login form; dashboard of upcoming events; search by name, venue, category, date range,
price range; Book button with ticket-count chooser, disabled when sold out or started; My Bookings page with
Cancel button only on cancellable bookings; admin UI to add, update, delete events and add seats (duplicate event
code shown clearly); responsive at 360/768/1280; locked landing; 404.
Then list any missing screen or flow in priority order.
```

### V-2: Backend business-rule matrix
```
Check the backend against EVERY business rule and show the test that proves each (add tests where missing,
RED then GREEN): unique event code on create AND update (clear error); tickets must be a whole number >= 1 and
<= seats available (0, -1, 1.5, "a", null, missing, too many) with seats unchanged on every rejection; no booking
of past/started events; booking record stores user, event, tickets, total price at booking time, booked-at, status;
price change after booking doesn't alter old totals; cancel only by owner, only before start, restores seats,
second cancel rejected; add-seats admin only and increases total and available; admin-only on create/update/
delete; every protected route returns 401 without a token. Also test that two bookings for the last seats cannot
oversell, and that seats never go negative.
Report coverage with `pytest --cov` and list uncovered branches in app/services.
```
```
git commit -m "test(booking): fill business rule gaps found in audit"
```

### V-3: Seat accounting sanity (manual, 2 minutes)
1. Note seats left for an event on the Wall.
2. Book 3 → seats left must drop by exactly 3 on the poster and in the slip.
3. Cancel that booking → seats must rise by exactly 3.
4. Admin adds 50 seats → both available and total rise by 50.
5. Try to book 1 more than available → blocked in the UI; forced via API → rejected, seats unchanged.

### V-4: Accessibility and responsive pass
```
Run an accessibility pass and fix the top issues with regression tests: keyboard-only walkthrough of login,
filters, booking slip (focus trap, Esc, focus return), Stub Drawer cancel via keyboard, Stage Door forms;
contrast >= 4.5:1 for text on halftone/grain (add a solid plate if needed); prefers-reduced-motion disables
tilt, stamp slam, print and tear animations; no horizontal scroll at 360px; tap targets >= 44px.
```
```
git commit -m "fix(a11y): address keyboard and contrast issues found in audit"
```

---

## 4. Documentation, evidence and submission

### D-1: Screenshots (do after P-E so data looks real)
Capture at 1280px unless noted: login, register, locked landing, Wall (default), Wall with filters, sold-out poster,
booking slip, printed ticket, Stub Drawer (upcoming), torn/void ticket, Stage Door (table + create form +
duplicate-code error + add seats), 404, **mobile 375px** of Wall/filters/booking slip. Save to `docs/screenshots/`
with stable names. Optional prompt:
```
Write a Playwright script e2e/screenshots.ts that logs in as the seeded admin and user and saves full-page and
mobile screenshots of every screen listed above into docs/screenshots/ with stable file names. No assertions needed.
```

### D-2: Test report (real numbers only)
PowerShell:
```powershell
cd backend
pytest --junitxml=../docs/test-report/backend-junit.xml --cov-report=term-missing --cov-report=html:../docs/test-report/backend-htmlcov
cd ../frontend
npm run test:cov
```
```
Create docs/TEST_REPORT.md from the REAL outputs of the backend and frontend test runs I paste below: counts of
passed/failed/skipped, coverage % (statements/branches), and the slowest tests. Do not invent or round up numbers.
If a suite has failures, list them honestly. Link to the HTML coverage reports.
[paste outputs here]
```
```
git commit -m "docs: add test report from latest backend and frontend runs"
```

### D-3: README
```
Draft README.md with: 1) what Encore is and the Billposter design concept, 2) feature list mapped to the brief,
3) tech stack, 4) architecture overview (mermaid), 5) backend setup and run, frontend setup and run, seed command,
default demo credentials (local only), 6) env var table (.env.example only, no secrets), 7) API summary table,
8) how to run backend and frontend tests, 9) TEST REPORT (link to docs/TEST_REPORT.md + summary),
10) screenshots from docs/screenshots/, 11) design decisions and trade-offs (token in localStorage vs httpOnly cookie,
atomic seat decrement, UTC timestamps, upcoming-only list), 12) known limitations and next steps,
13) a "My AI Usage" skeleton. Leave clearly marked TODOs wherever real numbers, links or screenshots are needed.
Do NOT write the AI-usage content as fact: I will fill it in honestly.
```

### D-4: "My AI Usage" (you write this, here is what to include)
Be specific and honest. Cover:
- **Tools:** list every tool, including **Claude (chat)**, your IDE assistant(s), and any others.
- **How:** Claude (chat) was used for project naming, planning, the **initial backend scaffold**, and the three prompt playbooks (`docs/`); the IDE assistant for tests/implementation; etc.
- **What you reviewed, changed or rejected** (give 2-3 real examples, e.g. the FIX-1 diagnose-first approach).
- **Reflection:** where AI sped you up, where it was wrong, what you'd do differently.
- Keep the playbooks in `docs/` and disclose them. Don't present AI-written plans as your own.

### D-5: `prompts/` folder (strict requirement)
- Export **every** AI session used on this assessment **raw and unedited**: IDE chats (as exported: .md/.json/.jsonl/.txt) **and this Claude chat** (use its share link or export, saved as a link file or full text in `prompts/`, naming the tool).
- Don't summarise, merge or tidy them. You may redact secrets, personal info and local paths only.
- `docs/IDE_PROMPTS*.md` are playbooks, **not** chat history. They don't replace the exports.

### D-6: Git history audit (read-only, then be honest)
```
Review `git log --stat --format=fuller` and report: (1) RED (test:) commits that precede their GREEN (feat:/fix:)
pairs, (2) commits that mix tests and implementation, (3) commits missing the Co-authored-by trailer even though
AI was used, (4) vague or oversized commits, (5) the date of the first commit. Output a table. Do NOT rewrite
history or propose fabricating commits.
```
If the audit finds gaps, **leave the history as is** and mention it plainly in the README (e.g. "scaffold + early
phases were committed together"). Faked RED/GREEN history is worse than imperfect honest history. From now on, keep
RED and GREEN separate.

### D-7: Final hygiene and freeze
```
Final repo hygiene check, report only: no secrets or .env committed (scan history too); .env.example complete;
.gitignore covers venv, node_modules, *.db, coverage output; no leftover debug logs, TODOs or dead code;
`pytest`, `ruff`, `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` all pass; the
seed script works on a fresh clone following only the README; requirements/package locks committed.
```

### D-8: Submit
Checklist:
- [ ] First commit is dated **after** you received the assessment; repo is brand new
- [ ] README complete (explanation, setup, screenshots, test report, **My AI Usage**)
- [ ] `prompts/` has every raw session (IDE **and** Claude chat)
- [ ] All work committed (`git status` clean)
- [ ] Optional: live deployment link in the README

**Public GitHub:** push and share the URL. **Or bundle** (PowerShell, from repo root):
```powershell
git bundle create "Your-Full-Name.bundle" --all
git bundle verify "Your-Full-Name.bundle"
```
It must report the bundle is okay before you upload.

---

## 5. Suggested order (about a day)
1. V-3 seat accounting + V-2 backend matrix (correctness first)
2. P-A → P-C (visible layout/state bugs), then P-D, P-G, P-F
3. P-E seed, then D-1 screenshots
4. V-1/V-4 audits and fixes → D-2 test report → D-3 README → D-4/D-5 AI usage + prompts
5. D-6/D-7 audits → D-8 submit

Optional if time remains: Playwright journeys, Docker Compose, CI, deployment (brownie points).
