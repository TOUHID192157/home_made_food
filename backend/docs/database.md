# Database transition

Supabase Cloud PostgreSQL is a managed PostgreSQL host only. The API connects over TLS using SQLAlchemy/psycopg and `DATABASE_URL`. No browser client, Supabase Auth, Storage, Edge Function, Local Supabase, or Docker is used by the new runtime.

## Existing schema audit

The preserved historical SQL is at `backend/legacy/supabase/migrations/` and the catalog seed is at `backend/legacy/supabase/seeds/`. The initial SQL contains `meals`, `meal_ingredients`, `grocery_products`, and `grocery_list_items`; later SQL adds profiles, partner applications, addresses, orders, reviews, preferences, and other marketplace entities. Those scripts were designed around Supabase Auth IDs, RLS, grants, functions, and triggers. Their header says the initial schema is a proposal; the actual hosted database state cannot be determined without a configured database connection.

The Alembic migration `0001_custom_auth` creates `app_users`, `refresh_tokens`, and `auth_login_attempts` additively. It does not alter/drop existing tables or attempt to copy Supabase Auth users/passwords. Existing Supabase Auth accounts cannot be migrated with password continuity because their password material is not available to this application. Do not apply legacy SQL blindly to an existing database.

## Before using a target database

1. Confirm the Supabase project and inspect its live schema/migration history using a read-only database connection.
2. Choose a dedicated database login with only required table privileges. A table-owner/service-role login bypasses RLS; if such a role is used, the API must enforce every access/ownership rule and the trade-off must be accepted.
3. Choose the direct or pooler URL suitable for the host, encode special password characters, and require TLS.
4. Review Alembic SQL and apply to a disposable/staging database first.
5. Move all application-owned foreign keys off `auth.users` through a reviewed, staged migration before retiring Supabase Auth. This migration is not yet implemented.

Alembic is scoped to the three new auth tables so autogeneration does not claim ownership over the unconverted legacy schema. The initial migration has no automatic downgrade because dropping those tables would destroy account/session data. There is no startup `create_all`, reset, drop, or automatic production migration.
