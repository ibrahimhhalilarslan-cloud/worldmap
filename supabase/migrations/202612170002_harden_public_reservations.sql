-- Harden public reservations: caller privileges + RLS + private overlap trigger.
-- SECURITY DEFINER is kept only on a private trigger function, never on an exposed RPC.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.enforce_pixel_block_no_overlap()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.region_id, 0));
  if exists (
    select 1 from public.pixel_blocks b
    where b.region_id = new.region_id
      and b.id <> new.id
      and (b.status = 'sold' or (b.status = 'reserved' and b.reserved_until > now()))
      and int4range(b.x0, b.x1, '[)') && int4range(new.x0, new.x1, '[)')
      and int4range(b.y0, b.y1, '[)') && int4range(new.y0, new.y1, '[)')
  ) then
    raise exception 'This pixel area is no longer available';
  end if;
  return new;
end;
$$;
revoke all on function private.enforce_pixel_block_no_overlap() from public, anon, authenticated;

drop trigger if exists pixel_blocks_prevent_overlap on public.pixel_blocks;
create trigger pixel_blocks_prevent_overlap
before insert or update of region_id, x0, y0, x1, y1, status, reserved_until
on public.pixel_blocks for each row
execute function private.enforce_pixel_block_no_overlap();

alter table public.pixel_blocks drop constraint if exists pixel_blocks_max_area;
alter table public.pixel_blocks add constraint pixel_blocks_max_area
check (((x1 - x0) / 10) * ((y1 - y0) / 10) <= 10000);

drop policy if exists "Public can create short reservations" on public.pixel_blocks;
create policy "Public can create short reservations"
on public.pixel_blocks for insert to anon, authenticated
with check (
  status = 'reserved'
  and reserved_until > now()
  and reserved_until <= now() + interval '15 minutes 5 seconds'
  and owner_name is null
  and website_url is null
  and logo_url is null
  and payment_reference is null
);

grant insert (id, region_id, region_name, x0, y0, x1, y1, reserved_until)
on public.pixel_blocks to anon, authenticated;

create or replace function public.reserve_pixel_block(
  p_region_id text, p_region_name text,
  p_x0 integer, p_y0 integer, p_x1 integer, p_y1 integer
)
returns uuid
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  new_id uuid;
begin
  if p_region_id is null or length(trim(p_region_id)) = 0 or length(p_region_id) > 200
     or p_region_name is null or length(trim(p_region_name)) = 0 or length(p_region_name) > 200 then
    raise exception 'Region information is required';
  end if;
  if p_x0 < 0 or p_y0 < 0 or p_x1 > 1000 or p_y1 > 1000
     or p_x1 <= p_x0 or p_y1 <= p_y0
     or mod(p_x0,10) <> 0 or mod(p_y0,10) <> 0
     or mod(p_x1,10) <> 0 or mod(p_y1,10) <> 0 then
    raise exception 'Invalid pixel rectangle';
  end if;
  if ((p_x1-p_x0)/10) * ((p_y1-p_y0)/10) > 10000 then
    raise exception 'Selection is too large';
  end if;
  new_id := gen_random_uuid();
  insert into public.pixel_blocks(id,region_id,region_name,x0,y0,x1,y1,reserved_until)
  values (new_id,p_region_id,p_region_name,p_x0,p_y0,p_x1,p_y1,now()+interval '15 minutes');
  return new_id;
end;
$$;
revoke all on function public.reserve_pixel_block(text,text,integer,integer,integer,integer) from public;
grant execute on function public.reserve_pixel_block(text,text,integer,integer,integer,integer) to anon, authenticated;
