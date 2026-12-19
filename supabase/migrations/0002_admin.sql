-- QRLocs admin: staff roles, a shared venue catalog with a review queue, and an audit log.
-- Run after 0001_accounts.sql in the Supabase SQL editor (or `supabase db push`).
-- All staff writes go through server.ts (/api/admin/*) with the service-role key;
-- the policies below only cover what signed-in app users may do directly.

-- ---------------------------------------------------------------------------
-- Roles: no row = regular user.
-- ---------------------------------------------------------------------------
create table if not exists public.user_roles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role       text not null check (role in ('admin', 'moderator')),
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now()
);

alter table public.user_roles enable row level security;

drop policy if exists "user_roles_select_own" on public.user_roles;
create policy "user_roles_select_own" on public.user_roles
  for select using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Venue catalog. match_key = canonical QR payload (see src/lib/qrMatch.ts):
-- for URLs, lowercase host + path without query/hash, so per-table codes share one venue.
-- ---------------------------------------------------------------------------
create table if not exists public.venues (
  id               uuid primary key default gen_random_uuid(),
  match_key        text not null unique,
  qr_payload       text not null,
  name             text not null,
  type             text not null default 'restaurant' check (type in ('restaurant', 'bar', 'cafe', 'bistro')),
  cuisine          text not null default '',
  menu_url         text not null default '',
  location         jsonb not null default '{}'::jsonb,
  price_tier       text not null default '$$' check (price_tier in ('$', '$$', '$$$', '$$$$')),
  flavor_profile   jsonb not null default '{"umami":50,"spicy":50,"sweetAcid":50,"bitterHerbal":50,"richness":50}'::jsonb,
  vibe             text not null default '',
  signature_items  text[] not null default '{}',
  hero_image       text,
  featured         boolean not null default false,
  status           text not null default 'pending' check (status in ('approved', 'pending', 'rejected')),
  submitted_by     uuid references auth.users (id) on delete set null,
  reviewed_by      uuid references auth.users (id) on delete set null,
  reviewed_at      timestamptz,
  submission_count integer not null default 1,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists venues_status_idx on public.venues (status);

alter table public.venues enable row level security;

-- Signed-in users see only approved venues. No insert/update/delete policies:
-- users submit through submit_venue() below, staff through the server.
drop policy if exists "venues_select_approved" on public.venues;
create policy "venues_select_approved" on public.venues
  for select to authenticated using (status = 'approved');

-- Column-level grants: app users can't read who submitted/reviewed a venue or demand counts.
revoke select on public.venues from anon, authenticated;
grant select (id, match_key, qr_payload, name, type, cuisine, menu_url, location, price_tier,
              flavor_profile, vibe, signature_items, hero_image, featured, status, updated_at)
  on public.venues to authenticated;

create or replace function public.touch_venues_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists venues_touch_updated_at on public.venues;
create trigger venues_touch_updated_at
  before update on public.venues
  for each row execute function public.touch_venues_updated_at();

-- Submit a scanned, unknown venue for review. A repeat submission of a still-pending
-- venue only bumps submission_count (demand signal); approved/rejected rows are untouched.
create or replace function public.submit_venue(
  p_match_key       text,
  p_qr_payload      text,
  p_name            text,
  p_type            text,
  p_cuisine         text,
  p_menu_url        text,
  p_location        jsonb,
  p_price_tier      text,
  p_flavor_profile  jsonb,
  p_vibe            text,
  p_signature_items text[]
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  if coalesce(length(p_match_key), 0) = 0 or length(p_match_key) > 2048 then
    raise exception 'invalid match key';
  end if;

  insert into public.venues (
    match_key, qr_payload, name, type, cuisine, menu_url, location, price_tier,
    flavor_profile, vibe, signature_items, status, submitted_by
  ) values (
    p_match_key,
    left(p_qr_payload, 2048),
    left(coalesce(nullif(p_name, ''), 'Unnamed venue'), 200),
    case when p_type in ('restaurant', 'bar', 'cafe', 'bistro') then p_type else 'restaurant' end,
    left(coalesce(p_cuisine, ''), 200),
    left(coalesce(p_menu_url, ''), 2048),
    coalesce(p_location, '{}'::jsonb),
    case when p_price_tier in ('$', '$$', '$$$', '$$$$') then p_price_tier else '$$' end,
    coalesce(p_flavor_profile, '{"umami":50,"spicy":50,"sweetAcid":50,"bitterHerbal":50,"richness":50}'::jsonb),
    left(coalesce(p_vibe, ''), 500),
    coalesce(p_signature_items[1:8], '{}'),
    'pending',
    auth.uid()
  )
  on conflict (match_key) do update
    set submission_count = public.venues.submission_count + 1
    where public.venues.status = 'pending';
end;
$$;

revoke all on function public.submit_venue(text, text, text, text, text, text, jsonb, text, jsonb, text, text[]) from public, anon;
grant execute on function public.submit_venue(text, text, text, text, text, text, jsonb, text, jsonb, text, text[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Audit log: service role only (RLS on, no policies).
-- ---------------------------------------------------------------------------
create table if not exists public.admin_audit_log (
  id          bigserial primary key,
  actor_id    uuid references auth.users (id) on delete set null,
  actor_email text,
  action      text not null,
  target_type text not null,
  target_id   text,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists admin_audit_log_created_idx on public.admin_audit_log (created_at desc);

alter table public.admin_audit_log enable row level security;

-- ---------------------------------------------------------------------------
-- Seed: the scanner's sample codes, approved and featured (shown as scan presets).
-- ---------------------------------------------------------------------------
insert into public.venues (match_key, qr_payload, name, type, cuisine, menu_url, location, price_tier, flavor_profile, vibe, signature_items, featured, status)
values
  ('qrlocs.menu/nyc/bar-botanica', 'https://qrlocs.menu/nyc/bar-botanica?table=04', 'Bar Botanica & Vinyl Room', 'bar', 'Bespoke Amaro & Cocktails', 'https://qrlocs.menu/nyc/bar-botanica',
   '{"lat":40.7208,"lng":-73.9875,"address":"142 Orchard St","district":"Lower East Side","city":"New York"}', '$$$',
   '{"umami":45,"spicy":35,"sweetAcid":75,"bitterHerbal":94,"richness":40}',
   'Dimly lit wood paneling, curated vinyl jazz, vintage cocktail glassware',
   array['Smoked Rosemary Negroni', 'Charred Citrus Highball', 'Olive Oil Marinated Manchego'], true, 'approved'),
  ('qrlocs.menu/nyc/kurobuta', 'https://qrlocs.menu/nyc/kurobuta?seat=counter-8', 'Kurobuta Tonkotsu & Raw Bar', 'restaurant', 'Japanese Izakaya & Ramen', 'https://qrlocs.menu/nyc/kurobuta',
   '{"lat":40.7182,"lng":-73.9912,"address":"88 Allen St","district":"Lower East Side","city":"New York"}', '$$',
   '{"umami":96,"spicy":78,"sweetAcid":55,"bitterHerbal":30,"richness":90}',
   'Steaming broth steam, rhythmic chef calls, counter stools and neon glow',
   array['24-Hr Smoked Tonkotsu with Rayu', 'Charred Wagyu Gyoza', 'Yuzu Hamachi Crudo'], true, 'approved'),
  ('qrlocs.menu/nyc/oaxaca-nocturna', 'https://qrlocs.menu/nyc/oaxaca-nocturna?table=patio-2', 'Oaxaca Nocturna Mezcaleria', 'bar', 'Artisanal Mezcal & Small Bites', 'https://qrlocs.menu/nyc/oaxaca-nocturna',
   '{"lat":40.7220,"lng":-73.9860,"address":"215 Broome St","district":"Lower East Side","city":"New York"}', '$$',
   '{"umami":70,"spicy":88,"sweetAcid":82,"bitterHerbal":85,"richness":65}',
   'Copal incense, clay copitas, candlelit brick courtyard with live guitar',
   array['Tobalá Mezcal Flight with Sal de Gusano', 'Oaxacan Black Mole Tlayuda', 'Guajillo Spiced Aguachile'], true, 'approved'),
  ('qrlocs.menu/nyc/szechuan-pavilion', 'https://qrlocs.menu/nyc/szechuan-pavilion?table=19', 'Szechuan Spice Pavilion', 'restaurant', 'Chengdu Regional Specialties', 'https://qrlocs.menu/nyc/szechuan-pavilion',
   '{"lat":40.7142,"lng":-73.9960,"address":"38 East Broadway","district":"Chinatown","city":"New York"}', '$$',
   '{"umami":94,"spicy":98,"sweetAcid":65,"bitterHerbal":48,"richness":82}',
   'Tingling peppercorn aromatics, sizzling clay pots, sharing round tables',
   array['Tingly Mala Chong Qing Crispy Chicken', 'Dan Dan Noodles with Preserved Greens', 'Poached Fish in Szechuan Chili Oil'], true, 'approved'),
  ('qrlocs.menu/nyc/cave-petillant', 'https://qrlocs.menu/nyc/cave-petillant?table=14', 'Cave Pétillant Wine Bar', 'bistro', 'Natural Wine & Basque Tapas', 'https://qrlocs.menu/nyc/cave-petillant',
   '{"lat":40.7235,"lng":-73.9920,"address":"76 Kenmare St","district":"SoHo / Nolita","city":"New York"}', '$$$',
   '{"umami":82,"spicy":40,"sweetAcid":92,"bitterHerbal":68,"richness":60}',
   'Unfiltered skin-contact wines by the glass, sourdough bread basket, warm chatter',
   array['Cantabrian Anchovies on Cultured Butter Toast', 'Gilda Pintxos with Pickled Guindilla', 'Austrian Skin-Contact Grüner'], true, 'approved')
on conflict (match_key) do nothing;

-- ---------------------------------------------------------------------------
-- Bootstrap the first admin (run once, with your own sign-in email):
--
--   insert into public.user_roles (user_id, role)
--   select id, 'admin' from auth.users where email = 'you@example.com'
--   on conflict (user_id) do update set role = 'admin';
-- ---------------------------------------------------------------------------
