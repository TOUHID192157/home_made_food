# Backend

FastAPI is the only application boundary to PostgreSQL. The service uses synchronous SQLAlchemy 2.x and psycopg, Alembic migrations, Pydantic validation, Argon2 password hashes, PyJWT access tokens, and hashed refresh token records.

## Local setup (Windows / VS Code)

```powershell
cd backend
Copy-Item .env.example .env
# Edit DATABASE_URL and generate JWT_SECRET with: py -c "import secrets; print(secrets.token_urlsafe(48))"
.\scripts\start-backend.ps1
```

The script creates `.venv`, installs `requirements.txt`, and starts Uvicorn on `127.0.0.1:8000`. The liveness endpoint is `/health`, database readiness is `/health/ready`, and OpenAPI docs are `/docs`.

Install/run Alembic after reviewing the migration and confirming the target is the intended database:

```powershell
cd backend
..venv\Scripts\python.exe -m alembic upgrade head
```

Never run migration commands against production until the generated SQL and target database are reviewed. The migration creates `app_users`, `refresh_tokens`, and `auth_login_attempts`; existing marketplace tables remain under the legacy SQL migrations and have not been converted into a complete Alembic history. The initial migration intentionally has no automatic destructive downgrade.

## API

`/api/v1/auth/register`, `/login`, `/refresh`, `/logout`, `/logout-all`, and `/me`; public catalog reads are `/api/v1/catalog/meals` and `/catalog/groceries`. FastAPI docs provide request/response schemas. See [API reference](docs/api.md).

## Configuration

Copy `.env.example` to `.env`. `DATABASE_URL` is the backend-only SQLAlchemy URL for Supabase Cloud PostgreSQL; use SSL and a dedicated least-privilege database role. `JWT_SECRET` must be a new random value with at least 32 characters. Production should set `SECURE_COOKIES=true` and use HTTPS. Never place these values in frontend environment files or commit `.env`.

See [development guide](docs/development.md), [architecture and audit](docs/architecture.md), and [database transition](docs/database.md). No Docker, Local Supabase, Supabase Auth, or deployment is used.
