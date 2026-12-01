-- Role-based marketplace workflows used by the customer, chef, supplier,
-- delivery, and administrator workspaces. Apply after 001_initial_schema.sql.

create table public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(btrim(display_name)) > 0),
  role text not null default 'customer'
    check (role in ('customer', 'chef', 'supplier', 'delivery', 'admin')),
  status text not null default 'active'
    check (status in ('active', 'pending', 'suspended')),
  phone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.partner_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  requested_role text not null check (requested_role in ('chef', 'supplier', 'delivery')),
  business_name text,
  service_area text not null check (length(btrim(service_area)) > 0),
  description text,
  status text not null default 'pending'
    check (status in ('pending', 'more_info', 'approved', 'rejected')),
  review_note text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  recipient_name text not null,
  phone text not null,
  address text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (length(btrim(label)) > 0 and length(btrim(address)) > 0)
);

alter table public.meals
  add column chef_id uuid references auth.users(id) on delete set null,
  add column visibility text not null default 'published'
    check (visibility in ('draft', 'published', 'hidden')),
  add column serves integer not null default 1 check (serves > 0),
  add column preparation_minutes integer not null default 30 check (preparation_minutes > 0),
  add column carbohydrates numeric(8, 2) check (carbohydrates >= 0),
  add column fat numeric(8, 2) check (fat >= 0),
  add column fiber numeric(8, 2) check (fiber >= 0),
  add column sugar numeric(8, 2) check (sugar >= 0),
  add column sodium_mg numeric(10, 2) check (sodium_mg >= 0),
  add column photo_urls text[] not null default '{}',
  add column spice_customizable boolean not null default false,
  add column oil_customizable boolean not null default false,
  add column daily_capacity integer not null default 0 check (daily_capacity >= 0);

alter table public.grocery_products
  add column supplier_id uuid references auth.users(id) on delete set null,
  add column visibility text not null default 'published'
    check (visibility in ('draft', 'published', 'unavailable', 'disabled')),
  add column inventory_quantity integer not null default 0 check (inventory_quantity >= 0),
  add column low_stock_threshold integer not null default 5 check (low_stock_threshold >= 0);

create table public.meal_customization_options (
  id uuid primary key default gen_random_uuid(),
  meal_id uuid not null references public.meals(id) on delete cascade,
  option_type text not null check (option_type in ('spice', 'oil', 'substitution')),
  label text not null check (length(btrim(label)) > 0),
  price_delta numeric(12, 2) not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid not null references auth.users(id) on delete restrict,
  chef_id uuid references auth.users(id) on delete set null,
  supplier_id uuid references auth.users(id) on delete set null,
  delivery_partner_id uuid references auth.users(id) on delete set null,
  order_type text not null check (order_type in ('meal', 'grocery', 'mixed', 'subscription')),
  status text not null default 'placed'
    check (status in ('placed', 'new', 'accepted', 'preparing', 'ready', 'heading_to_pickup', 'picked_up', 'out_for_delivery', 'delivered', 'cancelled', 'rejected')),
  fulfillment_status text not null default 'new'
    check (fulfillment_status in ('new', 'confirmed', 'packing', 'ready', 'cancelled')),
  address_snapshot jsonb not null,
  delivery_window_start timestamptz,
  delivery_window_end timestamptz,
  payment_method text not null check (payment_method in ('demo_card', 'cash_on_delivery')),
  payment_status text not null default 'simulated'
    check (payment_status in ('simulated', 'cash_due', 'cancelled')),
  subtotal numeric(12, 2) not null check (subtotal >= 0),
  delivery_fee numeric(12, 2) not null check (delivery_fee >= 0),
  service_fee numeric(12, 2) not null check (service_fee >= 0),
  discount numeric(12, 2) not null default 0 check (discount >= 0),
  total numeric(12, 2) not null check (total >= 0),
  promo_code text,
  placed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  item_type text not null check (item_type in ('meal', 'grocery')),
  meal_id uuid references public.meals(id) on delete set null,
  grocery_product_id uuid references public.grocery_products(id) on delete set null,
  name_snapshot text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  line_total numeric(12, 2) not null check (line_total >= 0),
  customization jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  check ((item_type = 'meal' and meal_id is not null) or (item_type = 'grocery' and grocery_product_id is not null))
);

create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  status text not null,
  note text,
  created_at timestamptz not null default now()
);

create table public.custom_meal_requests (
  id uuid primary key default gen_random_uuid(),
  request_number text not null unique,
  customer_id uuid not null references auth.users(id) on delete cascade,
  chef_id uuid references auth.users(id) on delete set null,
  meal_id uuid references public.meals(id) on delete set null,
  dish_name text not null,
  preferred_ingredients text,
  avoided_ingredients text,
  spice_preference text not null check (spice_preference in ('Mild', 'Medium', 'Hot')),
  oil_preference text not null check (oil_preference in ('Light', 'Regular')),
  servings integer not null check (servings > 0),
  desired_date date not null,
  budget numeric(12, 2) check (budget >= 0),
  instructions text,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'alternative_proposed', 'declined', 'cancelled', 'ordered')),
  chef_response text,
  proposed_price numeric(12, 2) check (proposed_price >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.meal_reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  meal_id uuid references public.meals(id) on delete set null,
  customer_id uuid not null references auth.users(id) on delete cascade,
  chef_id uuid references auth.users(id) on delete set null,
  rating smallint not null check (rating between 1 and 5),
  body text,
  chef_response text,
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  unique (order_id, customer_id)
);

create table public.chef_inventory (
  id uuid primary key default gen_random_uuid(),
  chef_id uuid not null references auth.users(id) on delete cascade,
  meal_id uuid references public.meals(id) on delete cascade,
  ingredient_name text not null,
  quantity numeric(12, 3) not null check (quantity >= 0),
  unit text not null,
  low_stock_threshold numeric(12, 3) not null default 0 check (low_stock_threshold >= 0),
  updated_at timestamptz not null default now(),
  unique (chef_id, meal_id, ingredient_name, unit)
);

create table public.category_requests (
  id uuid primary key default gen_random_uuid(),
  chef_id uuid not null references auth.users(id) on delete cascade,
  category_name text not null,
  reason text not null,
  status text not null default 'pending'
    check (status in ('pending', 'under_review', 'changes_requested', 'approved', 'rejected')),
  admin_note text,
  reviewed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  case_number text not null unique,
  order_id uuid references public.orders(id) on delete set null,
  customer_id uuid not null references auth.users(id) on delete cascade,
  subject text not null,
  description text not null,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  status text not null default 'open' check (status in ('open', 'investigating', 'resolved')),
  resolution text,
  assigned_admin uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.partner_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  partner_type text not null check (partner_type in ('supplier', 'delivery')),
  business_name text not null,
  service_area text not null,
  description text,
  vehicle text check (vehicle in ('Bicycle', 'Motorbike', 'Car')),
  available boolean not null default true,
  availability_start time,
  availability_end time,
  working_days smallint[] not null default '{1,2,3,4,5}'::smallint[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.diet_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  dietary_preferences text[] not null default '{}',
  allergies text[] not null default '{}',
  excluded_ingredients text[] not null default '{}',
  calorie_target integer check (calorie_target between 500 and 10000),
  budget_per_day numeric(12, 2) check (budget_per_day >= 0),
  servings integer not null default 1 check (servings > 0),
  updated_at timestamptz not null default now()
);

create table public.diet_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  status text not null default 'draft' check (status in ('draft', 'saved', 'archived')),
  plan_data jsonb not null,
  data_completeness smallint not null default 0 check (data_completeness between 0 and 100),
  generated_by text not null default 'rules' check (generated_by = 'rules'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.platform_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index orders_customer_placed_idx on public.orders (customer_id, placed_at desc);
create index orders_chef_status_idx on public.orders (chef_id, status, placed_at desc);
create index orders_supplier_status_idx on public.orders (supplier_id, fulfillment_status, placed_at desc);
create index orders_delivery_status_idx on public.orders (delivery_partner_id, status, placed_at desc);
create index order_events_order_created_idx on public.order_events (order_id, created_at);
create index custom_requests_chef_status_idx on public.custom_meal_requests (chef_id, status, created_at desc);
create index complaints_status_priority_idx on public.complaints (status, priority, created_at desc);
create index applications_status_created_idx on public.partner_applications (status, created_at);

create trigger user_profiles_set_updated_at before update on public.user_profiles for each row execute function public.set_updated_at();
create trigger partner_applications_set_updated_at before update on public.partner_applications for each row execute function public.set_updated_at();
create trigger customer_addresses_set_updated_at before update on public.customer_addresses for each row execute function public.set_updated_at();
create trigger meal_customization_options_set_updated_at before update on public.meal_customization_options for each row execute function public.set_updated_at();
create trigger orders_set_updated_at before update on public.orders for each row execute function public.set_updated_at();
create trigger custom_meal_requests_set_updated_at before update on public.custom_meal_requests for each row execute function public.set_updated_at();
create trigger partner_profiles_set_updated_at before update on public.partner_profiles for each row execute function public.set_updated_at();
create trigger diet_plans_set_updated_at before update on public.diet_plans for each row execute function public.set_updated_at();

create function public.create_customer_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_profiles (user_id, display_name)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1))
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger auth_user_created_profile
  after insert on auth.users
  for each row execute function public.create_customer_profile();

insert into public.user_profiles (user_id, display_name)
select id, coalesce(nullif(btrim(raw_user_meta_data ->> 'display_name'), ''), split_part(email, '@', 1))
from auth.users
on conflict (user_id) do nothing;

create function public.protect_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin'
    and (new.role is distinct from old.role or new.status is distinct from old.status) then
    raise exception 'Only an administrator can change account role or status';
  end if;
  return new;
end;
$$;

create trigger user_profiles_protect_role
  before update on public.user_profiles
  for each row execute function public.protect_profile_role();

alter table public.user_profiles enable row level security;
alter table public.partner_applications enable row level security;
alter table public.customer_addresses enable row level security;
alter table public.meal_customization_options enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_events enable row level security;
alter table public.custom_meal_requests enable row level security;
alter table public.meal_reviews enable row level security;
alter table public.chef_inventory enable row level security;
alter table public.category_requests enable row level security;
alter table public.complaints enable row level security;
alter table public.partner_profiles enable row level security;
alter table public.diet_preferences enable row level security;
alter table public.diet_plans enable row level security;
alter table public.platform_settings enable row level security;
alter table public.audit_events enable row level security;

grant select, insert, update on public.user_profiles to authenticated;
grant select, insert, update on public.partner_applications to authenticated;
grant select, insert, update, delete on public.customer_addresses to authenticated;
grant select on public.meal_customization_options to anon, authenticated;
grant select, insert, update on public.meal_customization_options to authenticated;
grant select, insert on public.orders to authenticated;
grant select, insert on public.order_items to authenticated;
grant select, insert on public.order_events to authenticated;
grant select, insert, update on public.custom_meal_requests to authenticated;
grant select, insert, update on public.meal_reviews to authenticated;
grant select, insert, update, delete on public.chef_inventory to authenticated;
grant select, insert, update on public.category_requests to authenticated;
grant select, insert, update on public.complaints to authenticated;
grant select, insert, update on public.partner_profiles to authenticated;
grant select, insert, update on public.diet_preferences to authenticated;
grant select, insert, update, delete on public.diet_plans to authenticated;
grant select, update on public.platform_settings to authenticated;
grant select, insert on public.audit_events to authenticated;

create policy "Users read own profile or admins read all" on public.user_profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Users create own customer profile" on public.user_profiles for insert to authenticated
  with check (user_id = (select auth.uid()) and role = 'customer' and status = 'active');
create policy "Users update own contact details" on public.user_profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and role = (select role from public.user_profiles p where p.user_id = (select auth.uid())));
create policy "Admins manage profiles" on public.user_profiles for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Users read own partner applications" on public.partner_applications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Users submit partner applications" on public.partner_applications for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending' and reviewed_by is null and reviewed_at is null);
create policy "Admins review partner applications" on public.partner_applications for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Customers manage own addresses" on public.customer_addresses for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "Public reads active meal customization options" on public.meal_customization_options for select to anon, authenticated using (active);
create policy "Chefs manage own meal options" on public.meal_customization_options for all to authenticated
  using (exists (select 1 from public.meals m where m.id = meal_id and m.chef_id = (select auth.uid())))
  with check (exists (select 1 from public.meals m where m.id = meal_id and m.chef_id = (select auth.uid())));
create policy "Admins manage meal options" on public.meal_customization_options for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Order participants read orders" on public.orders for select to authenticated
  using (customer_id = (select auth.uid()) or chef_id = (select auth.uid()) or supplier_id = (select auth.uid()) or delivery_partner_id = (select auth.uid()) or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Customers create their own orders" on public.orders for insert to authenticated
  with check (customer_id = (select auth.uid()) and status = 'placed');
create policy "Order parties read line items" on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = (select auth.uid()) or o.chef_id = (select auth.uid()) or o.supplier_id = (select auth.uid()) or o.delivery_partner_id = (select auth.uid()) or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')));
create policy "Customers add line items to own placed orders" on public.order_items for insert to authenticated
  with check (exists (select 1 from public.orders o where o.id = order_id and o.customer_id = (select auth.uid()) and o.status = 'placed'));
create policy "Order parties read timeline" on public.order_events for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = (select auth.uid()) or o.chef_id = (select auth.uid()) or o.supplier_id = (select auth.uid()) or o.delivery_partner_id = (select auth.uid()) or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')));
create policy "Participants append order timeline" on public.order_events for insert to authenticated
  with check (actor_id = (select auth.uid()) and exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = (select auth.uid()) or o.chef_id = (select auth.uid()) or o.supplier_id = (select auth.uid()) or o.delivery_partner_id = (select auth.uid()) or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')));

create policy "Customers and assigned chefs read requests" on public.custom_meal_requests for select to authenticated
  using (customer_id = (select auth.uid()) or chef_id = (select auth.uid()) or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Customers create own custom requests" on public.custom_meal_requests for insert to authenticated
  with check (customer_id = (select auth.uid()) and status = 'pending');
create policy "Participants update custom requests" on public.custom_meal_requests for update to authenticated
  using (customer_id = (select auth.uid()) or chef_id = (select auth.uid()) or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check (customer_id = (select auth.uid()) or chef_id = (select auth.uid()) or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Customers and chefs read meal reviews" on public.meal_reviews for select to authenticated
  using (customer_id = (select auth.uid()) or chef_id = (select auth.uid()) or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Customers review own completed orders" on public.meal_reviews for insert to authenticated
  with check (customer_id = (select auth.uid()) and exists (select 1 from public.orders o where o.id = order_id and o.customer_id = (select auth.uid()) and o.status = 'delivered'));
create policy "Chefs respond to own reviews" on public.meal_reviews for update to authenticated
  using (chef_id = (select auth.uid())) with check (chef_id = (select auth.uid()));

create policy "Chefs manage own inventory" on public.chef_inventory for all to authenticated
  using (chef_id = (select auth.uid())) with check (chef_id = (select auth.uid()));
create policy "Admins review category requests" on public.category_requests for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Chefs read own category requests" on public.category_requests for select to authenticated
  using (chef_id = (select auth.uid()));
create policy "Chefs submit category requests" on public.category_requests for insert to authenticated
  with check (chef_id = (select auth.uid()) and status = 'pending' and reviewed_by is null);

create policy "Customers create own complaints" on public.complaints for insert to authenticated
  with check (customer_id = (select auth.uid()));
create policy "Customers and admins read complaints" on public.complaints for select to authenticated
  using (customer_id = (select auth.uid()) or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins manage complaints" on public.complaints for update to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Users read own partner profile or admins read all" on public.partner_profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Partners update own profile" on public.partner_profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Admins manage partner profiles" on public.partner_profiles for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Customers manage own diet preferences" on public.diet_preferences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Customers manage own diet plans" on public.diet_plans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and generated_by = 'rules');

create policy "Admins manage platform settings" on public.platform_settings for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins read audit log" on public.audit_events for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins append audit events" on public.audit_events for insert to authenticated
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin' and actor_id = (select auth.uid()));

-- Update catalog policies to permit owners to manage their own records while
-- keeping all customer-visible reads public and catalog ownership server-verified.
create policy "Chefs manage own meals" on public.meals for all to authenticated
  using (chef_id = (select auth.uid())) with check (chef_id = (select auth.uid()));
create policy "Admins manage meal publication" on public.meals for update to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Suppliers manage own grocery products" on public.grocery_products for all to authenticated
  using (supplier_id = (select auth.uid())) with check (supplier_id = (select auth.uid()));
create policy "Admins manage grocery catalog" on public.grocery_products for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Public can read meals" on public.meals;
create policy "Public can read published meals" on public.meals for select to anon, authenticated
  using (visibility = 'published');

drop policy if exists "Public can read meal ingredients" on public.meal_ingredients;
create policy "Public can read published meal ingredients" on public.meal_ingredients for select to anon, authenticated
  using (exists (select 1 from public.meals m where m.id = meal_id and m.visibility = 'published'));

drop policy if exists "Public can read grocery products" on public.grocery_products;
create policy "Public can read published grocery products" on public.grocery_products for select to anon, authenticated
  using (visibility in ('published', 'unavailable'));

-- Transactional marketplace writes must go through a trusted API that verifies
-- current catalogue prices, stock, order parties, and legal status transitions.
-- The current browser workspace uses an explicitly labelled local demo flow.
revoke insert on public.orders, public.order_items, public.order_events from authenticated;
revoke update on public.custom_meal_requests, public.meal_reviews from authenticated;
revoke insert on public.complaints from authenticated;

comment on table public.orders is
  'Marketplace order records. Client writes are intentionally disabled until a trusted transactional checkout endpoint is deployed.';

