import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { TAB_BAR_SPACE } from '@/components/LiquidTabBar';
import { Skeleton } from '@/components/Meters';
import { Pressy } from '@/components/Pressy';
import { Glows } from '@/components/Screen';
import { T } from '@/components/Text';
import { api } from '@/lib';
import { badgesFor } from '@/lib/achievements';
import { useSession } from '@/lib/session';
import type { MyFit, Stats } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';

/** PRO-01: profile header, stats, streak + uploads, fit grid. */
export default function You() {
  const { t } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { profile, refreshProfile } = useSession();
  const [stats, setStats] = useState<Stats | null>(null);
  const [fits, setFits] = useState<MyFit[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    const [s, f] = await Promise.all([api.stats().catch(() => null), api.myFits().catch(() => [])]);
    setStats(s); setFits(f);
  }, []);
  useFocusEffect(useCallback(() => { setNow(Date.now()); load(); }, [load]));

  const cell = (width - 48 - 12) / 3;
  const paused = !!stats?.uploadPausedUntil && stats.uploadPausedUntil > now;
  const badges = stats ? (() => { const b = badgesFor(stats); return { earned: b.filter((x) => x.earned).length, total: b.length }; })() : null;

  return (
    <View style={{ flex: 1, backgroundColor: t.bgBase }}>
      <Glows />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 24, paddingBottom: TAB_BAR_SPACE + insets.bottom + 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={t.brandDrip} onRefresh={async () => { setRefreshing(true); await Promise.all([load(), refreshProfile()]); setRefreshing(false); }} />}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Avatar src={profile?.avatarUrl} size={88} streak={stats?.streak || undefined} name={profile?.displayName ?? profile?.username} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <IconButton icon="share" label="Share profile" onPress={() => router.push('/settings/invite')} />
            <IconButton icon="settings" label="Settings" onPress={() => router.push('/settings')} />
          </View>
        </View>
        <T v="title" style={{ marginTop: 16 }}>{profile?.displayName ?? 'You'}</T>
        <T v="callout" c="textSecondary">@{profile?.username}{profile?.vibes?.length ? ` · ${profile.vibes.slice(0, 2).join(', ')}` : ''}</T>
        {stats ? <T v="caption" c="textSecondary" style={{ marginTop: 4 }}>{stats.followers} followers · {stats.following} following</T> : null}

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 18 }}>
          {[[stats?.fits, 'fits'], [stats ? `${stats.avgPct}%` : undefined, 'avg Drip'], [stats?.votesGiven, 'votes given']].map(([n, l]) => (
            <View key={l as string} style={{ flex: 1, paddingVertical: 14, paddingHorizontal: 12, borderRadius: 22, backgroundColor: t.surfaceCard, borderWidth: 1, borderColor: t.strokeSubtle }}>
              {n === undefined ? <Skeleton w={40} h={24} /> : <T v="numberM">{n}</T>}
              <T v="caption" c="textSecondary">{l}</T>
            </View>
          ))}
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <Pressy scaleTo={0.97} onPress={() => router.push('/streak')} accessibilityRole="button"
            accessibilityLabel={`${stats?.streak ?? 0}-day streak, best ${stats?.streakBest ?? 0}. Open your streak`}
            style={{ flex: 1, padding: 14, borderRadius: 22, backgroundColor: t.accentGoldSoft, gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="streak" size={22} active /><T v="numberM" c="textGold">{stats?.streak ?? 0}</T></View>
            <T v="caption" c="textSecondary">day streak · best {stats?.streakBest ?? 0}</T>
          </Pressy>
          {paused ? (
            <Pressy scaleTo={0.97} onPress={() => router.push('/restricted')} accessibilityRole="button" accessibilityLabel="Uploads paused. See why"
              style={{ flex: 1, padding: 14, borderRadius: 22, backgroundColor: t.accentDripSoft, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="lock" size={22} active /><T v="bodyStrong" c="textAccent">Paused</T></View>
              <T v="caption" c="textSecondary">uploads · tap to see why</T>
            </Pressy>
          ) : (
            <View style={{ flex: 1, padding: 14, borderRadius: 22, backgroundColor: t.accentDripSoft, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="boost" size={22} active /><T v="numberM" c="textAccent">{stats?.credits ?? 0}</T></View>
              <T v="caption" c="textSecondary">uploads · +1 in {stats?.votesToNextCredit ?? 10} {stats?.votesToNextCredit === 1 ? 'vote' : 'votes'}</T>
            </View>
          )}
        </View>

        <Pressy scaleTo={0.98} onPress={() => router.push('/achievements')} accessibilityRole="button"
          accessibilityLabel={badges ? `Badges, ${badges.earned} of ${badges.total} unlocked` : 'Badges'}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8, padding: 14, borderRadius: 22, backgroundColor: t.surfaceCard, borderWidth: 1, borderColor: t.strokeSubtle }}>
          <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: t.accentGoldSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="crown" size={22} active /></View>
          <View style={{ flex: 1 }}>
            <T v="bodyStrong">Badges</T>
            <T v="caption" c="textSecondary">{badges ? `${badges.earned} of ${badges.total} unlocked` : ' '}</T>
          </View>
          <Icon name="chevron" size={20} color={t.iconSubtle} />
        </Pressy>

        <T v="headline" style={{ marginTop: 26, marginBottom: 12 }}>My fits</T>
        {fits === null ? (
          <View style={{ flexDirection: 'row', gap: 6 }}>{[0, 1, 2].map((i) => <Skeleton key={i} w={cell} h={cell * 1.25} r={18} />)}</View>
        ) : fits.length === 0 ? (
          <View style={{ padding: 20, borderRadius: 24, backgroundColor: t.surfaceCard, borderWidth: 1, borderColor: t.strokeSubtle, alignItems: 'center', gap: 8 }}>
            <Icon name="camera" size={36} active />
            <T v="bodyStrong" center>Drop your first fit</T>
            <T v="caption" c="textSecondary" center>Get a verdict from the crowd in 30 seconds.</T>
            <Button label="Drop a fit" size="m" style={{ alignSelf: 'stretch', marginTop: 6 }} onPress={() => router.push('/create')} />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {fits.map((f) => {
              const total = f.drip + f.drop; const pct = Math.round((100 * f.drip) / Math.max(1, total));
              const removed = f.status === 'removed';
              const live = !removed && f.liveUntil > now;
              const open = () => {
                if (removed) router.push({ pathname: '/rejected', params: { fitId: f.id } });
                else if (live) router.push({ pathname: '/live/[id]', params: { id: f.id, until: String(f.liveUntil), photo: typeof f.photoUrl === 'string' ? f.photoUrl : '' } });
                else router.push({ pathname: '/fit/[id]', params: { id: f.id } });
              };
              return (
                <Pressy key={f.id} scaleTo={0.96} onPress={open}
                  accessibilityLabel={`${f.caption ?? 'Fit'}, ${removed ? 'taken down. See why' : live ? 'live now' : `${pct}% Drip`}`}>
                  <Image source={f.photoUrl} contentFit="cover" blurRadius={removed ? 16 : 0}
                    style={{ width: cell, height: cell * 1.25, borderRadius: 18, backgroundColor: t.surfaceTrack, opacity: removed ? 0.6 : 1 }} />
                  {removed ? <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}><Icon name="lock" size={26} color="#fff" /></View> : null}
                  <View style={{ position: 'absolute', left: 6, bottom: 6, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: live ? '#C41E3A' : 'rgba(36,7,15,0.7)' }}>
                    <T v="micro" style={{ color: '#fff' }}>{removed ? 'Removed' : live ? 'LIVE' : total ? `${pct}%` : 'No votes'}</T>
                  </View>
                </Pressy>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
