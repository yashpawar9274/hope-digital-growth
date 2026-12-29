alter table public.client_partners add column if not exists map_url text;
alter table public.client_partners add column if not exists work_details text;
alter table public.client_partners enable row level security;
grant select on public.client_partners to anon, authenticated;

drop policy if exists "Public read published client partners" on public.client_partners;
create policy "Public read published client partners" on public.client_partners
for select to anon, authenticated using (published = true);

create table if not exists public.client_partner_portfolio_items (
  partner_id uuid not null references public.client_partners(id) on delete cascade,
  portfolio_item_id uuid not null references public.portfolio_items(id) on delete cascade,
  sort_order integer not null default 0,
  primary key (partner_id, portfolio_item_id)
);
create index if not exists client_partner_portfolio_items_item_idx
  on public.client_partner_portfolio_items(portfolio_item_id);

alter table public.client_partner_portfolio_items enable row level security;
grant select on public.client_partner_portfolio_items to anon, authenticated;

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
