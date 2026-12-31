-- HOPE Digital Growth: run this in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.chatbot_settings (
  id boolean primary key default true check (id),
  instructions text not null default '',
  api_key_encrypted text,
  updated_at timestamptz not null default now()
);
alter table public.chatbot_settings enable row level security;
revoke all on public.chatbot_settings from anon, authenticated;
grant all on public.chatbot_settings to service_role;

create table if not exists public.public_api_rate_limits (
  key_hash text primary key check (key_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0)
);
create index if not exists public_api_rate_limits_window_idx
  on public.public_api_rate_limits(window_started_at);
alter table public.public_api_rate_limits enable row level security;
revoke all on public.public_api_rate_limits from anon, authenticated;
grant all on public.public_api_rate_limits to service_role;

create or replace function public.consume_public_api_limit(
  p_key_hash text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  allowed boolean;
begin
  if p_key_hash !~ '^[0-9a-f]{64}$'
    or p_limit < 1
    or p_limit > 100
    or p_window_seconds < 1
    or p_window_seconds > 86400 then
    raise exception 'Invalid public API rate limit parameters.';
  end if;

  delete from public.public_api_rate_limits
  where key_hash in (
    select key_hash
    from public.public_api_rate_limits
    where window_started_at < now() - interval '1 day'
    order by window_started_at
    limit 100
  );

  insert into public.public_api_rate_limits as current_window (key_hash, window_started_at, request_count)
  values (p_key_hash, now(), 1)
  on conflict (key_hash) do update
  set window_started_at = case
        when current_window.window_started_at + make_interval(secs => p_window_seconds) <= now() then now()
        else current_window.window_started_at
      end,
      request_count = case
        when current_window.window_started_at + make_interval(secs => p_window_seconds) <= now() then 1
        else current_window.request_count + 1
      end
  returning request_count <= p_limit into allowed;

  return allowed;
end;
$$;
revoke all on function public.consume_public_api_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_public_api_limit(text, integer, integer) to service_role;

create table if not exists public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  description text,
  category text not null check (category in ('R eal Estate Video','BTS','Creative Post','Campaign','Other')),
  media_type text not null check (media_type in ('image','video')),
  media_url text not null,
  media_path text not null,
  thumbnail_url text,
  thumbnail_path text,
  featured boolean not null default false,
  published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists portfolio_public_order_idx on public.portfolio_items(published, featured desc, sort_order, created_at desc);

create table if not exists public.client_partners (
  id uuid primary key default gen_random_uuid(),
  company_name text not null check (length(btrim(company_name)) between 2 and 120),
  partner_type text not null check (partner_type in ('developer','builder')),
  published boolean not null default true,
  map_url text,
  work_details text,
  created_at timestamptz not null default now()
);
alter table public.client_partners add column if not exists map_url text;
alter table public.client_partners add column if not exists work_details text;
create unique index if not exists client_partners_type_name_idx
  on public.client_partners(partner_type, lower(company_name));
create index if not exists client_partners_public_order_idx
  on public.client_partners(published, partner_type, company_name);

create table if not exists public.client_partner_portfolio_items (
  partner_id uuid not null references public.client_partners(id) on delete cascade,
  portfolio_item_id uuid not null references public.portfolio_items(id) on delete cascade,
  sort_order integer not null default 0,
  primary key (partner_id, portfolio_item_id)
);
create index if not exists client_partner_portfolio_items_item_idx
  on public.client_partner_portfolio_items(portfolio_item_id);

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  business text not null,
  email text not null,
  phone text not null,
  service text not null default 'Meta Ads',
  message text,
  status text not null default 'new' check (status in ('new','contacted','qualified','closed')),
  created_at timestamptz not null default now()
);
create index if not exists enquiries_created_idx on public.enquiries(created_at desc);

alter table public.admin_users enable row level security;
alter table public.portfolio_items enable row level security;
alter table public.client_partners enable row level security;
alter table public.client_partner_portfolio_items enable row level security;
alter table public.enquiries enable row level security;

-- Public can only read published portfolio entries.
drop policy if exists "Public read published portfolio" on public.portfolio_items;
create policy "Public read published portfolio" on public.portfolio_items
for select to anon, authenticated using (published = true);

drop policy if exists "Public read published client partners" on public.client_partners;
create policy "Public read published client partners" on public.client_partners
for select to anon, authenticated using (published = true);

grant select on public.client_partners to anon, authenticated;

drop policy if exists "Public read published partner work" on public.client_partner_portfolio_items;
create policy "Public read published partner work" on public.client_partner_portfolio_items
for select to anon, authenticated using (
  exists (
    select 1 from public.client_partners partner
    where partner.id = client_partner_portfolio_items.partner_id and partner.published = true
  )
  and exists (
    select 1 from public.portfolio_items item
    where item.id = client_partner_portfolio_items.portfolio_item_id and item.published = true
  )
);
grant select on public.client_partner_portfolio_items to anon, authenticated;

-- Signed-in admins can read admin allowlist rows only for themselves.
drop policy if exists "Admin can read own allowlist row" on public.admin_users;
create policy "Admin can read own allowlist row" on public.admin_users
for select to authenticated using (auth.uid() = user_id);

-- Enquiries are inserted via API using anon Supabase session.
drop policy if exists "Public submit enquiry" on public.enquiries;
create policy "Public submit enquiry" on public.enquiries
for insert to anon, authenticated with check (
  length(name) between 1 and 100 and
  length(business) between 1 and 120 and
  length(email) between 3 and 180 and
  length(phone) between 1 and 30
);

-- Create public Storage bucket for portfolio media.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio','portfolio',true,262144000,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public=true, file_size_limit=262144000,
  allowed_mime_types=excluded.allowed_mime_types;

-- Public read only. Upload/delete operations use the server-only service role after admin check.
drop policy if exists "Public read portfolio files" on storage.objects;
create policy "Public read portfolio files" on storage.objects
for select to anon, authenticated using (bucket_id = 'portfolio');

-- IMPORTANT: After creating an admin user in Supabase Authentication, authorize that UUID:
-- insert into public.admin_users(user_id) values ('AUTH_USER_UUID_HERE');
