-- Security advisor follow-ups.

-- Trigger-only function: nobody should call it over the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Visibility helper used by RLS policies. Running it as the caller means the
-- recipes table's own RLS decides visibility, with no definer privileges needed.
create or replace function public.can_see_recipe(p_recipe uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (select 1 from public.recipes r where r.id = p_recipe);
$$;

-- Pin search_path on functions from the original schema.
alter function public.set_updated_at() set search_path = '';
alter function public.search_recipes(text, uuid) set search_path = '';

-- guest_extraction_status stays SECURITY DEFINER and callable by anon on
-- purpose: it is the API server's only door into private.guest_usage and it
-- refuses every call that doesn't carry the server secret.
