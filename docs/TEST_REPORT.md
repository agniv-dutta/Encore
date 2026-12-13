# Encore Test Report

Generated from real local runs on 2026-12-13.

## Backend

- Command: `cd backend && ruff check .`
- Result: passed, no findings.
- Command: `cd backend && pytest --durations=10 --junitxml=../docs/test-report/backend-junit.xml --cov-report=term-missing --cov-report=html:../docs/test-report/backend-htmlcov`
- Result: **114 passed**, 0 failed, 0 skipped.
- Statement/branch coverage: **95.78%** (698 statements, 84 branches, 9 partial branches).
- Warning: the Starlette test client emitted an `anyio` deprecation warning.
- JUnit: [backend-junit.xml](test-report/backend-junit.xml)
- HTML coverage: [backend-htmlcov](test-report/backend-htmlcov/index.html)

Slowest backend tests:

| Duration | Test |
|---|---|
| 6.14s | `tests/test_bookings_me.py::test_get_my_bookings_returns_only_caller_bookings_newest_first_with_event_summary` |
| 4.12s | `tests/test_bookings_me.py::test_cancel_booking_after_event_start_is_rejected_without_state_change` |
| 3.22s | `tests/test_event_flags.py::test_list_and_search_responses_expose_availability_flags` |
| 3.16s setup | `tests/test_bookings_me.py::test_cancel_booking_checks_owner_and_unknown_id_without_mutating_state` |
| 2.97s call | `tests/test_seed_e2e.py::test_creates_accounts_catalogue_and_a_booking` |

Coverage leaves meaningful uncovered branches in `app/core/database.py`, `app/core/security.py`,
`app/core/time.py`, `app/services/auth_service.py`, `app/services/booking_service.py`, and
`app/services/event_service.py`. The branch-complete lines are listed in the HTML report.

## Frontend unit tests

- Commands: `npm run lint`, `npm run typecheck`, `npm run test:cov`, `npm run build`,
  and `npm run contract:check`.
- Unit result: **100 passed**, 0 failed, 0 skipped across 22 test files.
- Coverage: statements **73.54%**, branches **86.14%**, functions **84.92%**, lines **73.54%**.
- Machine-readable report: [frontend-vitest.json](test-report/frontend-vitest.json)
- HTML coverage: [frontend coverage report](../frontend/coverage/lcov-report/index.html)
- Lint: passed with 2 existing `react-refresh/only-export-components` warnings in `AuthContext.tsx`.
- Typecheck: passed.
- Build: passed.
- Contract check: passed; generated OpenAPI and TypeScript schema are in sync.

Slowest frontend tests:

| Duration | Test |
|---|---|
| 3.87s | `StageDoorPage creates a new bill, converts local datetime to UTC ISO, and maps 409 duplicate code` |
| 2.52s | `Pasteboard search and filters debounces search input by 300ms, calls /api/events/search, and falls back to /api/events when cleared` |
| 2.20s | `StubDrawerPage renders bookings sorted newest first with ticket details and Upcoming / Past & void tabs` |
| 2.16s | `RegisterPage shows inline Zod errors on blur/submit for invalid fields` |
| 2.09s | `BookingSlip flow opens Booking Slip dialog from Book button, traps focus, closes on Esc, and restores focus` |

## Browser journeys

- Command: `cd frontend && npm run e2e`
- Result: **12 passed**, 0 failed across Chromium.
- Covered: patron/admin access, admin CRUD, login/register, booking, cancellation, concurrency,
  mobile layout, overbooking rejection, sold-out/started events, URL filters, and title search.

## Screenshots

The screenshot set is available in [docs/screenshots](screenshots/).
