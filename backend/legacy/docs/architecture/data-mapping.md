# Frontend-to-database mapping

This mapping describes the schema in `supabase/migrations/001_initial_schema.sql` and the row adapters currently used by the React app. The migration does not insert catalog rows; `supabase/seeds/001_catalog_data.sql` provides sample meal, ingredient, and grocery-product data. The browser reads catalogs from Supabase. Grocery-list entries remain in localStorage and are not yet mapped to the prepared `grocery_list_items` table.

## Explore Food data

| Frontend component/file | Type / existing fields | Proposed PostgreSQL mapping | Keys, relationships, constraints |
| --- | --- | --- | --- |
| `frontend/src/features/explore-food/foodData.ts`; `frontend/src/features/explore-food/ExploreFoodPage.tsx` | `Meal.id: string` slug | `public.meals.slug text NOT NULL UNIQUE`; generated `id uuid` is the DB primary key | `Meal.id` transforms to/from `slug`. UUID is used for durable FKs. |
| Same | `title: string`, `chef: string`, `description: string`, `tag: string`, `allergens: string` | `title text`, `chef text`, `description text`, `tag text`, `allergens text` | Required non-empty display values. `chef` stays text because there is no chef/user entity or account relationship. |
| Same | `price: number`, `rating: number` | `price numeric(12,2)`, `rating numeric(3,2)` | Required; non-negative price and rating constrained to 0â€“5. UI implies one currency (à§³); no currency column is added. |
| Same | `image: string` | `image_url text` | Required URL string. Column rename is a storage naming convention; adapter maps it back to `image`. |
| Same | `calories: number`, `protein: number` | `calories integer`, `protein integer` | Required non-negative values based on current integer samples. |
| Same | `category: 'Comfort food' \| 'Vegetarian' \| 'Rice dishes'` | `category text` | `CHECK` limited to the current `Meal` union values. |
| Same | `dietary: string[]` | `dietary text[] NOT NULL DEFAULT '{}'` | Allowed current tags constrained to `Vegetarian`, `High protein`; GIN index supports tag membership. |
| Same | `availability: 'Available now' \| 'Pre-order'` | `availability text` | `CHECK` limited to values in the current `Meal` type. â€œAll availabilityâ€ is a filter option, not a record value. |
| Same | `nearby: boolean` | `nearby boolean` | Required; preserves current static quick-filter behavior. Not a computed distance. |
| `Meal.ingredients: Ingredient[]` | `Ingredient { name: string; quantity: number; unit: string }` | `public.meal_ingredients(meal_id uuid, sort_order integer, name text, quantity numeric(12,3), unit text)` | `meal_id` FK to `meals.id ON DELETE CASCADE`; composite PK `(meal_id, sort_order)`; preserves array order because SQL row order is otherwise unspecified. `sort_order` is a database-only ordering field. |
| `exploreFilterOptions`, `quickFilters`, `QuickFilter` | String unions/constants | No table; filter values query `meals.category`, `price`, `dietary`, `availability`, and `nearby` | Search and sorting are read queries; query/selection values are not rows. |
| `MealCardData` | `Meal` plus rendering `key` | No column/table | `key` exists only to render the repeated sample cards. Do not duplicate meal rows for it. |

## Grocery Marketplace data

| Frontend component/file | Type / existing fields | Proposed PostgreSQL mapping | Keys, relationships, constraints |
| --- | --- | --- | --- |
| `frontend/src/features/grocery-list/groceryData.ts`; `frontend/src/features/grocery-list/GroceryMarketplacePage.tsx` | `GroceryProduct.id: string` name-derived slug | `public.grocery_products.slug text NOT NULL UNIQUE`; generated `id uuid` is the DB primary key | Frontend `id` maps to `slug`; after loading, cart operations should use product UUID as FK. |
| Same | `name: string`, `unit: string`, `supplier: string`, `nutritionNote: string` | `name text`, `unit text`, `supplier text`, `nutrition_note text` | Required non-empty strings; the UI has no supplier entity or product-label structure. |
| Same | `price: number` | `price numeric(12,2)` | Non-negative; currency is assumed to be the current UI's à§³. |
| Same | `stock: StockStatus` | `stock_status text` | `CHECK` enumerates the six existing strings. It remains display status, not inventory quantity. |
| Same | `category: string` | `category text` | `CHECK` limited to the eight observed category values; category list is derived from product rows, so no category table is needed. |
| Same | `image: string` | `image_url text` | Required URL string; adapter maps it to existing `image`. |
| Same | `photosByCategory`, category arrays | No table | Images currently select one URL while static rows are assembled. No gallery interaction exists. |
| `groceryCategories` | Derived string array | No table | Derived from the `category` column. |
| Marketplace search/category state | `query`, `category`, selected dialog | No table | Temporary UI values become catalog `SELECT` filters. |

## Grocery List data

| Frontend component/file | Type / existing fields | Proposed PostgreSQL mapping | Keys, relationships, constraints |
| --- | --- | --- | --- |
| `frontend/src/features/grocery-list/types.ts`; `frontend/src/features/grocery-list/GroceryListPage.tsx`; `frontend/src/app/App.tsx` localStorage | `GroceryItem.id: string` | `public.grocery_list_items.id uuid PRIMARY KEY` | Existing `crypto.randomUUID()` IDs map directly to UUID. |
| Same | `name: string`, `quantity: number`, `unit: string`, `checked: boolean` | `name text`, `quantity numeric(12,3)`, `unit text`, `checked boolean` | Required; trimmed non-empty name/unit, quantity `> 0`, checked defaults false. Numeric storage preserves the TS number values and permits future fractional quantities. |
| Future authenticated adapter (not present in current type) | No existing `user_id` field | `user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` | Required security ownership field added at persistence boundary; populated from authenticated `auth.uid()`, never trusted from arbitrary client input. RLS restricts each user's rows. |
| Current list merging behavior | Merge by normalized name and exact unit | Unique index `(user_id, lower(name), unit)` | Preserves the current merge rule across clients/concurrent inserts. This is a database constraint, not a frontend field. |
| LocalStorage key `home-made-food-grocery-list` | Whole array persisted in one browser | No direct table for storage key | Each item becomes one row. Existing data migration is not implemented or performed. |

## Temporary or derived frontend structures

| Structure | Current fields/behavior | Mapping decision |
| --- | --- | --- |
| `GroceryCartEntry` | `id`, `name`, `unit`, `price`, `quantity`; in-memory and keyed by product slug | No cart table in this migration. If persistence is later approved, normalize around `(user_id, product_id)` and decide whether price/name/unit are snapshots; current UI has no checkout or order lifecycle. |
| Favorite state in `FoodCard` | Boolean `saved`, per mounted component | No favorites table; current interaction is ephemeral and has no account or saved-favorites view. |
| Search, filters, sort, pagination, modal selection | String/number/UI state | No tables. These are query parameters and presentation state. |
| Toast/notice and computed counts/progress | Text or derived numbers | No tables. Recompute in the UI. |
| Chef and supplier display names | Plain strings only | No user/vendor tables or FKs; introducing them requires identity and management requirements not present in the frontend. |

## Relationship summary

```text
auth.users (Supabase-managed)
  1 â”€â”€â”€ N public.grocery_list_items

public.meals
  1 â”€â”€â”€ N public.meal_ingredients

public.grocery_products
  (no persisted cart/list FK in the current UI)
```

The free-form grocery list intentionally has no product or meal FK: manually entered items may not match a catalog product, and the current meal-to-list action discards source-meal identity. The cart remains temporary and is not part of this relationship graph.

