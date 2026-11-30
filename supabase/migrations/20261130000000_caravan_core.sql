-- =====================================================================
-- Caravan core tables
--
-- Adds new `cv_*` tables next to the existing Speed One platform tables.
-- It does not change any existing table. Applied to the Speed One project
-- on 2026-11-30 with the owner's explicit approval.
--
-- Uses the platform's existing `public.is_platform()` check for admins.
-- Needs: Auth > Anonymous sign-ins enabled (tourists book without a password).
-- =====================================================================

-- ---------------------------------------------------------------- settings
-- One row of admin settings (same shape as AppSettings in src/lib/types.ts):
-- classes, pricing, places, fixedRoutes, airportParkingFee, commission,
-- currencies, languages, paymentMethods, paymentTestMode, terminals,
-- captainRequirements.
create table if not exists public.cv_settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id)
);
alter table public.cv_settings enable row level security;

create policy cv_settings_read on public.cv_settings
  for select to anon, authenticated using (true);
create policy cv_settings_admin_write on public.cv_settings
  for all to authenticated using (public.is_platform()) with check (public.is_platform());

insert into public.cv_settings (id) values (1) on conflict do nothing;

-- ---------------------------------------------------------------- captains
-- A captain + their vehicle. Every application starts as `pending`; only a
-- platform admin can approve it. Optional links to the Speed One ERP records
-- for vehicles that belong to subscribed companies.
create table if not exists public.cv_captains (
  user_id uuid primary key references auth.users (id) on delete cascade,
  class_id text not null,
  profile jsonb not null,             -- name, phone, vehicleModel, modelYear, plate, tourismLicenseNo, tourismCardNo
  approval text not null default 'pending' check (approval in ('pending', 'approved', 'rejected')),
  approval_note text,
  approved_by uuid references auth.users (id),
  approved_at timestamptz,
  organization_id uuid references public.organizations (id),
  vehicle_id uuid references public.vehicles (id),
  driver_id uuid references public.drivers (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.cv_captains enable row level security;

create policy cv_captains_read on public.cv_captains
  for select to authenticated using (user_id = auth.uid() or public.is_platform());
create policy cv_captains_admin_write on public.cv_captains
  for update to authenticated using (public.is_platform()) with check (public.is_platform());
-- No insert/update policy for captains themselves: they go through cv_submit_captain.

create or replace function public.cv_submit_captain(p_user_id uuid, p_class_id text, p_profile jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user_id is distinct from auth.uid() then
    raise exception 'not allowed';
  end if;
  insert into public.cv_captains (user_id, class_id, profile, approval)
  values (p_user_id, p_class_id, p_profile, 'pending')
  on conflict (user_id) do update
    set class_id = excluded.class_id,
        profile = excluded.profile,
        approval = 'pending',          -- any change needs a new approval
        approval_note = null,
        approved_by = null,
        approved_at = null,
        updated_at = now();
end $$;

create or replace function public.cv_review_captain(p_user_id uuid, p_approval text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform() then raise exception 'admins only'; end if;
  if p_approval not in ('approved', 'rejected') then raise exception 'bad approval'; end if;
  update public.cv_captains
     set approval = p_approval, approval_note = p_note,
         approved_by = auth.uid(), approved_at = now(), updated_at = now()
   where user_id = p_user_id;
end $$;

-- Lets the app show admin screens only to platform staff.
create or replace function public.cv_is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.is_platform(), false)
$$;

create or replace function public.cv_is_approved_captain(p_class_id text default null)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.cv_captains
     where user_id = auth.uid() and approval = 'approved'
       and (p_class_id is null or class_id = p_class_id)
  )
$$;

-- ---------------------------------------------------------------- bookings
create table if not exists public.cv_bookings (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,
  customer_id uuid not null references auth.users (id),
  captain_id uuid references auth.users (id),
  status text not null check (status in ('searching', 'quote_pending', 'accepted', 'arrived', 'on_trip', 'completed', 'cancelled')),
  class_id text not null,
  pickup_at timestamptz,
  data jsonb not null,                -- trip details, quote, currency, payment, customer contact
  captain jsonb,                      -- snapshot shown to the customer
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cv_bookings_open_idx on public.cv_bookings (class_id, pickup_at) where status = 'searching';
create index if not exists cv_bookings_customer_idx on public.cv_bookings (customer_id, created_at desc);
create index if not exists cv_bookings_captain_idx on public.cv_bookings (captain_id, pickup_at);
alter table public.cv_bookings enable row level security;

create policy cv_bookings_read on public.cv_bookings
  for select to authenticated using (
    customer_id = auth.uid()
    or captain_id = auth.uid()
    or (status = 'searching' and public.cv_is_approved_captain(class_id))
    or public.is_platform()
  );
-- All writes go through the functions below.

-- Server-side price check: the app's price is ignored and recomputed from cv_settings.
create or replace function public.cv_create_booking(
  p_ref text, p_customer_id uuid, p_status text, p_class_id text, p_pickup_at timestamptz, p_data jsonb
) returns public.cv_bookings language plpgsql security definer set search_path = public as $$
declare
  s jsonb;
  cls jsonb;
  dest jsonb := p_data -> 'destination';
  pax int := greatest(1, coalesce((p_data ->> 'passengers')::int, 1));
  bags int := greatest(0, coalesce((p_data ->> 'bags')::int, 0));
  n int;
  pr jsonb; place jsonb; route jsonb; cur jsonb;
  fare numeric; topup numeric; tolls numeric := 0; parking numeric; pct numeric;
  total numeric; vehicle numeric; commission numeric;
  quote jsonb := null;
  amount numeric := null;
  result public.cv_bookings;
begin
  if p_customer_id is distinct from auth.uid() then raise exception 'not allowed'; end if;
  select data into s from public.cv_settings where id = 1;

  select x.v into cls from jsonb_array_elements(s -> 'classes') as x(v)
   where x.v ->> 'id' = p_class_id and coalesce((x.v ->> 'active')::boolean, true);
  if cls is null then raise exception 'unknown vehicle class'; end if;

  n := greatest(1,
    ceil(pax::numeric / (cls ->> 'seats')::numeric)::int,
    case when (cls ->> 'bags')::int > 0 then ceil(bags::numeric / (cls ->> 'bags')::numeric)::int else 1 end);

  if dest ->> 'kind' = 'place' then
    select x.v into place from jsonb_array_elements(s -> 'places') as x(v) where x.v ->> 'id' = dest ->> 'placeId';
    pr := s -> 'pricing' -> p_class_id;
    if place is null or pr is null then raise exception 'unknown place or price'; end if;
    fare := (pr ->> 'base')::numeric + round((place ->> 'km')::numeric * (pr ->> 'perKm')::numeric, 2);
    topup := round(greatest(0, (pr ->> 'minFare')::numeric - fare), 2);
    tolls := coalesce((place ->> 'tolls')::numeric, 0);
    parking := coalesce((s ->> 'airportParkingFee')::numeric, 0);
    pct := coalesce((s -> 'commission' -> 'byClass' ->> p_class_id)::numeric, (s -> 'commission' ->> 'defaultPct')::numeric, 0);
    commission := round((fare + topup) * pct / 100, 2);
    total := round(fare + topup + tolls + parking, 2);
    vehicle := total - commission;
    quote := jsonb_build_object(
      'classId', p_class_id, 'fixed', false,
      'totalEgp', total * n, 'vehicleEgp', vehicle * n, 'commissionEgp', commission * n,
      'breakdown', jsonb_build_object(
        'base', (pr ->> 'base')::numeric * n,
        'distance', round((place ->> 'km')::numeric * (pr ->> 'perKm')::numeric, 2) * n,
        'tolls', tolls * n, 'parking', parking * n, 'minFareTopUp', topup * n));
  elsif dest ->> 'kind' = 'route' then
    select x.v into route from jsonb_array_elements(s -> 'fixedRoutes') as x(v) where x.v ->> 'id' = dest ->> 'routeId';
    pr := route -> 'prices' -> p_class_id;
    if pr is null then raise exception 'unknown route or price'; end if;
    total := (pr ->> 'customer')::numeric;
    vehicle := (pr ->> 'vehicle')::numeric;
    quote := jsonb_build_object(
      'classId', p_class_id, 'fixed', true,
      'totalEgp', total * n, 'vehicleEgp', vehicle * n, 'commissionEgp', (total - vehicle) * n,
      'breakdown', jsonb_build_object('base', total * n, 'distance', 0, 'tolls', 0, 'parking', 0, 'minFareTopUp', 0));
  end if;

  if quote is not null then
    select x.v into cur from jsonb_array_elements(s -> 'currencies') as x(v) where x.v ->> 'code' = p_data ->> 'currency';
    if cur is null then raise exception 'unknown currency'; end if;
    amount := case when cur ->> 'code' = 'EGP'
                   then ceil((quote ->> 'totalEgp')::numeric)
                   else ceil(round((quote ->> 'totalEgp')::numeric / (cur ->> 'egpRate')::numeric, 2)) end;
  end if;

  insert into public.cv_bookings (ref, customer_id, status, class_id, pickup_at, data)
  values (
    p_ref, p_customer_id,
    case when quote is null then 'quote_pending' else 'searching' end,
    p_class_id, p_pickup_at,
    p_data || jsonb_build_object('quote', quote, 'amountInCurrency', amount, 'vehicles', n))
  returning * into result;
  return result;
end $$;

-- First approved captain of the right class wins; the row lock stops double-accepts.
create or replace function public.cv_accept_booking(p_booking_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  b public.cv_bookings;
  c public.cv_captains;
begin
  select * into c from public.cv_captains where user_id = auth.uid() and approval = 'approved';
  if not found then raise exception 'captain not approved'; end if;
  select * into b from public.cv_bookings where id = p_booking_id for update;
  if not found or b.status <> 'searching' then raise exception 'booking no longer available'; end if;
  if b.class_id <> c.class_id then raise exception 'wrong vehicle class'; end if;
  update public.cv_bookings
     set status = 'accepted', captain_id = auth.uid(), updated_at = now(),
         captain = jsonb_build_object(
           'name', c.profile ->> 'name', 'phone', c.profile ->> 'phone', 'plate', c.profile ->> 'plate',
           'vehicle', concat_ws(' ', c.profile ->> 'vehicleModel', c.profile ->> 'modelYear'))
   where id = p_booking_id;
end $$;

create or replace function public.cv_set_booking_status(p_booking_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare b public.cv_bookings;
begin
  select * into b from public.cv_bookings where id = p_booking_id for update;
  if not found then raise exception 'not found'; end if;
  if public.is_platform() then
    null; -- admins can set any status
  elsif b.customer_id = auth.uid() and p_status = 'cancelled' and b.status in ('searching', 'quote_pending', 'accepted') then
    null;
  elsif b.captain_id = auth.uid() and (
        (b.status = 'accepted' and p_status = 'arrived') or
        (b.status = 'arrived' and p_status = 'on_trip') or
        (b.status = 'on_trip' and p_status = 'completed')) then
    null;
  else
    raise exception 'status change not allowed';
  end if;
  update public.cv_bookings set status = p_status, updated_at = now() where id = p_booking_id;
end $$;

-- Only signed-in users (tourists sign in anonymously) may call these.
revoke all on function public.cv_review_captain(uuid, text, text) from public, anon;
revoke all on function public.cv_submit_captain(uuid, text, jsonb) from public, anon;
revoke all on function public.cv_create_booking(text, uuid, text, text, timestamptz, jsonb) from public, anon;
revoke all on function public.cv_accept_booking(uuid) from public, anon;
revoke all on function public.cv_set_booking_status(uuid, text) from public, anon;
revoke all on function public.cv_is_approved_captain(text) from public, anon;
grant execute on function public.cv_review_captain(uuid, text, text) to authenticated;
grant execute on function public.cv_submit_captain(uuid, text, jsonb) to authenticated;
grant execute on function public.cv_create_booking(text, uuid, text, text, timestamptz, jsonb) to authenticated;
grant execute on function public.cv_accept_booking(uuid) to authenticated;
grant execute on function public.cv_set_booking_status(uuid, text) to authenticated;
grant execute on function public.cv_is_approved_captain(text) to authenticated;
grant execute on function public.cv_is_admin() to authenticated;

-- Live updates for the customer and captain screens.
alter publication supabase_realtime add table public.cv_bookings;
