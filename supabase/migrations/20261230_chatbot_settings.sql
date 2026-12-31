create table if not exists public.chatbot_settings (
  id boolean primary key default true check (id),
  instructions text not null default '',
  api_key_encrypted text,
  updated_at timestamptz not null default now()
);

alter table public.chatbot_settings enable row level security;
revoke all on public.chatbot_settings from anon, authenticated;
grant all on public.chatbot_settings to service_role;
