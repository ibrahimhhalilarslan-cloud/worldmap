-- Reservation anti-abuse controls: public callers must use the Edge Function.
revoke all on function public.reserve_pixel_block(text,text,integer,integer,integer,integer)
  from public, anon, authenticated;
grant execute on function public.reserve_pixel_block(text,text,integer,integer,integer,integer)
  to service_role;
drop policy if exists "Public can create short reservations" on public.pixel_blocks;
revoke insert on public.pixel_blocks from anon, authenticated;

create table if not exists private.worldmap_reservation_rate_limits (
  ip_hash text primary key,
  window_started_at timestamptz not null default now(),
  window_count integer not null default 0,
  day_started_at timestamptz not null default now(),
  day_count integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table private.worldmap_reservation_rate_limits enable row level security;
revoke all on private.worldmap_reservation_rate_limits from public, anon, authenticated, service_role;

create or replace function public.consume_worldmap_reservation_rate_limit(p_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, private
as $$
declare
  v_window_count integer;
  v_day_count integer;
begin
  if p_ip_hash is null or length(p_ip_hash) <> 64 or p_ip_hash !~ '^[0-9a-f]{64}$' then
    return false;
  end if;
  insert into private.worldmap_reservation_rate_limits(
    ip_hash, window_started_at, window_count, day_started_at, day_count, updated_at
  ) values (p_ip_hash, now(), 1, now(), 1, now())
  on conflict (ip_hash) do update set
    window_count = case when private.worldmap_reservation_rate_limits.window_started_at <= now() - interval '10 minutes'
      then 1 else private.worldmap_reservation_rate_limits.window_count + 1 end,
    window_started_at = case when private.worldmap_reservation_rate_limits.window_started_at <= now() - interval '10 minutes'
      then now() else private.worldmap_reservation_rate_limits.window_started_at end,
    day_count = case when private.worldmap_reservation_rate_limits.day_started_at <= now() - interval '24 hours'
      then 1 else private.worldmap_reservation_rate_limits.day_count + 1 end,
    day_started_at = case when private.worldmap_reservation_rate_limits.day_started_at <= now() - interval '24 hours'
      then now() else private.worldmap_reservation_rate_limits.day_started_at end,
    updated_at = now()
  returning window_count, day_count into v_window_count, v_day_count;
  return v_window_count <= 5 and v_day_count <= 25;
end;
$$;
revoke all on function public.consume_worldmap_reservation_rate_limit(text) from public, anon, authenticated;
grant execute on function public.consume_worldmap_reservation_rate_limit(text) to service_role;
