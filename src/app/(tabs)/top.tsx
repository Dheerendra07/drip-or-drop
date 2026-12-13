import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Chip, Segmented } from '@/components/Controls';
import { Icon } from '@/components/Icon';
import { TAB_BAR_SPACE } from '@/components/LiquidTabBar';
import { Skeleton } from '@/components/Meters';
import { Pressy } from '@/components/Pressy';
import { Glows } from '@/components/Screen';
import { T } from '@/components/Text';
import { api } from '@/lib';
import { useSession } from '@/lib/session';
import type { BoardEntry, BoardPeriod } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';

const PERIODS = [{ key: 'today', label: 'Today' }, { key: 'week', label: 'This week' }] as const;

/** LB-01 today’s board, LB-02 this week and friends. Fits need enough votes to rank. */
export default function Top() {
  const { t } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { userId } = useSession();
  const [period, setPeriod] = useState<BoardPeriod>('today');
  const [friends, setFriends] = useState(false);
  const [rows, setRows] = useState<BoardEntry[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => setRows(await api.leaderboard(period, friends).catch(() => [])), [period, friends]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  // show skeletons while a different board loads, instead of the old rows
  const choosePeriod = (p: BoardPeriod) => { if (p !== period) { setRows(null); setPeriod(p); } };
  const chooseFriends = (f: boolean) => { if (f !== friends) { setRows(null); setFriends(f); } };

  const open = (r: BoardEntry) => (r.userId === userId ? router.push('/(tabs)/you') : router.push({ pathname: '/u/[username]', params: { username: r.username } }));
  const week = period === 'week';
  const podium = !friends && rows ? rows.slice(0, 3) : [];
  const order = [podium[1], podium[0], podium[2]];
  const list = (friends ? rows : rows?.slice(3)) ?? [];
  const firstListRank = friends ? 1 : 4;
  const myIndex = rows?.findIndex((r) => r.userId === userId) ?? -1;
  const onlyMe = friends && rows !== null && rows.every((r) => r.userId === userId);

  const sub = (r: BoardEntry) => (week ? `${r.fitCount} ${r.fitCount === 1 ? 'fit' : 'fits'} · ${r.votes} votes` : `${r.votes} votes`);

  return (
    <View style={{ flex: 1, backgroundColor: t.bgBase }}>
      <Glows />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 24, paddingBottom: TAB_BAR_SPACE + insets.bottom + 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={t.brandDrip} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T v="title" accessibilityRole="header">Top fits</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: t.accentGoldSoft }}>
            <Icon name="timer" size={16} active /><T v="caption" c="textGold">{week ? 'Resets Monday' : 'Resets 9 am'}</T>
          </View>
        </View>

        <View style={{ marginTop: 10 }}>
          <Segmented options={PERIODS} value={period} onChange={choosePeriod} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <Chip label="Everyone" selected={!friends} onPress={() => chooseFriends(false)} />
          <Chip label="Friends" icon="friends" selected={friends} onPress={() => chooseFriends(true)} />
        </View>

        {friends && rows && myIndex >= 0 && !onlyMe ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 16, padding: 16, borderRadius: 24, backgroundColor: t.accentDripSoft, borderWidth: 1.5, borderColor: t.brandDrip }}
            accessibilityLiveRegion="polite">
            <Icon name="streak" size={30} active />
            <View style={{ flex: 1 }}>
              <T v="bodyStrong">You’re #{myIndex + 1} among friends</T>
              <T v="caption" c="textSecondary">
                {myIndex === 0 ? 'Nobody you follow is ahead of you' : `${Math.max(1, rows[myIndex - 1].pct - rows[myIndex].pct)} points behind @${rows[myIndex - 1].username}`}
              </T>
            </View>
          </View>
        ) : null}

        {rows === null ? (
          <View style={{ gap: 10, marginTop: 20 }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} w="100%" h={68} r={22} />)}</View>
        ) : onlyMe || rows.length === 0 ? (
          friends ? (
            <View style={{ alignItems: 'center', marginTop: 48, gap: 10 }}>
              <Icon name="friends" size={56} active />
              <T v="title" center>{rows.length ? 'Just you so far' : 'No friends on the board yet'}</T>
              <T v="callout" c="textSecondary" center>Follow people from their profile, or invite friends to rate your fits.</T>
              <Button label="Invite friends" icon="share" size="m" style={{ alignSelf: 'stretch', marginTop: 8 }} onPress={() => router.push('/settings/invite')} />
            </View>
          ) : (
            <View style={{ alignItems: 'center', marginTop: 60, gap: 10 }}>
              <Icon name="crown" size={56} active />
              <T v="title" center>The board is warming up</T>
              <T v="callout" c="textSecondary" center>Fits need enough votes {week ? 'this week' : 'today'} to rank. Vote, drop a fit, and check back.</T>
            </View>
          )
        ) : (
          <>
            {podium.length ? (
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 20, gap: 10 }}>
                {order.map((r, i) => {
                  if (!r) return <View key={i} style={{ flex: 1 }} />;
                  const first = i === 1;
                  return (
                    <Pressy key={r.fitId} scaleTo={0.97} onPress={() => open(r)} style={{ flex: 1, alignItems: 'center' }}
                      accessibilityLabel={`Rank ${first ? 1 : i === 0 ? 2 : 3}, ${r.username}, ${r.pct}%`}>
                      {first ? <Icon name="crown" size={30} active /> : null}
                      <Image source={r.photoUrl} contentFit="cover" style={{ width: '100%', aspectRatio: 0.78, borderRadius: 20, borderWidth: first ? 3 : 1, borderColor: first ? t.brandTimer : t.glassStroke, marginTop: 4 }} />
                      <T v="numberM" c={first ? 'textGold' : 'textPrimary'} style={{ marginTop: 8 }}>{r.pct}%</T>
                      <T v="caption" c="textSecondary" numberOfLines={1}>@{r.username}</T>
                    </Pressy>
                  );
                })}
              </View>
            ) : null}
            <View style={{ gap: 8, marginTop: podium.length ? 22 : 16 }}>
              {list.map((r, i) => {
                const me = r.userId === userId;
                return (
                  <Pressy key={r.fitId} scaleTo={0.98} onPress={() => open(r)} accessibilityLabel={`Rank ${i + firstListRank}, ${r.username}${me ? ', you' : ''}, ${r.pct}%`}
                    style={{ minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, borderRadius: 22,
                      backgroundColor: me ? t.accentDripSoft : t.surfaceCard, borderWidth: 1, borderColor: me ? t.brandDrip : t.strokeSubtle }}>
                    <T v="numberM" c="textSecondary" style={{ width: 30 }}>{i + firstListRank}</T>
                    <Avatar src={r.avatarUrl} size={40} name={r.username} />
                    <View style={{ flex: 1 }}>
                      <T v="bodyStrong" numberOfLines={1}>@{r.username}{me ? ' · you' : ''}</T>
                      <T v="caption" c="textSecondary">{sub(r)}</T>
                    </View>
                    <T v="numberM" c="textAccent">{r.pct}%</T>
                  </Pressy>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}
