# Linux Mastery Lab API (Phase 6, optional)

The site is local-first and works without this service. When a learner signs in, the browser's
`ApiAdapter` (`src/store/adapters.ts`) keeps writing to IndexedDB and also syncs a snapshot here.

Stack: FastAPI, SQLAlchemy 2, Alembic, Pydantic v2, PostgreSQL (SQLite for tests), PyJWT.

## Endpoints

| Method | Path               | Purpose                                                                       |
| ------ | ------------------ | ----------------------------------------------------------------------------- |
| GET    | `/health`          | Liveness                                                                      |
| POST   | `/auth/magic-link` | `{email}`; always 202, so it never reveals whether an account exists          |
| POST   | `/auth/verify`     | `{token}` from the link; single use, 15 minute expiry; returns a bearer token |
| GET    | `/sync`            | The learner's full snapshot (same shape as `UserData` in the front end)       |
| PUT    | `/sync`            | Merge a snapshot: record-level, last write wins on each record's timestamp    |
| DELETE | `/account`         | Deletes the user and every row they own (ON DELETE CASCADE)                   |

Rate limiting: a sliding window per client (5/min on `/auth`, 120/min elsewhere by default). It is
in-memory; use Redis or the proxy's limiter when running more than one instance.

## Tables

`users`, `login_tokens` (hash only), `lesson_progress`, `quiz_attempts`, `flashcard_state`,
`lab_runs`, `notes` (highlights and page notes), `bookmarks`, `streaks` (activity per day), plus
`mock_attempts`, `simulator_visits` and `achievements` so a sync round trip loses nothing.

## Run it

```bash
cp .env.example .env            # then set LML_SECRET_KEY
docker compose up --build       # Postgres + API on http://127.0.0.1:8000
```

Without Docker:

```bash
python3 -m venv .venv && .venv/bin/pip install -e '.[dev]'
.venv/bin/alembic upgrade head  # uses LML_DATABASE_URL, SQLite by default
.venv/bin/uvicorn app.main:app --reload
```

Tests (SQLite, no services needed):

```bash
.venv/bin/python -m pytest
```

## Security notes

- No secrets in the repository: configuration is read from `LML_*` environment variables. Outside
  `LML_ENV=dev` the service refuses to start without `LML_SECRET_KEY`.
- Magic-link tokens are random (32 bytes), stored only as SHA-256 hashes, single use and short lived.
- Email delivery is a stub (`app/mailer.py`); wire a provider through environment variables.
- CORS is limited to `LML_CORS_ORIGINS`.
