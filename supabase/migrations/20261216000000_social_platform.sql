-- ═══════════════════════════════════════════════════════════════
--  ReelRecipes — social platform migration
--  Run after supabase/schema.sql. Idempotent: safe to re-run.
--  Adds profiles, public recipes, saves, likes, comments, follows,
--  "I cooked this" posts, photo storage and a server-enforced
--  guest extraction limit.
-- ═══════════════════════════════════════════════════════════════

create extension if not exists "pgcrypto" with schema extensions;

-- ── profiles ───────────────────────────────────────────────────
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  username      text not null unique
                check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name  text check (char_length(display_name) <= 60),
  avatar_url    text,
  bio           text check (char_length(bio) <= 280),
  cooking_level text not null default 'beginner'
                check (cooking_level in ('beginner','home cook','confident')),
  created_at    timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles: readable by everyone" on public.profiles;
create policy "profiles: readable by everyone"
  on public.profiles for select using (true);

drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own"
  on public.profiles for update
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Create a profile row whenever someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base text;
  candidate text;
  n int := 0;
begin
  base := lower(regexp_replace(
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1), 'cook'),
    '[^a-zA-Z0-9_]', '', 'g'));
  if char_length(base) < 3 then base := base || 'cook'; end if;
  base := left(base, 20);
  candidate := base;
  while exists (select 1 from public.profiles where username = candidate) loop
    n := n + 1;
    candidate := left(base, 20) || n::text;
  end loop;

  insert into public.profiles (id, username, display_name, cooking_level)
  values (
    new.id,
    candidate,
    coalesce(new.raw_user_meta_data->>'display_name', candidate),
    coalesce(nullif(new.raw_user_meta_data->>'cooking_level', ''), 'beginner')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles for any users that existed before this migration.
insert into public.profiles (id, username, display_name)
select u.id,
       left(lower(regexp_replace(split_part(u.email, '@', 1), '[^a-zA-Z0-9_]', '', 'g')), 16)
         || substr(replace(u.id::text, '-', ''), 1, 4),
       split_part(u.email, '@', 1)
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

-- ── recipes: social + beginner fields ──────────────────────────
alter table public.recipes add column if not exists description    text;
alter table public.recipes add column if not exists difficulty     text;
alter table public.recipes add column if not exists image_url      text;
alter table public.recipes add column if not exists image_fallback text;
alter table public.recipes add column if not exists image_source   text;
alter table public.recipes add column if not exists image_credit   text;
alter table public.recipes add column if not exists is_public      boolean not null default false;

alter table public.recipes drop constraint if exists recipes_difficulty_check;
alter table public.recipes add constraint recipes_difficulty_check
  check (difficulty is null or difficulty in ('easy','medium','hard'));

-- Let PostgREST embed the author profile: recipes → profiles.
alter table public.recipes drop constraint if exists recipes_author_profile_fkey;
alter table public.recipes add constraint recipes_author_profile_fkey
  foreign key (user_id) references public.profiles(id) on delete cascade not valid;

drop policy if exists "recipes: select own"           on public.recipes;
drop policy if exists "recipes: select own or public" on public.recipes;
create policy "recipes: select own or public"
  on public.recipes for select
  using (is_public or (select auth.uid()) = user_id);

drop policy if exists "recipes: insert own" on public.recipes;
create policy "recipes: insert own"
  on public.recipes for insert
  with check ((select auth.uid()) = user_id);

drop policy if exists "recipes: update own" on public.recipes;
create policy "recipes: update own"
  on public.recipes for update
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "recipes: delete own" on public.recipes;
create policy "recipes: delete own"
  on public.recipes for delete
  using ((select auth.uid()) = user_id);

create index if not exists recipes_public_created_idx
  on public.recipes(created_at desc) where is_public;

-- Helper used by the child tables' policies: may the caller see this recipe?
create or replace function public.can_see_recipe(p_recipe uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.recipes r
    where r.id = p_recipe and (r.is_public or r.user_id = (select auth.uid()))
  );
$$;

-- ── saves (bookmarks, private) ─────────────────────────────────
create table if not exists public.saves (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  recipe_id  uuid not null references public.recipes(id)  on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);
alter table public.saves enable row level security;

drop policy if exists "saves: select own" on public.saves;
create policy "saves: select own" on public.saves for select
  using ((select auth.uid()) = user_id);
drop policy if exists "saves: insert own" on public.saves;
create policy "saves: insert own" on public.saves for insert
  with check ((select auth.uid()) = user_id and public.can_see_recipe(recipe_id));
drop policy if exists "saves: delete own" on public.saves;
create policy "saves: delete own" on public.saves for delete
  using ((select auth.uid()) = user_id);

create index if not exists saves_recipe_idx on public.saves(recipe_id);

-- ── likes ──────────────────────────────────────────────────────
create table if not exists public.likes (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  recipe_id  uuid not null references public.recipes(id)  on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);
alter table public.likes enable row level security;

drop policy if exists "likes: readable" on public.likes;
create policy "likes: readable" on public.likes for select
  using (public.can_see_recipe(recipe_id));
drop policy if exists "likes: insert own" on public.likes;
create policy "likes: insert own" on public.likes for insert
  with check ((select auth.uid()) = user_id and public.can_see_recipe(recipe_id));
drop policy if exists "likes: delete own" on public.likes;
create policy "likes: delete own" on public.likes for delete
  using ((select auth.uid()) = user_id);

create index if not exists likes_recipe_idx on public.likes(recipe_id);

-- ── comments ───────────────────────────────────────────────────
create table if not exists public.comments (
  id         uuid primary key default gen_random_uuid(),
  recipe_id  uuid not null references public.recipes(id)  on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  body       text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
alter table public.comments enable row level security;

drop policy if exists "comments: readable" on public.comments;
create policy "comments: readable" on public.comments for select
  using (public.can_see_recipe(recipe_id));
drop policy if exists "comments: insert own" on public.comments;
create policy "comments: insert own" on public.comments for insert
  with check ((select auth.uid()) = user_id and public.can_see_recipe(recipe_id));
drop policy if exists "comments: delete own" on public.comments;
create policy "comments: delete own" on public.comments for delete
  using ((select auth.uid()) = user_id);

create index if not exists comments_recipe_idx on public.comments(recipe_id, created_at);
create index if not exists comments_user_idx   on public.comments(user_id);

-- ── follows ────────────────────────────────────────────────────
create table if not exists public.follows (
  follower_id  uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
alter table public.follows enable row level security;

drop policy if exists "follows: readable" on public.follows;
create policy "follows: readable" on public.follows for select using (true);
drop policy if exists "follows: insert own" on public.follows;
create policy "follows: insert own" on public.follows for insert
  with check ((select auth.uid()) = follower_id);
drop policy if exists "follows: delete own" on public.follows;
create policy "follows: delete own" on public.follows for delete
  using ((select auth.uid()) = follower_id);

create index if not exists follows_following_idx on public.follows(following_id);

-- ── cooks ("I cooked this" posts) ──────────────────────────────
create table if not exists public.cooks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  recipe_id  uuid not null references public.recipes(id)  on delete cascade,
  photo_url  text not null,
  caption    text check (char_length(caption) <= 500),
  created_at timestamptz not null default now()
);
alter table public.cooks enable row level security;

drop policy if exists "cooks: readable" on public.cooks;
create policy "cooks: readable" on public.cooks for select
  using (public.can_see_recipe(recipe_id));
drop policy if exists "cooks: insert own" on public.cooks;
create policy "cooks: insert own" on public.cooks for insert
  with check ((select auth.uid()) = user_id and public.can_see_recipe(recipe_id));
drop policy if exists "cooks: delete own" on public.cooks;
create policy "cooks: delete own" on public.cooks for delete
  using ((select auth.uid()) = user_id);

create index if not exists cooks_recipe_idx  on public.cooks(recipe_id, created_at desc);
create index if not exists cooks_user_idx    on public.cooks(user_id, created_at desc);
create index if not exists cooks_created_idx on public.cooks(created_at desc);

-- ── storage: cook photos + avatars ─────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cook-photos', 'cook-photos', true, 5242880,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Files live under <user_id>/<file>; users may only write their own folder.
drop policy if exists "cook-photos: insert own folder" on storage.objects;
create policy "cook-photos: insert own folder" on storage.objects for insert
  to authenticated
  with check (bucket_id = 'cook-photos'
              and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "cook-photos: delete own folder" on storage.objects;
create policy "cook-photos: delete own folder" on storage.objects for delete
  to authenticated
  using (bucket_id = 'cook-photos'
         and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ── guest extraction limit (server-enforced) ───────────────────
-- Guests are identified by a device cookie AND a hashed IP; either one
-- reaching the limit blocks further extractions. Only the API server can
-- record usage: it must present a secret whose SHA-256 is stored below,
-- so a client calling these functions directly cannot reset or skip it.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.settings (
  key   text primary key,
  value text not null
);

create table if not exists private.guest_usage (
  id         bigint generated always as identity primary key,
  device_id  text not null,
  ip_hash    text not null,
  created_at timestamptz not null default now()
);
create index if not exists guest_usage_device_idx on private.guest_usage(device_id);
create index if not exists guest_usage_ip_idx     on private.guest_usage(ip_hash);

create or replace function public.guest_extraction_status(
  p_secret text, p_device text, p_ip text, p_record boolean default false)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  lim  int := 3;
  used int;
begin
  if not exists (
    select 1 from private.settings
    where key = 'guest_secret_sha256'
      and value = encode(extensions.digest(p_secret, 'sha256'), 'hex')
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_record then
    insert into private.guest_usage (device_id, ip_hash) values (p_device, p_ip);
  end if;

  select greatest(
           (select count(*) from private.guest_usage where device_id = p_device),
           (select count(*) from private.guest_usage where ip_hash  = p_ip)
         )::int
    into used;

  return json_build_object('limit', lim, 'used', used, 'remaining', greatest(lim - used, 0));
end;
$$;

revoke all on function public.guest_extraction_status(text, text, text, boolean) from public;
grant execute on function public.guest_extraction_status(text, text, text, boolean) to anon, authenticated;
