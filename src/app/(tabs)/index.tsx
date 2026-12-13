import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/Button';
import { Chip } from '@/components/Controls';
import { Icon } from '@/components/Icon';
import { TAB_BAR_SPACE } from '@/components/LiquidTabBar';
import { Skeleton } from '@/components/Meters';
import { Pressy } from '@/components/Pressy';
import { Glows } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { T } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { ActionsSheet } from '@/features/feed/ActionsSheet';
import { CARD_H, CARD_W, DeckCard, type CardHandle } from '@/features/feed/DeckCard';
import { CoachMarks, PRACTICE_ID, practiceFit, TutorialReward, tutorialStore, type TutorialRewardState } from '@/features/feed/Tutorial';
import { api } from '@/lib';
import { VIBES } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { ApiError, errorCopy, type FeedFit, type Vote } from '@/lib/types';
import { springs } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { orbGradient } from '@/theme/tokens';

type Status = 'loading' | 'ready' | 'empty' | 'error';

/** VOTE-01…07 + TUT-01/02: the live voting feed, with the guided first vote for new users. */
export default function Feed() {
  const { t } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { profile } = useSession();
  const params = useLocalSearchParams<{ vibe?: string }>();
  const vibe = params.vibe || null;
  const setVibe = (v: string | null) => router.setParams({ vibe: v ?? '' });
  const [cards, setCards] = useState<FeedFit[]>([]);
  const [status, setStatus] = useState<Status>('loading');
  const [now, setNow] = useState(() => Date.now());
  const [actions, setActions] = useState<FeedFit | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [streak, setStreak] = useState(profile?.streakCount ?? 0);
  const [votedToday, setVotedToday] = useState(0);
  const [tutorial, setTutorial] = useState(false);
  const [reward, setReward] = useState<TutorialRewardState>(null);
  const [unread, setUnread] = useState(false);
  const tutorialRef = useRef(false);
  const seen = useRef(new Set<string>());
  const topRef = useRef<CardHandle>(null);
  const loading = useRef(false);
  const lastTick = useRef(0);
  const topX = useSharedValue(0);
  const rise = useSharedValue(0);

  const matches = useCallback((f: FeedFit) => f.id === PRACTICE_ID || !vibe || [f.occasion, ...f.tags].some((x) => x?.toLowerCase() === vibe.toLowerCase()), [vibe]);

  // guided first vote: if nothing is live, a practice card, so a new user always has something to swipe
  const withPractice = useCallback((c: FeedFit[]) => (tutorialRef.current && c.length === 0 ? [practiceFit()] : c), []);
  const loadedOnce = useRef(false);
  useEffect(() => {
    tutorialStore.isPending().then((p) => {
      tutorialRef.current = p;
      setTutorial(p);
      // before the first load finishes we can't know the feed is empty; load() adds the card itself then
      if (p && loadedOnce.current) setCards((c) => { const next = withPractice(c); if (next.length) setStatus('ready'); return next; });
    });
  }, [withPractice]);
  const finishTutorial = useCallback(() => { tutorialRef.current = false; setTutorial(false); tutorialStore.finish(); }, []);

  // unread dot on the bell
  useFocusEffect(useCallback(() => {
    api.activity().then((a) => setUnread(a.items.some((i) => i.at > a.seenAt))).catch(() => {});
  }, []));

  const load = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    try {
      const fresh = (await api.feed(10)).filter((f) => !seen.current.has(f.id));
      fresh.forEach((f) => seen.current.add(f.id));
      loadedOnce.current = true;
      setCards((c) => {
        const next = withPractice([...c, ...fresh]);
        setStatus(next.length ? 'ready' : 'empty');
        return next;
      });
    } catch {
      setStatus((s) => (s === 'ready' ? s : 'error'));
    } finally { loading.current = false; }
  }, [withPractice]);

  useEffect(() => { load(); }, [load]);

  // clock for timers; drop cards that expired while waiting underneath
  useEffect(() => {
    const id = setInterval(() => {
      const n = Date.now();
      setNow(n);
      setCards((c) => {
        const keep = c.filter((f, i) => i === 0 || f.liveUntil > n + 1500);
        return keep.length === c.length ? c : keep;
      });
    }, 250);
    return () => clearInterval(id);
  }, []);

  const visible = cards.filter(matches);
  const top = visible[0];

  // haptic tick each second in the last 5 seconds
  useEffect(() => {
    if (!top) return;
    const s = Math.ceil((top.liveUntil - now) / 1000);
    if (s <= 5 && s > 0 && s !== lastTick.current) { lastTick.current = s; haptic.tick(); }
  }, [now, top]);

  useEffect(() => { if (status === 'ready' && visible.length < 3) load(); }, [visible.length, status, load]);

  const remove = useCallback((f: FeedFit) => {
    topX.set(0); rise.set(0);
    setCards((c) => {
      const next = withPractice(c.filter((x) => x.id !== f.id)); // a missed practice card comes back with a fresh timer
      if (!next.length) setStatus('empty');
      return next;
    });
  }, [topX, rise, withPractice]);

  const onVote = useCallback(async (f: FeedFit, v: Vote) => {
    if (v === 1) haptic.drip(); else haptic.drop();
    if (f.id === PRACTICE_ID) { finishTutorial(); setReward({ practice: true }); return; }
    setVotedToday((n) => n + 1);
    const guided = tutorialRef.current;
    try {
      const r = await api.vote(f.id, v);
      setStreak(r.streak);
      if (guided) finishTutorial();
      if (r.milestone) { router.push({ pathname: '/milestone', params: { days: String(r.streak) } }); return; }
      if (guided) { haptic.reward(); setReward({ practice: false, streak: r.streak }); return; }
      if (r.froze) toast({ text: 'Streak freeze used · your streak is safe', icon: 'streak', tone: 'drop' });
      else if (r.creditEarned) toast({ text: '+1 upload earned for voting', icon: 'boost', tone: 'gold' });
      else if (r.streakUp) toast({ text: `Day ${r.streak} streak · keep it going`, icon: 'streak', tone: 'gold' });
      else toast({ text: `You agree with ${r.agreePct}% of voters`, icon: v === 1 ? 'drip' : 'drop', tone: v === 1 ? 'drip' : 'drop' });
    } catch (e) {
      const code = e instanceof ApiError ? e.code : '';
      toast({ text: code.includes('closed') ? 'Too late, that fit just closed' : errorCopy(e), icon: 'timer', tone: 'error' });
    }
  }, [toast, router, finishTutorial]);

  const openActions = useCallback((f: FeedFit) => { if (f.id !== PRACTICE_ID) setActions(f); }, []);

  const onMissed = useCallback(() => { haptic.drop(); }, []);

  // vote buttons lean toward the side the card is dragged
  const dripS = useSharedValue(1), dropS = useSharedValue(1);
  const dripStyle = useAnimatedStyle(() => ({ transform: [{ scale: dripS.value * (1 + 0.14 * Math.max(0, Math.min(1, topX.value / 120))) }] }));
  const dropStyle = useAnimatedStyle(() => ({ transform: [{ scale: dropS.value * (1 + 0.14 * Math.max(0, Math.min(1, -topX.value / 120))) }] }));

  const headerH = 60;
  const buttonsH = 96;
  const avail = height - insets.top - headerH - buttonsH - TAB_BAR_SPACE - Math.max(insets.bottom, 12);
  const scale = Math.min((width - 32) / CARD_W, avail / CARD_H);
  const cardH = CARD_H * scale;

  const header = (
    <View style={{ height: headerH, paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <T v="title" accessibilityRole="header">{vibe ?? 'For you'}</T>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        {streak > 0 ? (
          <Pressy onPress={() => router.push('/streak')} accessibilityLabel={`${streak}-day streak. Open your streak`} accessibilityRole="button"
            style={{ height: 36, paddingLeft: 8, paddingRight: 12, borderRadius: 999, backgroundColor: t.accentGoldSoft, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Icon name="streak" size={20} active /><T v="numberS" c="textGold">{streak}</T>
          </Pressy>
        ) : null}
        <View>
          <IconButton icon="bell" label={unread ? 'Activity, new updates' : 'Activity'} onPress={() => { setUnread(false); router.push('/activity'); }} />
          {unread ? <View pointerEvents="none" style={{ position: 'absolute', top: 8, right: 9, width: 9, height: 9, borderRadius: 5, backgroundColor: t.brandDrip, borderWidth: 1.5, borderColor: t.bgBase }} /> : null}
        </View>
        <IconButton icon="filter" label="Filter by vibe" onPress={() => setFilterOpen(true)} />
      </View>
    </View>
  );

  let body: React.ReactNode;
  if (status === 'loading') {
    body = (
      <View style={{ alignItems: 'center' }} accessibilityLabel="Finding fresh fits">
        <Skeleton w={CARD_W * scale} h={cardH} r={34} />
        <View style={{ position: 'absolute', bottom: 24, flexDirection: 'row', gap: 8, alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: t.glassFill }}>
          <T v="caption">Finding fresh fits…</T>
        </View>
      </View>
    );
  } else if (status === 'error') {
    body = (
      <View style={{ alignItems: 'center', paddingHorizontal: 32, paddingTop: 40, gap: 12 }}>
        <Image source={require('../../../assets/brand/cat-mark-256.png')} style={{ width: 110, height: 90, transform: [{ rotate: '-6deg' }] }} />
        <T v="displayL" center>Something glitched</T>
        <T v="body" c="textSecondary" center>Not your fit, it’s us. Give it another go.</T>
        <Button label="Try again" style={{ alignSelf: 'stretch', marginTop: 8 }} onPress={() => { setStatus('loading'); load(); }} />
      </View>
    );
  } else if (!visible.length) {
    body = (
      <View style={{ alignItems: 'center', paddingHorizontal: 32, paddingTop: 24, gap: 10 }}>
        <View style={{ width: 200, height: 200, borderRadius: 100, backgroundColor: t.accentDripSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Image source={require('../../../assets/brand/cat-mark-256.png')} style={{ width: 130, height: 105 }} />
          <T v="headline" c="textGold" style={{ position: 'absolute', right: 30, top: 24 }}>z z z</T>
        </View>
        <T v="displayL" center style={{ marginTop: 6 }}>{vibe ? `No ${vibe} fits live` : 'You’ve rated every fit'}</T>
        <T v="body" c="textSecondary" center>New fits drop all day. Come back soon, or drop yours and get rated.</T>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
          {[[votedToday, 'votes today'], [streak, 'day streak']].map(([n, l]) => (
            <View key={l as string} style={{ paddingVertical: 10, paddingHorizontal: 16, borderRadius: 18, backgroundColor: t.surfaceCard, borderWidth: 1, borderColor: t.strokeSubtle, alignItems: 'center' }}>
              <T v="numberM">{n}</T><T v="caption" c="textSecondary">{l}</T>
            </View>
          ))}
        </View>
        <Button label="Drop a fit" icon="camera" style={{ alignSelf: 'stretch', marginTop: 8 }} onPress={() => router.push('/create')} />
        <Button kind="ghost" label={vibe ? 'Show all fits' : 'Check again'} onPress={() => { if (vibe) setVibe(null); else { setStatus('loading'); load(); } }} />
      </View>
    );
  } else {
    body = (
      <View style={{ height: cardH }}>
        {visible.slice(0, 3).map((f, i) => (
          <DeckCard key={f.id} ref={i === 0 ? topRef : undefined} fit={f} depth={i} now={now} width={CARD_W * scale}
            topX={topX} rise={rise} onVote={onVote} onGone={remove} onMissed={onMissed} onOpenActions={openActions} />
        )).reverse()}
        {tutorial ? <CoachMarks cardW={CARD_W * scale} cardH={cardH} /> : null}
      </View>
    );
  }

  const press = (dir: Vote) => {
    const s = dir === 1 ? dripS : dropS;
    s.set(withSpring(0.84, springs.press));
    setTimeout(() => { s.set(withSpring(1, springs.press)); }, 120);
    topRef.current?.throwCard(dir);
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bgBase, paddingTop: insets.top }}>
      <Glows />
      {header}
      {body}
      {status === 'ready' && visible.length ? (
        <View style={{ height: buttonsH, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28 }}>
          <Animated.View style={dropStyle}>
            <Pressy onPress={() => press(-1)} accessibilityLabel="Drop, pass on this fit" scaleTo={0.84}
              style={{ width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: t.glassFill, borderWidth: 1, borderColor: t.glassStroke }}>
              <Icon name="drop" size={34} active />
            </Pressy>
          </Animated.View>
          <Animated.View style={dripStyle}>
            <Pressy onPress={() => press(1)} accessibilityLabel="Drip, like this fit" scaleTo={0.84}
              style={{ width: 76, height: 76, borderRadius: 38, shadowColor: '#FF5E5E', shadowOpacity: 0.6, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 10 }}>
              <LinearGradient colors={orbGradient} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={{ flex: 1, borderRadius: 38, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="drip" size={40} color="#fff" />
              </LinearGradient>
            </Pressy>
          </Animated.View>
        </View>
      ) : null}

      <ActionsSheet fit={actions} onClose={() => setActions(null)} onRemove={remove} />
      <TutorialReward reward={reward} onClose={() => setReward(null)} />
      <Sheet open={filterOpen} onClose={() => setFilterOpen(false)} title="Filter your feed">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <Chip label="Everything" selected={!vibe} onPress={() => { setVibe(null); setFilterOpen(false); }} />
          {VIBES.map((v) => <Chip key={v} label={v} selected={vibe === v} onPress={() => { setVibe(v); setFilterOpen(false); }} />)}
        </View>
      </Sheet>
    </View>
  );
}
