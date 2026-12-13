-- Drip or Drop · follows, boards, activity, streak freezes, moderation, app config
-- Run after 20261213000000_init.sql (Dashboard → SQL Editor: paste and run, or `supabase db push`).
-- Same rules as the first migration: clients change data only through RLS or SECURITY DEFINER
-- functions that re-check auth.uid().

-- ───────────────────────────────── config read before sign-in ─────────────
insert into public.app_config (key, value) values
  ('min_app_version', '"1.0.0"'),     -- raise to make older builds show "Update now" (SYS-06)
  ('latest_app_version', '"1.0.0"'),
  ('store_url_ios', '""'),            -- e.g. "https://apps.apple.com/app/id1234567890" once listed
  ('store_url_android', '"https://play.google.com/store/apps/details?id=com.dripordrop.app"'),
  ('whats_new', '[]')                 -- [{"title": "...", "body": "..."}] shown on the update screen
on conflict (key) do nothing;

create or replace function public.client_config() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
    from public.app_config
   where key in ('min_app_version', 'latest_app_version', 'store_url_ios', 'store_url_android', 'whats_new', 'live_window_seconds')
$$;
grant execute on function public.client_config() to anon, authenticated;

-- ───────────────────────────────── new columns ────────────────────────────
alter table public.profiles
  add column freeze_dates date[] not null default '{}',          -- days a streak freeze covered
  add column activity_seen_at timestamptz not null default now();
-- moderation notes stay owner-only (profiles rows are readable by every signed-in user):
-- which confirmed takedown paused uploads, and why
alter table public.profiles_private
  add column restriction_reason text,
  add column restriction_fit uuid;
alter table public.fits add column removed_at timestamptz;

-- ───────────────────────────────── follows ────────────────────────────────
create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id, created_at desc);
alter table public.follows enable row level security;
create policy "own follows read" on public.follows for select to authenticated
  using (follower_id = auth.uid() or followee_id = auth.uid());
-- no insert/delete policies: following goes through set_follow(), which checks blocks

create or replace function public.set_follow(p_user uuid, p_on boolean default true) returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_on then
    if p_user = me then raise exception 'own_profile'; end if;
    if not exists (select 1 from public.profiles where id = p_user and onboarded and deletion_requested_at is null)
       or public.is_blocked_between(me, p_user) then
      raise exception 'user_not_found';
    end if;
    insert into public.follows (follower_id, followee_id) values (me, p_user) on conflict do nothing;
  else
    delete from public.follows where follower_id = me and followee_id = p_user;
  end if;
  return p_on;
end $$;

-- blocking someone ends any follow between you, both ways
create or replace function public.unfollow_on_block() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.follows
   where (follower_id = new.blocker_id and followee_id = new.blocked_id)
      or (follower_id = new.blocked_id and followee_id = new.blocker_id);
  return new;
end $$;
create trigger blocks_unfollow after insert on public.blocks
  for each row execute function public.unfollow_on_block();

-- ───────────────────────────────── helpers ────────────────────────────────
-- One streak freeze per calendar week (Mon–Sun). It covers a single missed day.
create or replace function public.freeze_ready(p_freezes date[], p_day date) returns boolean
language sql immutable as $$
  select not exists (select 1 from unnest(p_freezes) d
                      where date_trunc('week', d::timestamp) = date_trunc('week', p_day::timestamp))
$$;

-- a streak is alive if you voted today or yesterday, or missed one day a freeze can cover
create or replace function public.streak_alive(p public.profiles) returns boolean
language sql stable as $$
  select p.last_vote_date >= current_date - 1
      or (p.last_vote_date = current_date - 2 and p.streak_count > 0
          and public.freeze_ready(p.freeze_dates, current_date - 1))
$$;

-- a fit's rank among fits posted the same day (same rule as fit_result)
create or replace function public.day_rank(p_fit uuid) returns int
language sql stable security definer set search_path = public as $$
  select (count(*) + 1)::int
    from public.fits f, public.fits o
   where f.id = p_fit and o.status = 'active' and o.created_at::date = f.created_at::date and o.id <> f.id
     and (o.drip + o.drop) >= greatest(1, least(public.cfg_int('min_votes_to_rank'), f.drip + f.drop))
     and round(100.0 * o.drip / greatest(o.drip + o.drop, 1)) > round(100.0 * f.drip / greatest(f.drip + f.drop, 1))
$$;

create or replace function public.top_report_reason(p_fit uuid) returns text
language sql stable security definer set search_path = public as $$
  select reason from public.reports where fit_id = p_fit
   group by reason order by count(*) desc, max(created_at) desc limit 1
$$;

revoke execute on function public.day_rank(uuid) from public, anon, authenticated;
revoke execute on function public.top_report_reason(uuid) from public, anon, authenticated;

-- ───────────────────────────────── votes: freezes + milestones ────────────
create or replace function public.cast_vote(p_fit uuid, p_value smallint)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid(); f public.fits; pr public.profiles;
  new_streak int; streak_up boolean := false; earned boolean := false; froze boolean := false;
  milestone boolean := false; bonus int := 0; total int; agree int;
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
    streak_up := true;
    if pr.last_vote_date = current_date - 1 then
      new_streak := pr.streak_count + 1;
    elsif pr.last_vote_date = current_date - 2 and pr.streak_count > 0
          and public.freeze_ready(pr.freeze_dates, current_date - 1) then
      new_streak := pr.streak_count + 1;  -- yesterday is covered by this week's freeze
      froze := true;
    else
      new_streak := 1;
    end if;
    milestone := new_streak in (7, 30, 100, 365);
  else
    new_streak := pr.streak_count;
  end if;
  if (pr.votes_given + 1) % public.cfg_int('votes_per_credit') = 0
     and pr.credits < public.cfg_int('max_credits') then
    earned := true; bonus := 1;
  end if;
  if milestone then bonus := bonus + 1; end if;  -- a streak milestone also gives a free upload

  update public.profiles
     set votes_given = votes_given + 1,
         streak_count = new_streak,
         streak_best = greatest(streak_best, new_streak),
         last_vote_date = current_date,
         freeze_dates = case when froze then freeze_dates || (current_date - 1) else freeze_dates end,
         credits = case when bonus > 0 then greatest(credits, least(public.cfg_int('max_credits'), credits + bonus)) else credits end
   where id = me returning * into pr;

  select drip, drop into f.drip, f.drop from public.fits where id = p_fit;
  total := f.drip + f.drop;
  agree := round(100.0 * (case when p_value = 1 then f.drip else f.drop end) / greatest(total, 1));
  return jsonb_build_object(
    'agree_pct', agree, 'drip', f.drip, 'drop', f.drop,
    'streak', pr.streak_count, 'streak_up', streak_up, 'froze', froze, 'milestone', milestone,
    'credits', pr.credits, 'credit_earned', earned, 'votes_given', pr.votes_given
  );
end $$;

-- ───────────────────────────────── stats ──────────────────────────────────
create or replace function public.my_stats()
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid(); pr public.profiles; n int; avg_pct int; days int; best_pct int; best_rank int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform public.refresh_credits(me);
  select * into pr from public.profiles where id = me;
  select count(*), coalesce(round(avg(100.0 * drip / greatest(drip + drop, 1))), 0), count(distinct created_at::date)
    into n, avg_pct, days from public.fits where user_id = me and status = 'active';
  select max(round(100.0 * drip / greatest(drip + drop, 1)))::int into best_pct
    from public.fits where user_id = me and status = 'active' and drip + drop >= 3 and live_until <= now();
  select min(public.day_rank(id)) into best_rank
    from public.fits where user_id = me and status = 'active' and live_until <= now()
     and drip + drop >= public.cfg_int('min_votes_to_rank');
  return jsonb_build_object('fits', n, 'avg_pct', avg_pct, 'votes_given', pr.votes_given,
    'streak', case when public.streak_alive(pr) then pr.streak_count else 0 end,
    'streak_best', pr.streak_best, 'voted_today', pr.last_vote_date = current_date,
    'freeze_ready', public.freeze_ready(pr.freeze_dates, current_date),
    'credits', pr.credits,
    'votes_to_next_credit', public.cfg_int('votes_per_credit') - (pr.votes_given % public.cfg_int('votes_per_credit')),
    'upload_paused_until', pr.upload_paused_until,
    'best_pct', best_pct, 'best_rank', best_rank, 'days_posted', days,
    'followers', (select count(*) from public.follows w join public.profiles x on x.id = w.follower_id
                   where w.followee_id = me and x.deletion_requested_at is null),
    'following', (select count(*) from public.follows where follower_id = me));
end $$;

-- days you voted (and days a freeze covered), for the streak calendar
create or replace function public.my_active_days(p_from date, p_to date)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_to < p_from or p_to - p_from > 62 then raise exception 'bad_range'; end if;
  return jsonb_build_object(
    'active', coalesce((select jsonb_agg(d order by d) from (
        select distinct v.created_at::date d from public.votes v
         where v.voter_id = me and v.created_at::date between p_from and p_to) x), '[]'::jsonb),
    'frozen', coalesce((select jsonb_agg(d order by d) from public.profiles p, unnest(p.freeze_dates) d
                         where p.id = me and d between p_from and p_to), '[]'::jsonb));
end $$;

-- ───────────────────────────────── boards ─────────────────────────────────
-- today = every ranked fit since midnight (Fit of the Day). week = each person's best fit since Monday.
-- friends = only people you follow, plus you. Live fits stay off the board so nobody votes with the crowd.
create or replace function public.leaderboard(p_period text default 'today', p_friends boolean default false, p_limit int default 30)
returns table (fit_id uuid, user_id uuid, username citext, avatar_url text, photo_path text,
               pct int, votes int, fit_count int)
language sql stable security definer set search_path = public as $$
  with eligible as (
    select f.id, f.user_id, f.photo_path,
           round(100.0 * f.drip / greatest(f.drip + f.drop, 1))::int as p,
           (f.drip + f.drop) as v
      from public.fits f join public.profiles pr on pr.id = f.user_id
     where f.status = 'active'
       and f.created_at >= case when p_period = 'week' then date_trunc('week', now()) else date_trunc('day', now()) end
       and f.live_until <= now()
       and pr.show_score and pr.deletion_requested_at is null
       and (f.drip + f.drop) >= public.cfg_int('min_votes_to_rank')
       and not public.is_blocked_between(auth.uid(), f.user_id)
       and (not p_friends or f.user_id = auth.uid()
            or exists (select 1 from public.follows w where w.follower_id = auth.uid() and w.followee_id = f.user_id))
  ), ranked as (
    select e.*, count(*) over (partition by e.user_id) as n,
           row_number() over (partition by e.user_id order by e.p desc, e.v desc) as rn
      from eligible e
  )
  select r.id, r.user_id, pr.username, pr.avatar_url, r.photo_path, r.p, r.v, r.n::int
    from ranked r join public.profiles pr on pr.id = r.user_id
   where p_period <> 'week' or r.rn = 1
   order by r.p desc, r.v desc
   limit greatest(1, least(p_limit, 100))
$$;

-- ───────────────────────────────── public profile ─────────────────────────
create or replace function public.profile_view(p_username text)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.profiles; n int; avg_pct int; wk int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into p from public.profiles
   where username = p_username::citext and onboarded and deletion_requested_at is null;
  if not found or public.is_blocked_between(me, p.id) then raise exception 'user_not_found'; end if;
  select count(*), round(avg(100.0 * drip / greatest(drip + drop, 1)) filter (where drip + drop > 0))
    into n, avg_pct
    from public.fits where user_id = p.id and status = 'active' and live_until <= now();
  select r.rk into wk from (
    select b.user_id as uid, row_number() over (order by b.pct desc, b.votes desc) as rk
      from public.leaderboard('week', false, 100) b) r
   where r.uid = p.id;
  return jsonb_build_object(
    'id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar_url', p.avatar_url,
    'vibes', to_jsonb(p.vibes), 'city', p.city,
    'streak', case when public.streak_alive(p) then p.streak_count else 0 end,
    'fits', n,
    'avg_pct', case when p.show_score then avg_pct end,
    'week_rank', case when p.show_score then wk end,
    'followers', (select count(*) from public.follows w join public.profiles x on x.id = w.follower_id
                   where w.followee_id = p.id and x.deletion_requested_at is null),
    'following', (select count(*) from public.follows where follower_id = p.id),
    'is_me', p.id = me,
    'is_following', exists (select 1 from public.follows where follower_id = me and followee_id = p.id),
    'follows_you', exists (select 1 from public.follows where follower_id = p.id and followee_id = me),
    -- people you follow who follow them
    'mutuals', coalesce((select jsonb_agg(jsonb_build_object('username', m.username, 'avatar_url', m.avatar_url)) from (
        select x.username, x.avatar_url
          from public.follows a
          join public.follows b on b.follower_id = a.followee_id and b.followee_id = p.id
          join public.profiles x on x.id = a.followee_id and x.deletion_requested_at is null
         where a.follower_id = me and a.followee_id <> p.id
         order by b.created_at desc limit 2) m), '[]'::jsonb),
    -- best closed fits; % only if they show their score
    'best', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'photo_path', b.photo_path, 'caption', b.caption,
                       'votes', b.votes, 'pct', case when p.show_score then b.pct end) order by b.ord) from (
        select f.id, f.photo_path, f.caption, (f.drip + f.drop) as votes,
               round(100.0 * f.drip / greatest(f.drip + f.drop, 1))::int as pct,
               row_number() over (order by
                 case when p.show_score then round(100.0 * f.drip / greatest(f.drip + f.drop, 1)) end desc nulls last,
                 f.created_at desc) as ord
          from public.fits f
         where f.user_id = p.id and f.status = 'active' and f.live_until <= now()
         order by ord limit 12) b), '[]'::jsonb));
end $$;

-- ───────────────────────────────── activity ───────────────────────────────
create or replace function public.my_activity(p_limit int default 40)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); seen timestamptz; items jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select activity_seen_at into seen from public.profiles where id = me;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.happened_at desc), '[]'::jsonb) into items from (
    (select 'result'::text as kind, f.live_until as happened_at, f.id as fit_id, f.photo_path, f.caption,
            round(100.0 * f.drip / greatest(f.drip + f.drop, 1))::int as pct, (f.drip + f.drop) as votes,
            null::uuid as actor_id, null::citext as actor_username, null::text as actor_avatar, null::boolean as i_follow
       from public.fits f
      where f.user_id = me and f.status = 'active' and f.live_until <= now() and f.live_until > now() - interval '30 days')
    union all
    (select 'removed', f.removed_at, f.id, f.photo_path, f.caption, null, null, null, null, null, null
       from public.fits f
      where f.user_id = me and f.status = 'removed' and f.removed_at > now() - interval '30 days')
    union all
    (select 'follow', w.created_at, null, null, null, null, null, x.id, x.username, x.avatar_url,
            exists (select 1 from public.follows b where b.follower_id = me and b.followee_id = x.id)
       from public.follows w join public.profiles x on x.id = w.follower_id and x.deletion_requested_at is null
      where w.followee_id = me and w.created_at > now() - interval '30 days')
    order by happened_at desc
    limit greatest(1, least(p_limit, 100))
  ) x;
  return jsonb_build_object('seen_at', seen, 'items', items);
end $$;

create or replace function public.mark_activity_seen() returns void
language sql security definer set search_path = public as $$
  update public.profiles set activity_seen_at = now() where id = auth.uid()
$$;

-- ───────────────────────────────── moderation ─────────────────────────────
-- Auto-hide (3 reports) now also stamps removed_at and gives the upload credit back, once.
create or replace function public.auto_hide_reported() returns trigger
language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  if (select count(*) from public.reports where fit_id = new.fit_id and status = 'open')
       >= public.cfg_int('reports_to_hide') then
    update public.fits set status = 'removed', removed_at = now()
     where id = new.fit_id and status = 'active'
    returning user_id into owner;
    if owner is not null then
      update public.profiles set credits = greatest(credits, least(public.cfg_int('max_credits'), credits + 1)) where id = owner;
    end if;
  end if;
  return new;
end $$;

-- For moderators only (SQL editor / service role):
--   select public.moderate_fit('<fit id>', 'remove');            -- confirm: keep it down, pause uploads 48 h
--   select public.moderate_fit('<fit id>', 'remove', 'minor');   -- …with an explicit reason
--   select public.moderate_fit('<fit id>', 'restore');           -- it was fine: put it back. If this fit is
--                                                                -- what paused uploads, the pause lifts and an
--                                                                -- open appeal is marked overturned.
--   select public.moderate_fit('<fit id>', 'uphold');            -- appeal rejected: keep it down, close the appeal
create or replace function public.moderate_fit(p_fit uuid, p_action text, p_reason text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare f public.fits; pausing uuid;
begin
  select * into f from public.fits where id = p_fit for update;
  if not found then raise exception 'fit_not_found'; end if;
  select restriction_fit into pausing from public.profiles_private where id = f.user_id;
  if p_action = 'remove' then
    if f.status = 'active' then
      update public.fits set status = 'removed', removed_at = now() where id = p_fit;
      update public.profiles set credits = greatest(credits, least(public.cfg_int('max_credits'), credits + 1)) where id = f.user_id;
    end if;
    update public.reports set status = 'actioned' where fit_id = p_fit and status = 'open';
    update public.profiles
       set upload_paused_until = now() + make_interval(hours => public.cfg_int('restriction_hours'))
     where id = f.user_id;
    update public.profiles_private
       set restriction_reason = coalesce(p_reason, public.top_report_reason(p_fit), 'other'), restriction_fit = p_fit
     where id = f.user_id;
  elsif p_action = 'restore' then
    update public.fits set status = 'active', removed_at = null where id = p_fit and status = 'removed';
    update public.reports set status = 'dismissed' where fit_id = p_fit and status = 'open';
    if pausing = p_fit then
      update public.profiles set upload_paused_until = null where id = f.user_id;
      update public.profiles_private set restriction_reason = null, restriction_fit = null where id = f.user_id;
      update public.appeals set status = 'overturned' where user_id = f.user_id and status = 'open';
    end if;
  elsif p_action = 'uphold' then
    update public.appeals set status = 'upheld' where user_id = f.user_id and status = 'open';
  else
    raise exception 'bad_action';
  end if;
end $$;
revoke execute on function public.moderate_fit(uuid, text, text) from public, anon, authenticated;

-- why one of my fits came down (RES-05): the moderator's reason for the takedown that paused uploads,
-- otherwise the most common report reason
create or replace function public.removed_fit(p_fit uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', f.id, 'photo_path', f.photo_path, 'removed_at', f.removed_at,
                            'reason', coalesce(case when pp.restriction_fit = f.id then pp.restriction_reason end,
                                               public.top_report_reason(f.id)))
    from public.fits f
    left join public.profiles_private pp on pp.id = f.user_id
   where f.id = p_fit and f.user_id = auth.uid() and f.status = 'removed'
$$;

-- ───────────────────────────────── restrictions & appeals ─────────────────
create table public.appeals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  fit_id uuid references public.fits (id) on delete set null,
  message text check (char_length(message) <= 500),
  status text not null default 'open' check (status in ('open', 'upheld', 'overturned')),
  created_at timestamptz not null default now()
);
create unique index appeals_one_open on public.appeals (user_id) where status = 'open';
alter table public.appeals enable row level security;
create policy "own appeals read" on public.appeals for select to authenticated using (user_id = auth.uid());

-- SYS-05: why uploads are paused and until when (null when they aren't)
create or replace function public.my_restriction() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare pr public.profiles; f public.fits; why text; pausing uuid;
begin
  select * into pr from public.profiles where id = auth.uid();
  if pr.id is null or pr.upload_paused_until is null or pr.upload_paused_until <= now() then return null; end if;
  select restriction_reason, restriction_fit into why, pausing from public.profiles_private where id = pr.id;
  -- the takedown that caused the pause; older data without one falls back to the latest removed fit
  select * into f from public.fits
   where user_id = pr.id and (id = pausing or (pausing is null and status = 'removed'))
   order by removed_at desc nulls last limit 1;
  return jsonb_build_object(
    'until', pr.upload_paused_until,
    'reason', coalesce(why, public.top_report_reason(f.id)),
    'fit_id', f.id, 'photo_path', f.photo_path,
    'appealed', exists (select 1 from public.appeals a where a.user_id = pr.id and a.status = 'open'));
end $$;

create or replace function public.appeal_restriction(p_message text default null) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); pr public.profiles; fid uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into pr from public.profiles where id = me;
  if pr.upload_paused_until is null or pr.upload_paused_until <= now() then raise exception 'not_restricted'; end if;
  select restriction_fit into fid from public.profiles_private where id = me;
  if fid is null then
    select id into fid from public.fits where user_id = me and status = 'removed' order by removed_at desc nulls last limit 1;
  end if;
  insert into public.appeals (user_id, fit_id, message) values (me, fid, nullif(trim(p_message), ''));
exception when unique_violation then
  raise exception 'already_appealed';
end $$;
