create sequence if not exists public.order_code_seq start with 1;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique
    default ('TT-' || lpad(nextval('public.order_code_seq')::text, 7, '0')),
  idempotency_key uuid not null unique,
  customer_name text not null,
  customer_phone text not null,
  shipping_address text not null,
  customer_note text not null default '',
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  subtotal bigint not null check (subtotal >= 0),
  shipping_fee bigint not null default 0 check (shipping_fee = 0),
  status text not null default 'new'
    check (status in ('new', 'confirmed', 'processing', 'shipped', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

alter table public.orders enable row level security;

revoke all on table public.orders from anon, authenticated;
revoke all on sequence public.order_code_seq from anon, authenticated;
grant all on table public.orders to service_role;
grant usage, select on sequence public.order_code_seq to service_role;

create table if not exists public.order_rate_limits (
  fingerprint text primary key check (fingerprint ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0)
);

alter table public.order_rate_limits enable row level security;
revoke all on table public.order_rate_limits from anon, authenticated;
grant all on table public.order_rate_limits to service_role;
create index if not exists order_rate_limits_window_started_at_idx
  on public.order_rate_limits (window_started_at);

create or replace function public.consume_order_rate_limit(p_fingerprint text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  delete from public.order_rate_limits
  where window_started_at < now() - interval '1 day';

  insert into public.order_rate_limits (fingerprint, window_started_at, request_count)
  values (p_fingerprint, now(), 1)
  on conflict (fingerprint) do update
  set
    window_started_at = case
      when public.order_rate_limits.window_started_at < now() - interval '10 minutes' then now()
      else public.order_rate_limits.window_started_at
    end,
    request_count = case
      when public.order_rate_limits.window_started_at < now() - interval '10 minutes' then 1
      else public.order_rate_limits.request_count + 1
    end
  returning request_count into v_count;

  return v_count <= 10;
end;
$$;

revoke all on function public.consume_order_rate_limit(text) from public, anon, authenticated;
grant execute on function public.consume_order_rate_limit(text) to service_role;
