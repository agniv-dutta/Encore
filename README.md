# Encore Tickets

Encore is an event ticket booking system built around the **Billposter** idea: events are posters on a wall, bookings are printed ticket stubs, and administration happens backstage at the Stage Door. The frontend is a React single page app; the API is FastAPI with SQLAlchemy, JWT authentication, and PostgreSQL support.

## Architecture

```mermaid
flowchart LR
    Browser -->|React SPA| Web[Nginx / Vite]
    Web -->|/api proxy| API[FastAPI]
    API -->|SQLAlchemy| DB[(PostgreSQL)]
    API --> Auth[JWT authentication]
```

## Start the application

### Docker Compose

Run `docker compose up --build` from the repository root and open <http://localhost:5173>. Compose starts PostgreSQL, waits for its health check, applies Alembic migrations in the API container, then starts the frontend. Nginx serves the SPA with history fallback and proxies `/api` and `/health` to FastAPI. The API is also available at <http://localhost:8000/docs>.

Load the deterministic browser-test fixtures with `make e2e-seed`. This command targets `backend/e2e.db` by default; set `E2E_DATABASE_URL` to a dedicated test database when needed. The seed script deletes bookings and events in its target database, so never point it at development or production data.

### Local development

1. From `backend`, create/activate a virtual environment, install `requirements-dev.txt`, copy `.env.example` to `.env`, and run `alembic upgrade head` then `uvicorn app.main:app --reload`.
2. From `frontend`, run `npm ci` and `npm run dev`. Vite proxies `/api` to `http://localhost:8000` by default.

The browser reserves a stable scrollbar gutter to prevent the masthead shifting between routes. To check it, compare the logo's horizontal position on `/wall` and `/stubs` while one route has vertical overflow and the other does not.

To populate the local database, run `python -m scripts.seed` from `backend`. It is safe to rerun: users are matched by email and events by event code. The script creates an admin, a regular demo user, and 14 events across all categories, including sold-out, low-inventory, started, and long-title examples. Set `ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_USER_EMAIL`, and `SEED_USER_PASSWORD` to override the local demo credentials before seeding.

The Wall derives price ruler bounds from the loaded event data. Before the first page arrives, it uses a local fallback of 0–12,500, matching the demo catalogue's seeded price range.

## Environment variables

| Variable | Used by | Purpose |
|---|---|---|
| `DATABASE_URL` | API | SQLAlchemy connection; Compose points to its Postgres service |
| `JWT_SECRET` | API | Signing secret, at least 32 characters |
| `JWT_ALGORITHM` | API | JWT signing algorithm (default `HS256`) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | API | Access-token lifetime |
| `ADMIN_EMAIL` | API | Email promoted to admin on registration |
| `SEED_ADMIN_PASSWORD` | Demo seed | Local seeded admin password (default `admin-pass`) |
| `SEED_USER_EMAIL`, `SEED_USER_PASSWORD` | Demo seed | Local regular demo account (defaults `boxoffice@encore.dev` / `encore-pass`) |
| `CORS_ORIGINS` | API | Comma-separated allowed browser origins |
| `VITE_API_URL` | Frontend | API origin; use `/api` behind Nginx or leave unset for Vite proxy |
| `VITE_CURRENCY` | Frontend | Currency symbol displayed in the UI |
| `E2E_DATABASE_URL` | E2E seed | Dedicated database URL that the seed command resets |
| `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD` | E2E seed | Optional seeded admin credentials |
| `E2E_USER_EMAIL`, `E2E_USER_PASSWORD` | E2E seed | Optional seeded user credentials |

Compose credentials and signing keys are development defaults. Replace them before any shared or public deployment. See `backend/.env.example` and `frontend/.env.example` for local templates.

## API summary

All application routes use the `/api` prefix. Event listing/search and booking history require a bearer token; event administration requires the admin role.

| Method | Route | Purpose |
|---|---|---|
| `POST` | `/api/auth/register` | Register a user |
| `POST` | `/api/auth/login` | Obtain a JWT |
| `GET` | `/api/auth/me` | Read the authenticated identity and role |
| `GET` | `/api/events` | Paginated upcoming events |
| `GET` | `/api/events/search` | Filter events by query, venue, category, date, and price |
| `POST` | `/api/events` | Create an event (admin) |
| `PUT` / `DELETE` | `/api/events/{event_id}` | Update/delete an event (admin) |
| `POST` | `/api/events/{event_id}/add-seats` | Add event capacity (admin) |
| `POST` | `/api/events/{event_id}/book` | Reserve tickets |
| `GET` | `/api/bookings/me` | List the current user's bookings |
| `POST` | `/api/bookings/{booking_id}/cancel` | Cancel an eligible booking |
| `GET` | `/health` | Service health check |

The generated OpenAPI document is `frontend/openapi.json`; when backend dependencies are installed, `cd frontend && npm run contract:check` exports it and checks the generated TypeScript schema.

## Checks

Run backend checks from `backend`: `ruff check .` and `pytest --cov`. Run frontend checks from `frontend`: `npm run lint`, `npm run typecheck`, `npm run test:cov`, and `npm run contract:check`. Run browser journeys with `npm run e2e` from `frontend`; Playwright launches a local API and preview server and resets the dedicated E2E SQLite database before the suite.

## Test report

Measured results are recorded in [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

- Backend: 114 passed; 95.78% statement/branch coverage.
- Frontend unit tests: 100 passed; 73.54% statements, 86.14% branches.
- Playwright: 12 browser journeys passed.
- Backend JUnit and HTML coverage are under [docs/test-report](docs/test-report/).

## Screenshots

Genuine screenshots are stored in [docs/screenshots](docs/screenshots/), including login,
register, locked landing, the Wall, filters, booking slip, printed ticket, Stub Drawer,
void tickets, Stage Door, 404, and 375px mobile views.

## My AI Usage

The repository used IDE/AI assistance for planning, test drafting, implementation review,
and code fixes. The final AI-usage description should name every tool and chat export
actually used; raw IDE and chat sessions belong in `prompts/`.

A transparent hypothetical prompt reconstruction is available at
`prompts/HYPOTHETICAL_PROMPTS.txt`. It is synthetic and must not be presented as a raw
chat export.

Known examples in this repository:

- Claude/chat and IDE prompts are preserved as project planning aids in `docs/`.
- FIX-1 in the Stub Drawer prompt sequence initially suggested an `enabled` query guard or a missing backend route. Source inspection showed that `useMyBookings` has no such guard and `/api/bookings/me` is mounted, so those hypotheses were rejected and the regression tests focus on authorization, loading, retry, payload, and rendering behavior.
- Backend and frontend RED/GREEN work separates tests from fixes for several visible polish phases.

Reflection, exact tool names, session exports, and any rejected AI suggestions must be
filled from the original chat exports before submission.

## Design decisions and trade-offs

- The frontend stores the access token in local storage to match the current bearer-token API. This keeps the SPA simple, while making XSS prevention an important deployment concern; an HttpOnly cookie would change the auth and CSRF model.
- Booking inventory is reserved in the database transaction so concurrent requests cannot sell more seats than remain. Client-side availability is for feedback; the API enforces the limit.
- Event availability flags are computed by the backend to keep started/sold-out state consistent with server time. The frontend also refreshes user identity through `/api/auth/me` rather than treating the JWT payload as the final authority.
- Compose serves the frontend and proxies API paths through Nginx, avoiding a separate browser CORS origin in the bundled local stack. CORS remains configurable for Vite development and separate deployments.
