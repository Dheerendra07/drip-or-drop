-- Drip or Drop · initial schema
-- Run in Supabase: Dashboard → SQL Editor (paste and run), or `supabase db push`.
-- Everything a client can change goes through RLS or a SECURITY DEFINER function
-- that re-checks the caller (auth.uid()).

create extension if not exists citext;

-- ───────────────────────────────── config ─────────────────────────────────
create table public.app_config (
  key text primary key,
  value jsonb not null
);
insert into public.app_config (key, value) values
  ('live_window_seconds', '30'),     -- raise (e.g. 900) at launch while there are few voters
  ('daily_free_uploads', '1'),
  ('votes_per_credit', '10'),
  ('max_credits', '5'),
  ('min_age', '18'),
  ('min_votes_to_rank', '50'),
  ('reports_to_hide', '3'),
  ('restriction_hours', '48');

create or replace function public.cfg_int(k text) returns int
language sql stable security definer set search_path = public as $$
  select (value #>> '{}')::int from public.app_config where key = k
$$;

-- ───────────────────────────────── profiles ───────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username citext unique check (username ~ '^[a-z0-9._]{3,20}$'),
  display_name text check (char_length(display_name) <= 40),
  avatar_url text,
  vibes text[] not null default '{}',
  city text,
  streak_count int not null default 0,
  streak_best int not null default 0,
  last_vote_date date,
  votes_given int not null default 0,
  credits int not null default 1,
  credits_date date not null default current_date,
  show_score boolean not null default true,
  notify jsonb not null default '{"results":true,"friends":true,"board":true,"streak":true,"weekly":false}',
  upload_paused_until timestamptz,
  deletion_requested_at timestamptz,
  onboarded boolean not null default false,
  created_at timestamptz not null default now()
);

-- private columns live in their own table so they can never leak through profile reads
create table public.profiles_private (
  id uuid primary key references public.profiles (id) on delete cascade,
  birthdate date not null
);

-- create a profile row for every new auth user
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────────────────── fits & votes ───────────────────────────
create table public.fits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  photo_path text not null,
  caption text check (char_length(caption) <= 80),
  occasion text,
  tags text[] not null default '{}',
  audience text not null default 'everyone' check (audience in ('everyone', 'nearby')),
  status text not null default 'active' check (status in ('active', 'removed', 'deleted')),
  created_at timestamptz not null default now(),
  live_until timestamptz not null,
  drip int not null default 0,
  drop int not null default 0
);
create index fits_live_idx on public.fits (live_until) where status = 'active';
create index fits_user_idx on public.fits (user_id, created_at desc);

create table public.votes (
  fit_id uuid not null references public.fits (id) on delete cascade,
  voter_id uuid not null references public.profiles (id) on delete cascade,
  value smallint not null check (value in (1, -1)),
  created_at timestamptz not null default now(),
  primary key (fit_id, voter_id)
);
create index votes_voter_idx on public.votes (voter_id, created_at desc);

create or replace function public.bump_fit_counts() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.fits
     set drip = drip + (case when new.value = 1 then 1 else 0 end),
         drop = drop + (case when new.value = -1 then 1 else 0 end)
   where id = new.fit_id;
  return new;
end $$;
create trigger votes_count after insert on public.votes
  for each row execute function public.bump_fit_counts();

-- ───────────────────────────────── safety ─────────────────────────────────
create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  fit_id uuid not null references public.fits (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (reason in ('nudity', 'hate', 'harassment', 'spam', 'minor', 'not_me', 'other')),
  status text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (fit_id, reporter_id)
);

-- auto-hide a fit once enough different people report it; a human reviews later
create or replace function public.auto_hide_reported() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.reports where fit_id = new.fit_id and status = 'open')
       >= public.cfg_int('reports_to_hide') then
    update public.fits set status = 'removed' where id = new.fit_id;
  end if;
  return new;
end $$;
create trigger reports_auto_hide after insert on public.reports
  for each row execute function public.auto_hide_reported();

create or replace function public.is_blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks
                  where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a))
$$;

-- ───────────────────────────────── RLS ────────────────────────────────────
alter table public.app_config enable row level security;
alter table public.profiles enable row level security;
alter table public.profiles_private enable row level security;
alter table public.fits enable row level security;
alter table public.votes enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;

create policy "config readable" on public.app_config for select to authenticated using (true);

create policy "profiles readable" on public.profiles for select to authenticated
  using (deletion_requested_at is null or id = auth.uid());
-- users may edit only safe columns; counters/credits change through functions
create policy "own profile update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated;
grant update (display_name, avatar_url, vibes, city, show_score, notify) on public.profiles to authenticated;

create policy "own private row" on public.profiles_private for select to authenticated using (id = auth.uid());

-- Only the owner reads fit rows directly (keeps live counts hidden from voters so
-- nobody votes with the crowd). Everyone else goes through feed()/leaderboard_today().
create policy "own fits" on public.fits for select to authenticated using (user_id = auth.uid());

create policy "own votes" on public.votes for select to authenticated using (voter_id = auth.uid());

create policy "own blocks read" on public.blocks for select to authenticated using (blocker_id = auth.uid());
create policy "own blocks add" on public.blocks for insert to authenticated with check (blocker_id = auth.uid());
create policy "own blocks remove" on public.blocks for delete to authenticated using (blocker_id = auth.uid());

create policy "own reports read" on public.reports for select to authenticated using (reporter_id = auth.uid());
create policy "own reports add" on public.reports for insert to authenticated with check (reporter_id = auth.uid());

-- ───────────────────────────────── functions (API) ────────────────────────

-- finish onboarding: username, name, age gate, vibes
create or replace function public.complete_profile(
  p_username text, p_display_name text, p_birthdate date, p_vibes text[]
) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); r public.profiles;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_birthdate > (current_date - make_interval(years => public.cfg_int('min_age'))) then
    raise exception 'too_young' using hint = 'Drip or Drop is 18+';
  end if;
  insert into public.profiles_private (id, birthdate) values (me, p_birthdate)
    on conflict (id) do update set birthdate = excluded.birthdate;
  update public.profiles
     set username = lower(p_username), display_name = p_display_name,
         vibes = coalesce(p_vibes, '{}'), onboarded = true
   where id = me returning * into r;
  return r;
exception when unique_violation then
  raise exception 'username_taken';
end $$;

-- daily free upload: top up once per day, never above max_credits
create or replace function public.refresh_credits(p_user uuid) returns int
language plpgsql security definer set search_path = public as $$
declare c int;
begin
  update public.profiles
     set credits = least(public.cfg_int('max_credits'), credits + public.cfg_int('daily_free_uploads')),
         credits_date = current_date
   where id = p_user and credits_date < current_date;
  select credits into c from public.profiles where id = p_user;
  return c;
end $$;

-- the feed: live fits I haven't voted on, not mine, nobody blocked
create or replace function public.feed(p_limit int default 10)
returns table (
  id uuid, user_id uuid, username citext, avatar_url text, streak_count int,
  photo_path text, caption text, occasion text, tags text[],
  live_until timestamptz, voters int
)
language sql stable security definer set search_path = public as $$
  select f.id, f.user_id, p.username, p.avatar_url, p.streak_count,
         f.photo_path, f.caption, f.occasion, f.tags, f.live_until, (f.drip + f.drop) as voters
    from public.fits f
    join public.profiles p on p.id = f.user_id
   where f.status = 'active'
     and f.live_until > now()
     and f.user_id <> auth.uid()
     and p.deletion_requested_at is null
     and not exists (select 1 from public.votes v where v.fit_id = f.id and v.voter_id = auth.uid())
     and not public.is_blocked_between(auth.uid(), f.user_id)
   order by f.live_until asc
   limit greatest(1, least(p_limit, 30))
$$;

-- cast a vote; returns crowd split, streak and credit changes for the feedback toast
create or replace function public.cast_vote(p_fit uuid, p_value smallint)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid(); f public.fits; pr public.profiles;
  new_streak int; streak_up boolean := false; earned boolean := false; total int; agree int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_value not in (1, -1) then raise exception 'bad_value'; end if;
  select * into f from public.fits where id = p_fit for update;
  if not found or f.status <> 'active' then raise exception 'fit_not_found'; end if;
  if f.user_id = me then raise exception 'own_fit'; end if;
  if f.live_until <= now() then raise exception 'fit_closed'; end if;
  if public.is_blocked_between(me, f.user_id) then raise exception 'blocked'; end if;

  insert into public.votes (fit_id, voter_id, value) values (p_fit, me, p_value);

  select * into pr from public.profiles where id = me for update;
  if pr.last_vote_date is distinct from current_date then
    new_streak := case when pr.last_vote_date = current_date - 1 then pr.streak_count + 1 else 1 end;
    streak_up := true;
  else
    new_streak := pr.streak_count;
  end if;
  if (pr.votes_given + 1) % public.cfg_int('votes_per_credit') = 0
     and pr.credits < public.cfg_int('max_credits') then
    earned := true;
  end if;
  update public.profiles
     set votes_given = votes_given + 1,
         streak_count = new_streak,
         streak_best = greatest(streak_best, new_streak),
         last_vote_date = current_date,
         credits = credits + (case when earned then 1 else 0 end)
   where id = me returning * into pr;

  select drip, drop into f.drip, f.drop from public.fits where id = p_fit;
  total := f.drip + f.drop;
  agree := round(100.0 * (case when p_value = 1 then f.drip else f.drop end) / greatest(total, 1));
  return jsonb_build_object(
    'agree_pct', agree, 'drip', f.drip, 'drop', f.drop,
    'streak', pr.streak_count, 'streak_up', streak_up,
    'credits', pr.credits, 'credit_earned', earned, 'votes_given', pr.votes_given
  );
end $$;

-- go live: spend a credit, start the live window
create or replace function public.create_fit(
  p_photo_path text, p_caption text, p_occasion text, p_tags text[], p_audience text default 'everyone'
) returns public.fits
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); pr public.profiles; f public.fits;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform public.refresh_credits(me);
  select * into pr from public.profiles where id = me for update;
  if not pr.onboarded then raise exception 'not_onboarded'; end if;
  if pr.upload_paused_until is not null and pr.upload_paused_until > now() then
    raise exception 'uploads_paused' using detail = pr.upload_paused_until::text;
  end if;
  if pr.credits < 1 then raise exception 'no_credits'; end if;
  if p_photo_path is null or split_part(p_photo_path, '/', 1) <> me::text then
    raise exception 'bad_photo_path';
  end if;
  update public.profiles set credits = credits - 1 where id = me;
  insert into public.fits (user_id, photo_path, caption, occasion, tags, audience, live_until)
  values (me, p_photo_path, nullif(trim(p_caption), ''), p_occasion, coalesce(p_tags, '{}'),
          coalesce(p_audience, 'everyone'),
          now() + make_interval(secs => public.cfg_int('live_window_seconds')))
  returning * into f;
  return f;
end $$;

-- result for the uploader (live + final)
create or replace function public.fit_result(p_fit uuid)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare f public.fits; total int; pct int; rank int;
begin
  select * into f from public.fits where id = p_fit and user_id = auth.uid();
  if not found then raise exception 'fit_not_found'; end if;
  total := f.drip + f.drop;
  pct := round(100.0 * f.drip / greatest(total, 1));
  select count(*) + 1 into rank
    from public.fits o
   where o.status = 'active' and o.created_at::date = f.created_at::date and o.id <> f.id
     and (o.drip + o.drop) >= greatest(1, least(public.cfg_int('min_votes_to_rank'), total))
     and round(100.0 * o.drip / greatest(o.drip + o.drop, 1)) > pct;
  return jsonb_build_object(
    'id', f.id, 'drip', f.drip, 'drop', f.drop, 'total', total, 'pct', pct,
    'live_until', f.live_until, 'is_live', f.live_until > now(),
    'rank_today', rank, 'ranked', total >= public.cfg_int('min_votes_to_rank')
  );
end $$;

-- today's board
create or replace function public.leaderboard_today(p_limit int default 20)
returns table (fit_id uuid, user_id uuid, username citext, avatar_url text, photo_path text,
               pct int, votes int)
language sql stable security definer set search_path = public as $$
  select f.id, f.user_id, p.username, p.avatar_url, f.photo_path,
         round(100.0 * f.drip / greatest(f.drip + f.drop, 1))::int as pct,
         (f.drip + f.drop) as votes
    from public.fits f join public.profiles p on p.id = f.user_id
   where f.status = 'active' and f.created_at >= date_trunc('day', now())
     and p.show_score and p.deletion_requested_at is null
     and (f.drip + f.drop) >= public.cfg_int('min_votes_to_rank')
     and not public.is_blocked_between(auth.uid(), f.user_id)
   order by pct desc, votes desc
   limit least(p_limit, 100)
$$;

-- profile header stats
create or replace function public.my_stats()
returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); pr public.profiles; n int; avg_pct int;
begin
  perform public.refresh_credits(me);
  select * into pr from public.profiles where id = me;
  select count(*), coalesce(round(avg(100.0 * drip / greatest(drip + drop, 1))), 0)
    into n, avg_pct from public.fits where user_id = me and status = 'active';
  return jsonb_build_object('fits', n, 'avg_pct', avg_pct, 'votes_given', pr.votes_given,
    'streak', case when pr.last_vote_date >= current_date - 1 then pr.streak_count else 0 end,
    'streak_best', pr.streak_best, 'credits', pr.credits,
    'votes_to_next_credit', public.cfg_int('votes_per_credit') - (pr.votes_given % public.cfg_int('votes_per_credit')),
    'upload_paused_until', pr.upload_paused_until);
end $$;

-- report + optionally block, in one call
create or replace function public.report_fit(p_fit uuid, p_reason text, p_block boolean default false)
returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); owner uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select user_id into owner from public.fits where id = p_fit;
  if owner is null then raise exception 'fit_not_found'; end if;
  insert into public.reports (fit_id, reporter_id, reason) values (p_fit, me, p_reason)
    on conflict (fit_id, reporter_id) do nothing;
  if p_block and owner <> me then
    insert into public.blocks (blocker_id, blocked_id) values (me, owner) on conflict do nothing;
  end if;
end $$;

-- account deletion: hide immediately, purge after 30 days (see purge job below)
create or replace function public.request_account_deletion() returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set deletion_requested_at = now() where id = auth.uid();
  update public.fits set status = 'deleted' where user_id = auth.uid() and status = 'active';
end $$;

create or replace function public.cancel_account_deletion() returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set deletion_requested_at = null where id = auth.uid();
  update public.fits set status = 'active' where user_id = auth.uid() and status = 'deleted';
end $$;

-- called daily by pg_cron (enable the extension in Dashboard → Database → Extensions)
create or replace function public.purge_deleted_accounts() returns int
language plpgsql security definer set search_path = public, auth as $$
declare n int;
begin
  with gone as (
    delete from auth.users u using public.profiles p
     where p.id = u.id and p.deletion_requested_at < now() - interval '30 days'
    returning u.id)
  select count(*) into n from gone;
  return n;
end $$;
-- select cron.schedule('purge-deleted-accounts', '17 3 * * *', 'select public.purge_deleted_accounts()');

revoke execute on function public.purge_deleted_accounts() from public, anon, authenticated;
revoke execute on function public.refresh_credits(uuid) from public, anon, authenticated;

-- ───────────────────────────────── storage ────────────────────────────────
-- Public-read buckets with unguessable paths: <user_id>/<uuid>.jpg
insert into storage.buckets (id, name, public) values ('fits', 'fits', true), ('avatars', 'avatars', true)
  on conflict (id) do nothing;

create policy "upload own fit photos" on storage.objects for insert to authenticated
  with check (bucket_id in ('fits', 'avatars') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own photos" on storage.objects for delete to authenticated
  using (bucket_id in ('fits', 'avatars') and (storage.foldername(name))[1] = auth.uid()::text);

-- ───────────────────────────────── realtime ───────────────────────────────
-- the uploader watches their own fit row (drip/drop counters) during the live window
alter publication supabase_realtime add table public.fits;
