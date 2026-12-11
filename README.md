# Encore Tickets

> Placeholder README: fill in project explanation, setup, screenshots, test report and **My AI Usage** before submitting.

## Backend quick start
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env
pytest
uvicorn app.main:app --reload
```
