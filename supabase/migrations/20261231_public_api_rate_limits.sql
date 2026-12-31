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
