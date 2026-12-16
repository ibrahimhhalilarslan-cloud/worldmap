-- WorldMap shared pixel inventory
-- Apply this migration in the linked Supabase project before enabling client writes.

create extension if not exists btree_gist;

create table if not exists public.pixel_blocks (
  id uuid primary key default gen_random_uuid(),
  region_id text not null,
  region_name text not null,
  x0 integer not null,
  y0 integer not null,
  x1 integer not null,
  y1 integer not null,
  status text not null default 'reserved' check (status in ('reserved','sold')),
  owner_name text,
  website_url text,
  logo_url text,
  payment_reference text,
  reserved_until timestamptz,
  created_at timestamptz not null default now(),
  constraint pixel_blocks_valid_bounds check (
    x0 >= 0 and y0 >= 0 and x1 <= 1000 and y1 <= 1000 and x1 > x0 and y1 > y0
  ),
  constraint pixel_blocks_snap_alignment check (
    mod(x0,10)=0 and mod(y0,10)=0 and mod(x1,10)=0 and mod(y1,10)=0
  )
);

-- Sold rectangles in the same region may never overlap.
alter table public.pixel_blocks
  drop constraint if exists pixel_blocks_no_sold_overlap;
alter table public.pixel_blocks
  add constraint pixel_blocks_no_sold_overlap
  exclude using gist (
    region_id with =,
    int4range(x0,x1,'[)') with &&,
    int4range(y0,y1,'[)') with &&
  ) where (status = 'sold');

create index if not exists pixel_blocks_region_status_idx
  on public.pixel_blocks(region_id,status);

alter table public.pixel_blocks enable row level security;
grant select on public.pixel_blocks to anon, authenticated;

drop policy if exists "Public can view sold pixel blocks" on public.pixel_blocks;
create policy "Public can view sold pixel blocks"
  on public.pixel_blocks for select
  to anon, authenticated
  using (status = 'sold');

-- All reservations go through this function so simultaneous visitors cannot
-- reserve intersecting rectangles in the same region.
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
security definer
set search_path = public, pg_temp
as $$
declare
  new_id uuid;
begin
  if p_region_id is null or length(trim(p_region_id)) = 0
     or p_region_name is null or length(trim(p_region_name)) = 0 then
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

  insert into public.pixel_blocks(
    region_id,region_name,x0,y0,x1,y1,status,reserved_until
  ) values (
    p_region_id,p_region_name,p_x0,p_y0,p_x1,p_y1,'reserved',now()+interval '15 minutes'
  ) returning id into new_id;

  return new_id;
end;
$$;

revoke all on function public.reserve_pixel_block(text,text,integer,integer,integer,integer) from public;
grant execute on function public.reserve_pixel_block(text,text,integer,integer,integer,integer) to anon, authenticated;

-- Intentionally no public INSERT/UPDATE/DELETE policy.
-- Payment confirmation and marking a reservation as sold must be performed
-- by a trusted server-side webhook or administrator, never by browser code.
