# Drip or Drop

Rate a fit in 30 seconds. Upload an outfit photo, the crowd swipes **Drip** (right) or **Drop** (left) for 30 seconds, and you watch the verdict heat up live.

React Native + Expo (SDK 58, Expo Router) · Supabase (Postgres, Auth, Storage, Realtime) · iOS + Android from one codebase.

Design: [Figma file](https://www.figma.com/design/G9ZzQ8152unX30Qi897biQ) · motion reference: [motion lab](https://claude.ai/artifact/G1siDLTLP2JX761VfVNppg)

---

## 1. Try it now (demo mode, 2 minutes)

The app runs without any backend. With no Supabase keys it uses an in-memory **demo mode**: any email works, any 6-digit code signs you in, and the feed and live results are simulated.

```bash
npm install
npx expo start
```

Scan the QR code with **Expo Go** (SDK 58) on your phone, or press `w` to open it in a browser. (The project includes `expo-dev-client`; if the terminal says it's in development-build mode, press `s` to switch to Expo Go.)

## 2. Connect the real backend (Supabase, free tier)

1. Create a project at [supabase.com](https://supabase.com).
2. **Database:** Dashboard → SQL Editor → paste all of `supabase/migrations/20261213000000_init.sql` → Run. This creates the tables, security rules, functions, storage buckets and realtime.
3. **Email sign-in with a 6-digit code:** Authentication → Providers → Email (on). Then Authentication → Email Templates → *Magic Link*, and put the code in the email, for example:
   `<h2>Your Drip or Drop code: {{ .Token }}</h2>`
4. **Phone (optional):** Authentication → Providers → Phone → connect an SMS provider (e.g. Twilio).
5. **Google / Apple (optional):** enable each under Authentication → Providers. Add `dripordrop://auth-callback` to Authentication → URL Configuration → Redirect URLs.
6. **Account purge job:** Database → Extensions → enable `pg_cron`, then run:
   `select cron.schedule('purge-deleted-accounts', '17 3 * * *', 'select public.purge_deleted_accounts()');`
7. Copy `.env.example` to `.env` and fill in Project Settings → API → URL and anon key:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```
8. Restart `npx expo start`. Settings → bottom no longer says "demo mode".

## 3. Build for phones and the stores

Uses EAS (Expo's build service), so you don't need Xcode or Android Studio.

```bash
npm install -g eas-cli
eas login
eas init                                        # links the project to your Expo account
eas env:create --name EXPO_PUBLIC_SUPABASE_URL --value https://xxxx.supabase.co --environment production --visibility plaintext
eas env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value eyJ... --environment production --visibility plaintext
eas build --profile development --platform ios  # dev build for your phone
eas build --profile production --platform all   # store builds
eas submit --platform ios                       # App Store (needs Apple Developer account, $99/yr)
eas submit --platform android                   # Play Store (needs Play Console account, $25 once)
```

The app icons (iOS, Android adaptive, themed monochrome) and the splash screen are already configured in `app.json`. Bundle ID / package name: `com.dripordrop.app`. Change them before your first store build if you want a different one.

## 4. Launch settings (change any time, no app update)

All in the `app_config` table (SQL Editor):

| key | default | what it does |
|---|---|---|
| `live_window_seconds` | 30 | How long a fit is live. **While you have few users, raise it** (e.g. `900` = 15 min) so every fit gets votes, then lower it as you grow. |
| `daily_free_uploads` | 1 | Free uploads per day |
| `votes_per_credit` | 10 | Votes needed to earn an extra upload |
| `max_credits` | 5 | Upload credits cap |
| `min_age` | 18 | Age gate (also checked on the server) |
| `min_votes_to_rank` | 50 | Votes a fit needs to appear on Top fits. Lower it at launch (e.g. 5). |
| `reports_to_hide` | 3 | Reports from different people that auto-hide a fit for review |

```sql
update app_config set value = '900' where key = 'live_window_seconds';
```

## 5. Moderation (until you build an admin panel)

```sql
-- open reports, newest first
select r.created_at, r.reason, f.id as fit_id, f.photo_path, p.username
from reports r join fits f on f.id = r.fit_id join profiles p on p.id = f.user_id
where r.status = 'open' order by r.created_at desc;

-- fit is fine: restore it and close its reports
update fits set status = 'active' where id = '<fit_id>';
update reports set status = 'dismissed' where fit_id = '<fit_id>';

-- fit breaks the rules: keep it hidden and pause that person's uploads for 48 h
update reports set status = 'actioned' where fit_id = '<fit_id>';
update profiles set upload_paused_until = now() + interval '48 hours' where id = (select user_id from fits where id = '<fit_id>');
```

## 6. What's in this version

- **Onboarding:** intro slides, sign-in (email code, phone code, Google, Apple), 18+ age gate checked on the server, username with live availability check, profile photo, vibe picking.
- **Voting feed:** swipe card deck with real drag physics (velocity throw, tilt, DRIP/DROP stamps, buttons that lean), 30-second edge timer with last-5-seconds haptic ticks, "Missed it", agreement toast, streak and earned-upload rewards, vibe filter, card actions (skip, hide person, report with reasons and the "report sent" timeline), loading skeleton, empty and error states.
- **Upload:** + orb morphs into the create sheet, camera or gallery with 4:5 crop, caption / occasion / vibe tags / audience, upload credits and paused-uploads state.
- **Live results:** realtime vote bubbles, spring-counted score, heat meter (Cold → Fire), timer ring, verdict with rank badge and confetti, kind copy for low scores and for quiet rounds with few voters, share.
- **Profile:** stats, streak, upload credits, fit grid with live/score badges, fit detail.
- **Top fits** (today's board with podium), **Explore** (vibes and occasions → filtered feed).
- **Settings:** account, privacy and community rules, notification preferences, appearance (Dark / Light / System), invite, help/FAQ, log out, delete account (type DELETE, 30-day grace, signing back in undoes it).
- Liquid glass tab bar: drag the lens, it stretches with speed and magnifies icons.
- Dark and light themes from the Figma tokens, with all text WCAG AA. Dynamic Type up to 130%, VoiceOver/TalkBack labels and swipe actions, offline banner.

## 7. Not built yet (next steps before a public launch)

- **Push notifications.** Preferences are saved, but sending them (Expo push + a Supabase Edge Function) isn't wired up.
- **Automatic photo moderation.** Right now it's reports plus manual review. Before opening to the public, add an image-safety check (nudity / minors) on upload.
- **Native Sign in with Apple button.** Apple login currently uses the web flow. `expo-apple-authentication` gives the native sheet Apple prefers.
- **Terms of Service and Privacy Policy pages.** The stores require them. Host them and link them from sign-in and settings.
- **Designed but not in this build:** weekly/friends boards, achievements, activity feed, other people's profiles, invite codes, streak calendar, force-update screen.

## 8. Develop

```bash
npm run typecheck   # TypeScript
npx eslint src      # lint (React Compiler rules)
npm test            # unit tests (swipe thresholds, lens physics, age gate, verdicts)
npm run db:test     # 33 backend checks: runs the real migration in an in-process Postgres
npm run export:web  # web build
```

CI (`.github/workflows/ci.yml`) runs all of these on every push.

```
src/app/          screens (Expo Router: every file is a route)
src/components/   UI kit: Button, Chip, Toggle, ListRow, Sheet, Toast, LiquidTabBar, meters…
src/features/     feed deck + card actions
src/lib/          api interface, Supabase + demo backends, session, haptics
src/theme/        tokens (from Figma), springs, icons, theme provider
supabase/         migration + tests
```
