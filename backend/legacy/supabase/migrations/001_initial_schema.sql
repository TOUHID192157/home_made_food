-- Home Made Food initial schema proposal.
-- This file has not been applied to Supabase.
-- It creates schema and policies only; it does not seed or delete application data.

create table public.meals (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (length(btrim(slug)) > 0),
  title text not null check (length(btrim(title)) > 0),
  chef text not null check (length(btrim(chef)) > 0),
  price numeric(12, 2) not null check (price >= 0),
  rating numeric(3, 2) not null check (rating >= 0 and rating <= 5),
  image_url text not null check (length(btrim(image_url)) > 0),
  tag text not null check (length(btrim(tag)) > 0),
  description text not null check (length(btrim(description)) > 0),
  calories integer not null check (calories >= 0),
  protein integer not null check (protein >= 0),
  allergens text not null check (length(btrim(allergens)) > 0),
  category text not null check (category in ('Comfort food', 'Vegetarian', 'Rice dishes')),
  dietary text[] not null default '{}'::text[]
    check (dietary <@ array['Vegetarian', 'High protein']::text[]),
  availability text not null check (availability in ('Available now', 'Pre-order')),
  nearby boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.meal_ingredients (
  meal_id uuid not null references public.meals(id) on delete cascade,
  sort_order integer not null check (sort_order >= 0),
  name text not null check (length(btrim(name)) > 0),
  quantity numeric(12, 3) not null check (quantity > 0),
  unit text not null check (length(btrim(unit)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (meal_id, sort_order)
);

create table public.grocery_products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (length(btrim(slug)) > 0),
  name text not null check (length(btrim(name)) > 0),
  unit text not null check (length(btrim(unit)) > 0),
  price numeric(12, 2) not null check (price >= 0),
  stock_status text not null check (stock_status in (
    'In stock',
    'Only 5 left',
    'Only 4 left',
    'Only 3 left',
    'Only 6 left',
    'Unavailable'
  )),
  category text not null check (category in (
    'Meat & Poultry',
    'Fish & Seafood',
    'Grains & Flour',
    'Pulses & Beans',
    'Fresh Produce',
    'Dairy & Eggs',
    'Oils & Pantry',
    'Spices'
  )),
  image_url text not null check (length(btrim(image_url)) > 0),
  supplier text not null check (length(btrim(supplier)) > 0),
  nutrition_note text not null check (length(btrim(nutrition_note)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.grocery_list_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  quantity numeric(12, 3) not null check (quantity > 0),
  unit text not null check (length(btrim(unit)) > 0),
  checked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Match current list merging: owner + case-insensitive name + exact unit.
create unique index grocery_list_items_owner_name_unit_key
  on public.grocery_list_items (user_id, lower(name), unit);

create index meals_category_idx on public.meals (category);
create index meals_availability_idx on public.meals (availability);
create index meals_price_idx on public.meals (price);
create index meals_dietary_gin_idx on public.meals using gin (dietary);
create index grocery_products_category_idx on public.grocery_products (category);
create index grocery_list_items_owner_checked_created_idx
  on public.grocery_list_items (user_id, checked, created_at);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger meals_set_updated_at
  before update on public.meals
  for each row execute function public.set_updated_at();

create trigger meal_ingredients_set_updated_at
  before update on public.meal_ingredients
  for each row execute function public.set_updated_at();

create trigger grocery_products_set_updated_at
  before update on public.grocery_products
  for each row execute function public.set_updated_at();

create trigger grocery_list_items_set_updated_at
  before update on public.grocery_list_items
  for each row execute function public.set_updated_at();

alter table public.meals enable row level security;
alter table public.meal_ingredients enable row level security;
alter table public.grocery_products enable row level security;
alter table public.grocery_list_items enable row level security;

-- Reset API-role table grants explicitly; policies and grants are both required.
revoke all privileges on table
  public.meals,
  public.meal_ingredients,
  public.grocery_products,
  public.grocery_list_items
from anon, authenticated;

grant select on table public.meals, public.meal_ingredients, public.grocery_products
  to anon, authenticated;
grant insert, update, delete on table public.meals, public.meal_ingredients, public.grocery_products
  to authenticated;
grant select, insert, update, delete on table public.grocery_list_items
  to authenticated;
grant usage on schema public to anon, authenticated;

create policy "Public can read meals"
  on public.meals for select
  to anon, authenticated
  using (true);

create policy "Admins can manage meals"
  on public.meals for all
  to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Public can read meal ingredients"
  on public.meal_ingredients for select
  to anon, authenticated
  using (true);

create policy "Admins can manage meal ingredients"
  on public.meal_ingredients for all
  to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Public can read grocery products"
  on public.grocery_products for select
  to anon, authenticated
  using (true);

create policy "Admins can manage grocery products"
  on public.grocery_products for all
  to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Users can read their grocery list items"
  on public.grocery_list_items for select
  to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id);

create policy "Users can add their grocery list items"
  on public.grocery_list_items for insert
  to authenticated
  with check ((select auth.uid()) is not null and (select auth.uid()) = user_id);

create policy "Users can update their grocery list items"
  on public.grocery_list_items for update
  to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id)
  with check ((select auth.uid()) is not null and (select auth.uid()) = user_id);

create policy "Users can delete their grocery list items"
  on public.grocery_list_items for delete
  to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id);
