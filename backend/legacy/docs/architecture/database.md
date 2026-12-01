# Database architecture

## Source of truth

Supabase SQL is kept under `supabase/` for compatibility with Supabase CLI tooling. Apply `001_initial_schema.sql`, then `002_role_marketplace_workflows.sql`, then `seeds/001_catalog_data.sql`. Migration 002 extends catalog ownership/publication and defines profiles, partner applications, addresses, orders, reviews, inventory, preferences, diet-plan records, complaints, settings, and audit tables. The frontend currently reads the meal and grocery catalogs from Supabase. Role workflow records shown in the Figma-inspired portals remain sample data in per-user browser storage.

## Authentication and authorization

New Supabase users receive a `customer` profile through a database trigger. A user's role and account status cannot be changed from their own profile update. Elevated role assignments and administrator access depend on trusted `app_metadata.role` claims that must be provisioned outside the browser. Never authorize from `user_metadata`, which users can edit.

RLS scopes private profile, address, diet, and list data to the signed-in owner. Published meals and grocery products, and ingredients for published meals, are available to catalog readers. Chef and supplier catalog writes are scoped to their owned rows. Administrative catalog operations require a trusted admin claim.

## Transactional workflow boundary

The visual checkout is a simulation. Migration 002 intentionally revokes direct client inserts for orders, order items, order events, and complaints, and withholds response updates for custom requests and reviews. A trusted server endpoint is required before these writes can be enabled. That endpoint must verify current catalog prices, inventory, order ownership/participants, and valid state transitions in one transaction. The optional FastAPI folder currently exposes only a health endpoint and is not connected to the frontend.

## Important limitations

- Role workflow CRUD uses browser `localStorage`; data is per browser and per signed-in account, and the sample admin/customer records are not real accounts.
- Catalog seed prices, availability, ratings, and nutrition values are examples. They are not live offers or medical guidance.
- Diet plans are deterministic illustrative templates. AI integration and AI health-report analysis are excluded.
- No payment processor is configured; the demo checkout processes no money.
- The migration files have not been applied to or validated against a live Supabase project in this workspace.
