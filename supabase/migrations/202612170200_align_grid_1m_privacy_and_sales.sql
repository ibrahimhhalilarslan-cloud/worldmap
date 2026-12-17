-- WorldMap: keep the repo in sync with the live database (1,000,000 x 1,000,000
-- grid), close a privacy gap, clean up old reservations and add sale tools.
--
-- Safe to run more than once. It does not rescale or delete any sold rows.

-- 1) Grid size ---------------------------------------------------------------
-- The live database was already expanded to 1,000,000. These statements record
-- that state in the repo. bigint avoids 32-bit overflow (1,000,000 * 1,000,000).
alter table public.pixel_blocks drop constraint if exists pixel_blocks_valid_bounds;
alter table public.pixel_blocks drop constraint if exists pixel_blocks_max_area;

alter table public.pixel_blocks
  add constraint pixel_blocks_valid_bounds
  check (x0 >= 0 and y0 >= 0 and x1 <= 1000000 and y1 <= 1000000 and x1 > x0 and y1 > y0),
  add constraint pixel_blocks_max_area
  check (((x1 - x0)::bigint * (y1 - y0)::bigint) <= 1000000000000);

-- 2) Reservations ------------------------------------------------------------
-- Same rules as before (max 10,000 pixels per public reservation). New: expired
-- reservations older than 24 hours are removed here, so the table does not grow
-- forever. The 24-hour delay leaves time to match a late payment with
-- mark_pixel_block_sold().
create or replace function public.reserve_pixel_block(
  p_region_id text, p_region_name text,
  p_x0 integer, p_y0 integer, p_x1 integer, p_y1 integer
) returns uuid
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

  if p_x0 is null or p_y0 is null or p_x1 is null or p_y1 is null
     or p_x0 < 0 or p_y0 < 0 or p_x1 > 1000000 or p_y1 > 1000000
     or p_x1 <= p_x0 or p_y1 <= p_y0 then
    raise exception 'Invalid pixel rectangle';
  end if;

  if (p_x1 - p_x0)::bigint * (p_y1 - p_y0)::bigint > 10000 then
    raise exception 'Selection is too large';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_region_id, 0));

  delete from public.pixel_blocks
  where region_id = p_region_id
    and status = 'reserved'
    and reserved_until < now() - interval '24 hours';

  if exists (
    select 1 from public.pixel_blocks b
    where b.region_id = p_region_id
      and (b.status = 'sold' or (b.status = 'reserved' and b.reserved_until > now()))
      and int4range(b.x0, b.x1, '[)') && int4range(p_x0, p_x1, '[)')
      and int4range(b.y0, b.y1, '[)') && int4range(p_y0, p_y1, '[)')
  ) then
    raise exception 'This pixel area is no longer available';
  end if;

  new_id := gen_random_uuid();
  insert into public.pixel_blocks(id, region_id, region_name, x0, y0, x1, y1, status, reserved_until)
  values (new_id, p_region_id, p_region_name, p_x0, p_y0, p_x1, p_y1, 'reserved', now() + interval '15 minutes');
  return new_id;
end;
$$;

revoke all on function public.reserve_pixel_block(text, text, integer, integer, integer, integer)
  from public, anon, authenticated;
grant execute on function public.reserve_pixel_block(text, text, integer, integer, integer, integer)
  to service_role;

-- 3) Privacy -----------------------------------------------------------------
-- Visitors could read every column of sold rows, including payment_reference,
-- and held needless UPDATE, DELETE and TRUNCATE rights on the table. Close all
-- of it and allow only the columns the map displays (the policy still limits
-- rows to sold blocks).
revoke all on public.pixel_blocks from anon, authenticated;
grant select (id, region_id, region_name, x0, y0, x1, y1, status, owner_name, website_url, logo_url)
  on public.pixel_blocks to anon, authenticated;

-- 4) Marking sales (admin only) ---------------------------------------------
-- After a payment arrives, turn the buyer's reservation into a sale:
--   select public.mark_pixel_block_sold(
--     '<reservation code>', 'Firma Adı', 'https://firma.com',
--     'https://firma.com/logo.png', '<payment reference>');
-- Logo and website must be https links (or null).
create or replace function public.mark_pixel_block_sold(
  p_reservation_id uuid,
  p_owner_name text,
  p_website_url text,
  p_logo_url text,
  p_payment_reference text
) returns void
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  if p_owner_name is null or length(trim(p_owner_name)) = 0 or length(p_owner_name) > 120 then
    raise exception 'Owner name is required (max 120 characters)';
  end if;
  if p_payment_reference is null or length(trim(p_payment_reference)) = 0 or length(p_payment_reference) > 200 then
    raise exception 'Payment reference is required (max 200 characters)';
  end if;
  if p_website_url is not null and (p_website_url !~* '^https://[^[:space:]]+$' or length(p_website_url) > 500) then
    raise exception 'Website must be an https link';
  end if;
  if p_logo_url is not null and (p_logo_url !~* '^https://[^[:space:]]+$' or length(p_logo_url) > 500) then
    raise exception 'Logo must be an https link';
  end if;

  update public.pixel_blocks
  set status = 'sold',
      reserved_until = null,
      owner_name = trim(p_owner_name),
      website_url = p_website_url,
      logo_url = p_logo_url,
      payment_reference = trim(p_payment_reference)
  where id = p_reservation_id and status = 'reserved';

  if not found then
    raise exception 'Reservation not found or already sold';
  end if;
end;
$$;

-- For a payment that arrives after the reservation was removed, or a sale made
-- outside the site. Overlaps with other sales are still rejected by the trigger.
--   select public.sell_pixel_block_directly(
--     'WORLD', 'Dünya', 500, 500, 520, 510,
--     'Firma Adı', 'https://firma.com', 'https://firma.com/logo.png', '<payment reference>');
create or replace function public.sell_pixel_block_directly(
  p_region_id text, p_region_name text,
  p_x0 integer, p_y0 integer, p_x1 integer, p_y1 integer,
  p_owner_name text, p_website_url text, p_logo_url text, p_payment_reference text
) returns uuid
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
  if p_owner_name is null or length(trim(p_owner_name)) = 0 or length(p_owner_name) > 120 then
    raise exception 'Owner name is required (max 120 characters)';
  end if;
  if p_payment_reference is null or length(trim(p_payment_reference)) = 0 or length(p_payment_reference) > 200 then
    raise exception 'Payment reference is required (max 200 characters)';
  end if;
  if p_website_url is not null and (p_website_url !~* '^https://[^[:space:]]+$' or length(p_website_url) > 500) then
    raise exception 'Website must be an https link';
  end if;
  if p_logo_url is not null and (p_logo_url !~* '^https://[^[:space:]]+$' or length(p_logo_url) > 500) then
    raise exception 'Logo must be an https link';
  end if;

  new_id := gen_random_uuid();
  insert into public.pixel_blocks(
    id, region_id, region_name, x0, y0, x1, y1, status,
    owner_name, website_url, logo_url, payment_reference
  ) values (
    new_id, p_region_id, p_region_name, p_x0, p_y0, p_x1, p_y1, 'sold',
    trim(p_owner_name), p_website_url, p_logo_url, trim(p_payment_reference)
  );
  return new_id;
end;
$$;

revoke all on function public.mark_pixel_block_sold(uuid, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.mark_pixel_block_sold(uuid, text, text, text, text) to service_role;

revoke all on function public.sell_pixel_block_directly(text, text, integer, integer, integer, integer, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.sell_pixel_block_directly(text, text, integer, integer, integer, integer, text, text, text, text) to service_role;
