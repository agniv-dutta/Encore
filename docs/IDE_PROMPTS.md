# IDE Prompt Playbook: Encore Tickets (Backend)

Paste these into your IDE assistant (Cursor / Copilot Chat / Claude Code) **one phase at a time**.
Each phase is a full Red -> Green -> Refactor cycle. **Commit after every step.**

> ⚠️ Submission rule: the assessment wants your **raw, unedited AI chat history** in `prompts/`.
> This playbook is a planning aid. It is NOT a substitute. Export each real IDE session
> (as .md/.json/.txt, or share links) into `prompts/` without summarising or editing.
> Redact only secrets / personal info / local paths.

---

## 0. Session preamble (paste at the start of EVERY new chat)

```
You are pair-programming with me on a TDD kata: an Event Ticket Booking System.
Stack: Python 3.11+, FastAPI, SQLAlchemy 2.0, pytest, SQLite (dev/test) / PostgreSQL (prod).
Repo layout (backend/): app/{api,core,models,schemas,services,repositories}, tests/.

Non-negotiable rules:
1. STRICT TDD. First write ONLY failing tests and show me them. Stop. I will run them and
   commit as RED. Only when I say "green" write the minimum code to pass. Then refactor
   only when I say "refactor".
2. Layering: routers (HTTP only) -> services (business rules) -> repositories (DB access).
   Business rules must live in services, never in routers. Apply SOLID; inject dependencies.
3. Tests must be meaningful: happy path, validation errors, auth/permission errors, edge cases.
   Assert both the HTTP response and the resulting DB state (e.g. seats unchanged on failure).
4. Clear error responses: {"detail": "<human readable message>"} with correct status codes
   (400/401/403/404/409/422).
5. Store all datetimes as timezone-aware UTC. Money as Decimal (Numeric(10,2)), never float.
6. Add concise docstrings and comments explaining WHY, not what.
7. Do not add features I did not ask for. Do not change existing passing tests.
Existing fixtures: `client` (TestClient with isolated SQLite) and `db_session` in tests/conftest.py.
Acknowledge these rules in one line, then wait for my phase prompt.
```

---

## Phase 0: Health check (the scaffold already has the RED test)

**RED**: nothing to write; `tests/test_health.py` already fails with 404. Commit it.
```
git commit -m "test(health): add failing health check test"
```
**GREEN prompt:**
```
Green. Add GET /health returning {"status": "ok"} using an APIRouter in app/api/health.py,
registered in create_app(). Minimum code only.
```
```
git commit -m "feat(health): implement health endpoint"
```

---

## Phase 1: Domain models

**RED prompt:**
```
Phase 1: ORM models. Write failing tests in tests/test_models.py for three SQLAlchemy models,
persisted via db_session:
- User: id, email (unique, lowercase), full_name, password_hash, role ("user"|"admin", default "user"), created_at
- Event: id, code (unique), name, venue, category (concert|conference|sports|theatre), starts_at (UTC datetime),
  ticket_price Decimal(10,2), total_seats int, seats_available int, created_at
- Booking: id, user_id FK, event_id FK, tickets int, total_price Decimal(10,2), booked_at,
  status ("confirmed"|"cancelled")
Test: defaults, unique email, unique event code (IntegrityError), relationships, CHECK constraints
(seats_available >= 0, tickets >= 1). Use enums for category/role/status. Tests only.
```
```
git commit -m "test(models): add failing tests for User, Event and Booking models"
```
**GREEN prompt:** `Green. Implement the models in app/models/ and import them in app/models/__init__.py so Base.metadata sees them.`
```
git commit -m "feat(models): add User, Event and Booking ORM models"
```

---

## Phase 2: Auth: register & login (JWT)

**RED prompt:**
```
Phase 2: authentication. Write failing tests (tests/test_auth.py) for:
- POST /api/auth/register {email, password, full_name} -> 201, returns user (never the password/hash)
- duplicate email (case-insensitive) -> 409 with clear message
- weak/invalid input (bad email, password < 8 chars) -> 422
- password is stored hashed (bcrypt), not plaintext
- the email equal to settings.admin_email is registered with role "admin", others "user"
- POST /api/auth/login {email, password} -> 200 {access_token, token_type:"bearer"}
- wrong password / unknown email -> 401 with the SAME generic message (no user enumeration)
- JWT contains sub (user id), role, exp; expired or tampered tokens are rejected (use freezegun)
Also unit-test the security helpers (hash/verify password, create/decode token) in tests/test_security.py.
Tests only.
```
```
git commit -m "test(auth): add failing tests for register, login and JWT helpers"
```
**GREEN prompt:** `Green. Implement app/core/security.py, repositories/user_repository.py, services/auth_service.py, schemas/auth.py and api/auth.py. Minimum code.`
```
git commit -m "feat(auth): implement registration, login and JWT issuing"
```
**REFACTOR prompt:** `Refactor: remove duplication, make sure the router holds no business logic, and keep all tests green.`
```
git commit -m "refactor(auth): move business rules into AuthService"
```

---

## Phase 3: Auth dependencies (current user + admin guard)

**RED prompt:**
```
Phase 3: write failing tests for dependencies get_current_user and require_admin, exercised through
a small throwaway protected route registered only in the tests:
- no token -> 401, malformed/expired token -> 401, valid token for a deleted user -> 401
- valid user token on admin route -> 403 with clear message; admin token -> 200
```
```
git commit -m "test(auth): add failing tests for current-user and admin guards"
```
**GREEN:** `Green. Implement app/api/deps.py with get_current_user and require_admin.`
```
git commit -m "feat(auth): add get_current_user and require_admin dependencies"
```

---

## Phase 4: Events: create / update / delete (admin) + unique code

**RED prompt:**
```
Phase 4: write failing tests (tests/test_events_admin.py):
- POST /api/events (admin) -> 201 with all fields; seats_available == total_seats on creation
- non-admin -> 403; anonymous -> 401
- duplicate event code -> 409 "Event code already exists" (case-insensitive compare)
- validation: price >= 0, total_seats >= 1, starts_at must be in the future on creation, valid category -> 422
- PUT /api/events/{id} (admin): updates fields; changing code to another event's code -> 409;
  keeping its own code is OK; 404 for unknown id
- changing total_seats must not make seats_available negative (reject if booked seats > new total)
- DELETE /api/events/{id} (admin) -> 204; 404 if missing; decide + test behaviour when the event has
  confirmed bookings (reject with 409)
Tests only.
```
```
git commit -m "test(events): add failing tests for admin event create, update and delete"
```
**GREEN:** `Green. Implement repository, EventService (rules live here) and router.`
```
git commit -m "feat(events): implement admin event management with unique code rule"
```

---

## Phase 5: Events: list upcoming & search

**RED prompt:**
```
Phase 5: write failing tests (tests/test_events_query.py), authenticated users only:
- GET /api/events returns only upcoming events (starts_at > now), ordered by starts_at asc;
  use freezegun for "now"
- pagination: ?page=1&page_size=10 with a total count in the response
- GET /api/events/search with optional combinable filters: q (name contains, case-insensitive),
  venue, category, date_from, date_to, min_price, max_price
- each filter alone, combinations, no matches -> empty list (200), invalid ranges (min>max, from>to) -> 422
- IMPORTANT: route order, "/search" must not be captured by "/{id}"
Tests only.
```
```
git commit -m "test(events): add failing tests for upcoming list and search filters"
```
**GREEN:** `Green. Implement list + search with a composable query builder in the repository.`
```
git commit -m "feat(events): add upcoming events listing and multi-filter search"
```

---

## Phase 6: Booking tickets (core business rules)

**RED prompt:**
```
Phase 6: write failing tests (tests/test_booking.py) for POST /api/events/{id}/book {"tickets": n}:
- success -> 201, booking stored with user, event, tickets, total_price = price_at_booking * tickets,
  booked_at, status "confirmed"; event.seats_available decreases by n
- price snapshot: changing the event price LATER does not change an existing booking's total
- tickets = 0, negative, 1.5, "abc", missing -> rejected with clear error, seats unchanged, no booking row
- tickets > seats_available -> rejected, seats unchanged
- booking exactly the remaining seats succeeds and leaves 0; next booking is rejected (sold out)
- event already started (use freezegun) -> rejected; unknown event -> 404; anonymous -> 401
Tests only.
```
```
git commit -m "test(booking): add failing tests for booking creation and validation rules"
```
**GREEN prompt:**
```
Green. Implement BookingService. Seat decrement MUST be atomic and race-safe:
use a single conditional UPDATE (UPDATE events SET seats_available = seats_available - :n
WHERE id=:id AND seats_available >= :n) and check rowcount, inside one transaction together
with the booking insert. Do not read-then-write.
```
```
git commit -m "feat(booking): implement ticket booking with atomic seat decrement"
```
**RED (bonus):** `Add a test proving two sequential bookings of the last seats cannot oversell, and a threaded test if feasible on SQLite file DB.`
```
git commit -m "test(booking): add oversell protection test"
```

---

## Phase 7: Admin add seats

**RED prompt:**
```
Phase 7: failing tests for POST /api/events/{id}/add-seats {"seats": 50}:
admin only (403/401), increases BOTH seats_available and total_seats, seats must be an int >= 1 (422),
unknown event -> 404, adding seats to a sold-out event makes it bookable again, past events -> reject.
```
```
git commit -m "test(events): add failing tests for admin add-seats"
```
**GREEN:** `Green. Implement add-seats in EventService using an atomic UPDATE.`
```
git commit -m "feat(events): implement admin add-seats endpoint"
```

---

## Phase 8: My bookings & cancellation

**RED prompt:**
```
Phase 8: failing tests (tests/test_bookings_me.py):
- GET /api/bookings/me returns only the caller's bookings, newest first, includes embedded event
  summary (name, venue, starts_at) and a computed `can_cancel` flag
- POST /api/bookings/{id}/cancel: owner only (another user -> 403, unknown -> 404), allowed only
  before the event starts, sets status "cancelled", returns tickets to seats_available,
  cancelling twice -> 409, cancelling after event start -> rejected, seats unchanged on any rejection
Tests only.
```
```
git commit -m "test(booking): add failing tests for my-bookings and cancellation"
```
**GREEN:** `Green. Implement. Cancellation restores seats atomically in the same transaction.`
```
git commit -m "feat(booking): implement my-bookings listing and cancellation"
```

---

## Phase 9: Hardening & quality gates

**Prompt 9a (consistency):**
```
Review the whole backend for: business logic leaking into routers, duplicated validation, inconsistent
error shapes/status codes, naive datetimes, float money, missing docstrings. List findings first,
do NOT change code until I approve. Keep all tests green.
```
```
git commit -m "refactor: unify error handling and extract shared validation"
```
**Prompt 9b (coverage):**
```
Run pytest --cov. List uncovered lines/branches and propose meaningful tests (not trivial padding).
Target >= 90% with branch coverage.
```
```
git commit -m "test: raise coverage with edge-case tests"
```
**Prompt 9c (seed + admin):** `Add scripts/seed.py that creates an admin (from env) and ~10 sample events across all categories. Write a test for it.`
```
git commit -m "feat(dev): add seed script for demo data"
```

---

## Phase 10: Tooling (CI, Docker, migrations)

```
Add (one commit each, with sensible verification):
1. Alembic migrations replacing create_all for non-test environments.
2. docker-compose.yml: postgres + api, healthcheck, env from .env.
3. .github/workflows/ci.yml: ruff + pytest with coverage on push/PR, upload htmlcov artifact.
```
```
git commit -m "build(db): add Alembic migrations"
git commit -m "build(docker): add docker-compose with Postgres"
git commit -m "ci: add lint and test workflow"
```

---

## Phase 11+: Frontend (we'll write these next)
React + Vite + TypeScript + Tailwind, React Router, TanStack Query, Vitest + React Testing Library.
(Prompts to be added once the backend is green.)

---

## Handy reminders

**Commit convention** (Conventional Commits): `test:` = RED, `feat:`/`fix:` = GREEN, `refactor:` = REFACTOR.
Keep RED and GREEN as **separate commits**; the reviewers look for this in `git log`.

**AI co-author trailer**: add it on every commit where AI helped. The spec asks for two empty
lines before the trailer. A template is in `.gitmessage`:
```
git config commit.template .gitmessage
```
Example:
```
feat(booking): implement ticket booking with atomic seat decrement

Used Claude to draft the service; I wrote the conditional UPDATE and
reviewed the transaction boundaries myself.


Co-authored-by: Claude <noreply@anthropic.com>
```
Only add the trailer when AI was actually involved, and be honest in the README "My AI Usage" section.

**Submission checklist:** public repo or `git bundle`, README (explanation, setup, screenshots,
"My AI Usage", test report), raw chat exports in `prompts/`, first commit dated after you
received the assessment, brand-new repo.
