alter table public.client_partners enable row level security;

grant select on public.client_partners to anon, authenticated;

drop policy if exists "Public read published client partners" on public.client_partners;
create policy "Public read published client partners" on public.client_partners
for select to anon, authenticated using (published = true);
