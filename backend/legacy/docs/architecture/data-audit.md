# Feature and persistence audit

## Implemented interfaces

| Workspace | Main interactions | Data source |
| --- | --- | --- |
| Customer | Explore meals and groceries, meal customization, cart and simulated checkout, order status demo, grocery list, favorites, custom meal requests, profile, preferences, illustrative diet plans, subscriptions | Supabase catalog reads; browser-local demo state for other workflows |
| Chef | Menu editing/publication, order status progression, custom request decisions, ingredient stock, review responses, category requests | Browser-local demo state |
| Supplier | Product listing and visibility, inventory updates, order fulfillment, sales summary, profile | Browser-local demo state |
| Delivery partner | Assigned/completed/history views, delivery status progression, schedule and availability | Browser-local demo state |
| Administrator | User and partner review controls, catalog visibility, categories, complaint cases, settings and audit view | Browser-local demo state |

## Authentication and persistence

Email/password sessions and user workspace roles use Supabase Auth and `user_profiles`. Catalog screens read Supabase meals, ingredients, and grocery products. Demo workflow state is saved under `home-made-food-workspace:<user-id>` in `localStorage`; it does not synchronize across accounts or devices. The grocery list is also local. Migration 002 provides private data tables and RLS foundations but direct client order/complaint writes are disabled until trusted backend transactions are implemented.

## AI exclusion and data quality

AI integration and AI health-report analysis are excluded. Diet-plan examples are rules-based display templates and are not medical advice. Sample catalog prices, availability, ratings, and nutrient data must not be treated as verified real-world values. Checkout is simulated and does not process payment.
