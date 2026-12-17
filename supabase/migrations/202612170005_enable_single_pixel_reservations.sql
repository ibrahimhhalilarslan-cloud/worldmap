-- Switch WorldMap reservations from 10x10 blocks to individual pixels.
-- Preserve the hardened Edge Function-only reservation path.
alter table public.pixel_blocks
  drop constraint if exists pixel_blocks_snap_alignment;

alter table public.pixel_blocks
  drop constraint if exists pixel_blocks_max_area;
alter table public.pixel_blocks
  add constraint pixel_blocks_max_area
  check ((x1 - x0) * (y1 - y0) <= 10000);

create or replace function public.reserve_pixel_block(
  p_region_id text,
  p_region_name text,
  p_x0 integer,
  p_y0 integer,
  p_x1 integer,
  p_y1 integer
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
     or p_x1 <= p_x0 or p_y1 <= p_y0 then
    raise exception 'Invalid pixel rectangle';
  end if;

  if (p_x1-p_x0) * (p_y1-p_y0) > 10000 then
    raise exception 'Selection is too large';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_region_id,0));

  if exists (
    select 1 from public.pixel_blocks b
    where b.region_id = p_region_id
      and (b.status = 'sold' or (b.status = 'reserved' and b.reserved_until > now()))
      and int4range(b.x0,b.x1,'[)') && int4range(p_x0,p_x1,'[)')
      and int4range(b.y0,b.y1,'[)') && int4range(p_y0,p_y1,'[)')
  ) then
    raise exception 'This pixel area is no longer available';
  end if;

  new_id := gen_random_uuid();
  insert into public.pixel_blocks(
    id,region_id,region_name,x0,y0,x1,y1,status,reserved_until
  ) values (
    new_id,p_region_id,p_region_name,p_x0,p_y0,p_x1,p_y1,'reserved',now()+interval '15 minutes'
  );

  return new_id;
end;
$$;

revoke all on function public.reserve_pixel_block(text,text,integer,integer,integer,integer) from public, anon, authenticated;
grant execute on function public.reserve_pixel_block(text,text,integer,integer,integer,integer) to service_role;
