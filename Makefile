.PHONY: e2e-seed

# Resets the dedicated E2E database to the known Playwright fixtures.
# Override E2E_DATABASE_URL to point at Postgres (docker compose or CI).
e2e-seed:
	cd backend && E2E_DATABASE_URL=$${E2E_DATABASE_URL:-sqlite:///./e2e.db} python -m scripts.seed_e2e
