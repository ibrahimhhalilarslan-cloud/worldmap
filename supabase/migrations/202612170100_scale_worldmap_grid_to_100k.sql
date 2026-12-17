ALTER TABLE public.pixel_blocks DROP CONSTRAINT IF EXISTS pixel_blocks_valid_bounds;
ALTER TABLE public.pixel_blocks DROP CONSTRAINT IF EXISTS pixel_blocks_max_area;

-- Preserve existing geographic footprints when moving from 1,000 to 100,000 grid units.
UPDATE public.pixel_blocks
SET x0=x0*100, y0=y0*100, x1=x1*100, y1=y1*100;

ALTER TABLE public.pixel_blocks
  ADD CONSTRAINT pixel_blocks_valid_bounds
  CHECK (x0 >= 0 AND y0 >= 0 AND x1 <= 100000 AND y1 <= 100000 AND x1 > x0 AND y1 > y0),
  ADD CONSTRAINT pixel_blocks_max_area
  CHECK (((x1-x0)*(y1-y0)) <= 100000000);

CREATE OR REPLACE FUNCTION public.reserve_pixel_block(
  p_region_id text, p_region_name text,
  p_x0 integer, p_y0 integer, p_x1 integer, p_y1 integer
) RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE new_id uuid;
BEGIN
  IF p_region_id IS NULL OR length(trim(p_region_id))=0 OR length(p_region_id)>200
     OR p_region_name IS NULL OR length(trim(p_region_name))=0 OR length(p_region_name)>200 THEN
    RAISE EXCEPTION 'Region information is required';
  END IF;
  IF p_x0<0 OR p_y0<0 OR p_x1>100000 OR p_y1>100000 OR p_x1<=p_x0 OR p_y1<=p_y0 THEN
    RAISE EXCEPTION 'Invalid pixel rectangle';
  END IF;
  IF (p_x1-p_x0)*(p_y1-p_y0)>10000 THEN
    RAISE EXCEPTION 'Selection is too large';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_region_id,0));
  IF EXISTS(
    SELECT 1 FROM public.pixel_blocks b
    WHERE b.region_id=p_region_id
      AND (b.status='sold' OR (b.status='reserved' AND b.reserved_until>now()))
      AND int4range(b.x0,b.x1,'[)') && int4range(p_x0,p_x1,'[)')
      AND int4range(b.y0,b.y1,'[)') && int4range(p_y0,p_y1,'[)')
  ) THEN
    RAISE EXCEPTION 'This pixel area is no longer available';
  END IF;
  new_id:=gen_random_uuid();
  INSERT INTO public.pixel_blocks(id,region_id,region_name,x0,y0,x1,y1,status,reserved_until)
  VALUES(new_id,p_region_id,p_region_name,p_x0,p_y0,p_x1,p_y1,'reserved',now()+interval '15 minutes');
  RETURN new_id;
END;
$function$;

ALTER FUNCTION public.reserve_pixel_block(text,text,integer,integer,integer,integer)
  SET search_path TO 'pg_catalog', 'public';
REVOKE ALL ON FUNCTION public.reserve_pixel_block(text,text,integer,integer,integer,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_pixel_block(text,text,integer,integer,integer,integer) TO service_role;
