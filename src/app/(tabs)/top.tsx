import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { TAB_BAR_SPACE } from '@/components/LiquidTabBar';
import { Skeleton } from '@/components/Meters';
import { Glows } from '@/components/Screen';
import { T } from '@/components/Text';
import { api } from '@/lib';
import { useSession } from '@/lib/session';
import type { BoardEntry } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';

/** LB-01: today’s board (fits need enough votes to rank). */
export default function Top() {
  const { t } = useTheme();
  const insets = useSafeAreaInsets();
  const { userId } = useSession();
  const [rows, setRows] = useState<BoardEntry[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => setRows(await api.leaderboard().catch(() => [])), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const podium = rows?.slice(0, 3) ?? [];
  const order = [podium[1], podium[0], podium[2]];
  const rest = rows?.slice(3) ?? [];

  return (
    <View style={{ flex: 1, backgroundColor: t.bgBase }}>
      <Glows />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 24, paddingBottom: TAB_BAR_SPACE + insets.bottom + 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={t.brandDrip} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T v="title" accessibilityRole="header">Top fits</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: t.accentGoldSoft }}>
            <Icon name="timer" size={16} active /><T v="caption" c="textGold">Resets 9 am</T>
          </View>
        </View>
        {rows === null ? (
          <View style={{ gap: 10, marginTop: 20 }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} w="100%" h={68} r={22} />)}</View>
        ) : rows.length === 0 ? (
          <View style={{ alignItems: 'center', marginTop: 60, gap: 10 }}>
            <Icon name="crown" size={56} active />
            <T v="title" center>The board is warming up</T>
            <T v="callout" c="textSecondary" center>Fits need enough votes today to rank. Vote, drop a fit, and check back.</T>
          </View>
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 20, gap: 10 }}>
              {order.map((r, i) => {
                if (!r) return <View key={i} style={{ flex: 1 }} />;
                const first = i === 1;
                return (
                  <View key={r.fitId} style={{ flex: 1, alignItems: 'center' }} accessibilityLabel={`Rank ${first ? 1 : i === 0 ? 2 : 3}, ${r.username}, ${r.pct}%`}>
                    {first ? <Icon name="crown" size={30} active /> : null}
                    <Image source={r.photoUrl} contentFit="cover" style={{ width: '100%', aspectRatio: 0.78, borderRadius: 20, borderWidth: first ? 3 : 1, borderColor: first ? t.brandTimer : t.glassStroke, marginTop: 4 }} />
                    <T v="numberM" c={first ? 'textGold' : 'textPrimary'} style={{ marginTop: 8 }}>{r.pct}%</T>
                    <T v="caption" c="textSecondary" numberOfLines={1}>@{r.username}</T>
                  </View>
                );
              })}
            </View>
            <View style={{ gap: 8, marginTop: 22 }}>
              {rest.map((r, i) => {
                const me = r.userId === userId;
                return (
                  <View key={r.fitId} style={{ minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, borderRadius: 22,
                    backgroundColor: me ? t.accentDripSoft : t.surfaceCard, borderWidth: 1, borderColor: me ? t.brandDrip : t.strokeSubtle }}>
                    <T v="numberM" c="textSecondary" style={{ width: 30 }}>{i + 4}</T>
                    <Avatar src={r.avatarUrl} size={40} name={r.username} />
                    <View style={{ flex: 1 }}>
                      <T v="bodyStrong" numberOfLines={1}>@{r.username}{me ? ' · you' : ''}</T>
                      <T v="caption" c="textSecondary">{r.votes} votes</T>
                    </View>
                    <T v="numberM" c="textAccent">{r.pct}%</T>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}
