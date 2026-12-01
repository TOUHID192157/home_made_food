# Development and deployment preparation

## Windows + VS Code

- Install Node.js 20.19+, 22.13+, or 24+, and Python 3.10+; Docker is not used.
- Open the repository root in VS Code.
- Backend terminal: `cd backend`, copy `.env.example` to `.env`, set the Cloud PostgreSQL URL and a random JWT secret, then run `./scripts/start-backend.ps1`.
- Frontend terminal: `cd frontend`, run `npm install`, copy `.env.example` to `.env.local`, and run `./scripts/start-frontend.ps1`.
- UI: `http://127.0.0.1:5173`; API docs: `http://127.0.0.1:8000/docs`.

## Verification commands

From `frontend/`: `npm run build`, `npm run lint`.

From `backend/`: `\.venv\Scripts\python.exe -m compileall src migrations tests` and `\.venv\Scripts\python.exe -m unittest discover -s tests -v`. Generate migration SQL without connecting with `$env:DATABASE_URL='postgresql+psycopg://review:review@localhost/review'; .\.venv\Scripts\python.exe -m alembic upgrade head --sql`. No production database should be used for tests.

## Current limitations

Database credentials were unavailable, so schema state, cloud connectivity, account flows, and catalog data cannot be exercised end-to-end yet. Existing marketplace role portals still have illustrative localStorage state; checkout and payments are simulated. The backend catalog expects the legacy catalog tables to exist. Only the auth schema has a new Alembic migration.

## Future hosting

- **Vercel:** deploy `frontend/`; set `VITE_API_BASE_URL` to the API origin. It is public configuration.
- **Render:** deploy `backend/` with a Python build/install command, Uvicorn start command, secrets in provider environment, HTTPS, and an exact CORS allowlist. Set `SECURE_COOKIES=true` when HTTPS is enabled.
- **Supabase:** provide the Cloud PostgreSQL connection URL to Render as `DATABASE_URL`; use a least-privilege database role and TLS.

No hosting deployment has been performed. Cookie-based refresh across separate Vercel/Render origins requires HTTPS, `SameSite=None`, and compatible browser third-party-cookie policy; a shared custom domain is preferable.
