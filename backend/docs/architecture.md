# Architecture and audit

## Audit findings

- The existing React/Vite UI contains customer, chef, supplier, delivery, and admin experiences worth preserving.
- Supabase JS previously performed Auth and direct meal/grocery catalog queries in the browser. Those paths were replaced with FastAPI API requests.
- The existing FastAPI service only exposed a process health endpoint.
- Catalogs are in PostgreSQL migration/seed files; the included legacy SQL uses `auth.users` as identity and includes Supabase Auth/RLS assumptions.
- Cart, grocery list, and all role dashboard workflows still use browser state/localStorage, with sample records and simulated checkout/payment. They are prototypes, not backend-backed marketplace operations.
- `.env.local` existed and was preserved intact in `frontend/.env.local`; its contents were not inspected. No backend database URL or signing secret was assumed.
- The prior project included Local Supabase configuration, Docker start/stop scripts, and root-level cross-project directories. These were archived under `backend/legacy/` or moved under the two app directories. They are not runtime dependencies.

## Runtime

```text
React/Vite ── HTTPS/JSON + Bearer access JWT ──> FastAPI
                                                    │
                                             SQLAlchemy/psycopg
                                                    │
                                         Supabase Cloud PostgreSQL
```

Frontend code handles UI and API calls. Backend code owns validation, identity, authorization, database access, and future marketplace transactions. There is no Supabase client in the browser.

## Backend modules

- `src/api/v1/router.py`: versioned HTTP endpoints.
- `src/api/dependencies.py`: bearer token parsing, database user lookup, role dependency.
- `src/schemas/`: Pydantic request and response shapes.
- `src/services/auth.py`: registration/login, refresh rotation, revocation.
- `src/repositories/catalog.py` and `src/services/catalog.py`: published catalog queries and frontend-shaped response mapping.
- `src/core/`: configuration, password/JWT primitives, logging/error handling.
- `src/db/`: SQLAlchemy engine, declarative base, and mappings.
- `migrations/`: Alembic history for newly introduced custom-auth tables.

## Frontend modules

`frontend/src/app` owns the existing app shell, `features/` groups the marketplace screens, `contexts/` manages authentication state, and `lib/api.ts` centralizes fetch, Bearer headers, cookie credentials, errors, and one refresh retry. `VITE_API_BASE_URL` is public configuration, never a secret.

## Authorization status

Public registration can create only `customer`. The shared backend dependency loads the user from `sub` and rejects non-active accounts; reusable role requirements are available for future protected routers. The current API has no admin/chef marketplace mutation routes, so role-gated UI should not be treated as authorization. Strong ownership checks must be added to each future private resource endpoint.

## Figma Make implementation map

Reference: [Finalize Home Made Food Design](https://www.figma.com/make/PhO32pJ8h8dRCHcQpTddCD/Finalize-Home-Made-Food-Design--Copy-?t=bcOlt6l9tPp7IgeA-1). Its React source and design tokens were inspected through the Figma Make source resources. The existing app was adapted rather than copying the prototype's hard-coded accounts, sample medical assessments, and fake submissions into the secure runtime.

- The split sign-in screen and role picker are implemented in `frontend/src/features/auth/AuthDialog.tsx`; login is backed by the custom FastAPI auth API. Registration remains customer-only, with partner access pending administrator approval.
- The customer shell, home hero, diet-plan callout, food catalog, nutrition and ingredient detail, customization, combined cart, checkout demo, order tracking/history, subscriptions, groceries, favorites, profile, grocery list, and preference-based diet plan have corresponding screens in `frontend/src/features/workspaces/customer/CustomerPortal.tsx` and `PortalLayout.tsx`.
- Chef, supplier, delivery, and admin workspaces are grouped under `frontend/src/features/workspaces/`. Their forms and actions still use sample/browser state until matching protected backend endpoints and the marketplace schema are implemented.
- Account-pending and unavailable states are represented by the authenticated workspace gate. Forgot/reset-password delivery, medical-report upload/AI analysis, and production payment processing are not enabled: this repository has no configured email, medical-analysis, or payment provider. The UI explicitly describes medical and checkout data as illustrative/demo and does not claim clinical suitability.
- The customer header cart icon now opens the shared cart and shows its item count. Search/favorites/profile controls remain connected to the existing workspace state.

This is a design adaptation, not a claim of pixel-perfect parity across all prototype states. Verify each role at desktop and mobile widths when implementing the missing production workflows.
