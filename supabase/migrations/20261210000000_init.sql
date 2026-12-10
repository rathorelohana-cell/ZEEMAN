-- ZEEMAN database: profiles, restaurants, menus, orders.
-- Prices are whole rupees. All order totals are computed here, never trusted from the app.

create type public.user_role as enum ('customer', 'restaurant', 'rider');
create type public.order_status as enum ('awaiting_payment', 'placed', 'accepted', 'ready', 'picked', 'delivered', 'rejected', 'cancelled');
create type public.pay_method as enum ('online', 'cod');
create type public.payment_status as enum ('pending', 'paid', 'failed', 'cod', 'refund_due', 'refunded');

-- Business settings in one row, so fees can change without an app update.
create table public.settings (
  id boolean primary key default true check (id),
  delivery_fee int not null default 39,
  free_delivery_over int not null default 499,
  tax_percent numeric(5,2) not null default 5,
  rider_payout int not null default 45
);
insert into public.settings default values;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null default 'customer',
  full_name text not null default '',
  phone text not null default '',
  is_online boolean not null default false,   -- riders only
  is_verified boolean not null default false, -- you verify riders (ID, licence) before they can take deliveries
  created_at timestamptz not null default now()
);

create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  name text not null check (length(name) between 2 and 80),
  cuisine text not null default '',
  address text not null default '',
  phone text not null default '',
  eta_minutes int not null default 30 check (eta_minutes between 5 and 180),
  cost_for_two int not null default 300 check (cost_for_two >= 0),
  rating numeric(2,1),
  is_open boolean not null default false,
  is_approved boolean not null default false,  -- you approve new restaurants before customers see them
  hue int not null default (floor(random() * 360))::int,
  created_at timestamptz not null default now()
);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  description text not null default '',
  price int not null check (price > 0),
  is_veg boolean not null default true,
  is_available boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.menu_items (restaurant_id);

create table public.orders (
  id bigint generated always as identity (start with 1001) primary key,
  customer_id uuid not null references public.profiles(id),
  restaurant_id uuid not null references public.restaurants(id),
  rider_id uuid references public.profiles(id),
  status public.order_status not null,
  items jsonb not null,          -- snapshot: [{id, name, price, qty, is_veg}]
  subtotal int not null,
  delivery_fee int not null,
  tax int not null,
  total int not null,
  rider_payout int not null,
  pay_method public.pay_method not null,
  payment_status public.payment_status not null,
  razorpay_order_id text unique,
  razorpay_payment_id text,
  customer_name text not null,
  address text not null,
  phone text not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.orders (customer_id);
create index on public.orders (restaurant_id);
create index on public.orders (rider_id);
create index on public.orders (status);

-- New sign-ups get a profile. Role comes from sign-up metadata; admin is never self-assigned.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, role, full_name, phone)
  values (
    new.id,
    case when new.raw_user_meta_data->>'role' in ('restaurant', 'rider')
      then (new.raw_user_meta_data->>'role')::public.user_role else 'customer' end,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', '')
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.my_role() returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;
create function public.my_restaurant_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.restaurants where owner_id = auth.uid()
$$;

-- Row level security
alter table public.settings enable row level security;
alter table public.profiles enable row level security;
alter table public.restaurants enable row level security;
alter table public.menu_items enable row level security;
alter table public.orders enable row level security;

create policy "settings readable" on public.settings for select to authenticated using (true);

create policy "own profile read" on public.profiles for select to authenticated using (id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- Role cannot be changed by the user after sign-up.
revoke update on public.profiles from authenticated;
grant update (full_name, phone, is_online) on public.profiles to authenticated;

create policy "approved restaurants visible" on public.restaurants for select to authenticated
  using (is_approved or owner_id = auth.uid());
create policy "owner creates restaurant" on public.restaurants for insert to authenticated
  with check (owner_id = auth.uid() and public.my_role() = 'restaurant');
create policy "owner updates restaurant" on public.restaurants for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
revoke insert, update on public.restaurants from authenticated;
grant insert (owner_id, name, cuisine, address, phone, eta_minutes, cost_for_two) on public.restaurants to authenticated;
grant update (name, cuisine, address, phone, eta_minutes, cost_for_two, is_open) on public.restaurants to authenticated;

create policy "menus visible" on public.menu_items for select to authenticated
  using (exists (select 1 from public.restaurants r where r.id = restaurant_id and (r.is_approved or r.owner_id = auth.uid())));
create policy "owner manages menu" on public.menu_items for all to authenticated
  using (restaurant_id = public.my_restaurant_id()) with check (restaurant_id = public.my_restaurant_id());

-- Orders are read through RLS and changed only through the functions below.
create policy "customer sees own orders" on public.orders for select to authenticated using (customer_id = auth.uid());
create policy "restaurant sees its orders" on public.orders for select to authenticated
  using (restaurant_id = public.my_restaurant_id() and status <> 'awaiting_payment');
create policy "rider sees open and own jobs" on public.orders for select to authenticated
  using (public.my_role() = 'rider' and (rider_id = auth.uid() or (status = 'ready' and rider_id is null)));
revoke insert, update, delete on public.orders from authenticated, anon;

-- Place an order. Prices come from the menu, not from the app.
create function public.place_order(p_restaurant_id uuid, p_items jsonb, p_pay_method public.pay_method,
  p_name text, p_address text, p_phone text, p_note text default '')
returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  s public.settings; r public.restaurants; o public.orders;
  line jsonb; m public.menu_items; q int;
  snap jsonb := '[]'::jsonb; sub int := 0; fee int; tx int;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  if public.my_role() <> 'customer' then raise exception 'Only customer accounts can order'; end if;
  select * into r from public.restaurants where id = p_restaurant_id;
  if not found or not r.is_approved then raise exception 'Restaurant not found'; end if;
  if not r.is_open then raise exception '% is closed right now', r.name; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Your cart is empty'; end if;
  if coalesce(trim(p_address), '') = '' or coalesce(trim(p_phone), '') = '' or coalesce(trim(p_name), '') = '' then
    raise exception 'Name, address and phone are required';
  end if;
  for line in select * from jsonb_array_elements(p_items) loop
    q := (line->>'qty')::int;
    if q is null or q < 1 or q > 50 then raise exception 'Invalid quantity'; end if;
    select * into m from public.menu_items where id = (line->>'id')::uuid and restaurant_id = r.id;
    if not found then raise exception 'A dish in your cart is no longer on the menu'; end if;
    if not m.is_available then raise exception '% is sold out', m.name; end if;
    sub := sub + m.price * q;
    snap := snap || jsonb_build_object('id', m.id, 'name', m.name, 'price', m.price, 'qty', q, 'is_veg', m.is_veg);
  end loop;
  select * into s from public.settings;
  fee := case when sub >= s.free_delivery_over then 0 else s.delivery_fee end;
  tx := round(sub * s.tax_percent / 100.0);
  insert into public.orders (customer_id, restaurant_id, status, items, subtotal, delivery_fee, tax, total, rider_payout,
    pay_method, payment_status, customer_name, address, phone, note)
  values (auth.uid(), r.id,
    case when p_pay_method = 'cod' then 'placed' else 'awaiting_payment' end::public.order_status,
    snap, sub, fee, tx, sub + fee + tx, s.rider_payout, p_pay_method,
    case when p_pay_method = 'cod' then 'cod' else 'pending' end::public.payment_status,
    trim(p_name), trim(p_address), trim(p_phone), coalesce(trim(p_note), ''))
  returning * into o;
  return o;
end $$;

-- Restaurant moves its own order: placed -> accepted | rejected, accepted -> ready.
create function public.restaurant_update_order(p_order_id bigint, p_status public.order_status)
returns public.orders
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order_id and restaurant_id = public.my_restaurant_id() for update;
  if not found then raise exception 'Order not found'; end if;
  if not ((o.status = 'placed' and p_status in ('accepted', 'rejected')) or (o.status = 'accepted' and p_status = 'ready')) then
    raise exception 'Cannot move order from % to %', o.status, p_status;
  end if;
  update public.orders set status = p_status, updated_at = now(),
    payment_status = case when p_status = 'rejected' and o.payment_status = 'paid' then 'refund_due' else payment_status end
  where id = o.id returning * into o;
  return o;
end $$;

-- Rider takes a ready order. Only one rider can win.
create function public.rider_accept_order(p_order_id bigint) returns public.orders
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  if public.my_role() <> 'rider' then raise exception 'Only riders can accept deliveries'; end if;
  if not (select is_verified from public.profiles where id = auth.uid()) then
    raise exception 'Your rider account is waiting for verification';
  end if;
  if exists (select 1 from public.orders where rider_id = auth.uid() and status = 'picked') then
    raise exception 'Finish your current delivery first';
  end if;
  update public.orders set rider_id = auth.uid(), status = 'picked', updated_at = now()
  where id = p_order_id and status = 'ready' and rider_id is null returning * into o;
  if not found then raise exception 'Another rider already took this order'; end if;
  return o;
end $$;

create function public.rider_mark_delivered(p_order_id bigint) returns public.orders
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  update public.orders set status = 'delivered', updated_at = now(),
    payment_status = case when pay_method = 'cod' then 'paid' else payment_status end
  where id = p_order_id and rider_id = auth.uid() and status = 'picked' returning * into o;
  if not found then raise exception 'Order not found'; end if;
  return o;
end $$;

-- Customer can cancel only before the restaurant accepts.
create function public.customer_cancel_order(p_order_id bigint) returns public.orders
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  update public.orders set status = 'cancelled', updated_at = now(),
    payment_status = case when payment_status = 'paid' then 'refund_due' when payment_status = 'pending' then 'failed' else payment_status end
  where id = p_order_id and customer_id = auth.uid() and status in ('awaiting_payment', 'placed') returning * into o;
  if not found then raise exception 'This order can no longer be cancelled'; end if;
  return o;
end $$;

-- Called only by the payment server functions (service role), after verifying Razorpay's signature.
create function public.mark_order_paid(p_razorpay_order_id text, p_payment_id text) returns public.orders
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  -- A payment that lands after the customer cancelled is flagged for refund instead.
  update public.orders set razorpay_payment_id = p_payment_id, updated_at = now(),
    payment_status = case when status = 'cancelled' then 'refund_due' else 'paid' end::public.payment_status,
    status = case when status = 'awaiting_payment' then 'placed' else status end
  where razorpay_order_id = p_razorpay_order_id and payment_status in ('pending', 'failed') returning * into o;
  if not found then select * into o from public.orders where razorpay_order_id = p_razorpay_order_id; end if;
  return o;
end $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.place_order, public.restaurant_update_order, public.rider_accept_order,
  public.rider_mark_delivered, public.customer_cancel_order, public.my_role, public.my_restaurant_id to authenticated;
grant execute on function public.mark_order_paid to service_role;

-- Live order updates for all three apps.
alter publication supabase_realtime add table public.orders;
