-- Controle de envio do e-mail de redefinição de senha (antiabuso).
-- Só o backend (service role) acessa: RLS ligada e sem políticas públicas.
create table if not exists public.password_reset_requests (
  email_hash text primary key,
  requests integer not null default 1,
  window_started_at timestamptz not null default now(),
  last_request_at timestamptz not null default now()
);

alter table public.password_reset_requests enable row level security;

revoke all on public.password_reset_requests from anon, authenticated;
