import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { Button, IconButton } from '@/components/Button';
import { Icon, type AnyIcon } from '@/components/Icon';
import { Skeleton } from '@/components/Meters';
import { Pressy } from '@/components/Pressy';
import { Glows } from '@/components/Screen';
import { T } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { api } from '@/lib';
import { ago as agoFrom, startOfDay } from '@/lib/time';
import { errorCopy, type ActivityItem, type Stats } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';

type Row = ActivityItem | { kind: 'streak_risk'; at: number; streak: number };

function Tile({ icon, tint }: { icon: AnyIcon; tint: string }) {
  return (
    <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={24} active />
    </View>
  );
}

/** ACT-01: results, take-downs, new followers and a streak nudge, newest first. */
export default function ActivityScreen() {
  const { t } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [seenAt, setSeenAt] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      const [a, s] = await Promise.all([api.activity(), api.stats().catch((): Stats | null => null)]);
      const at = Date.now();
      const extra: Row[] = s && s.streak > 0 && !s.votedToday ? [{ kind: 'streak_risk', at, streak: s.streak }] : [];
      setNow(at);
      setRows([...extra, ...a.items]);
      setSeenAt(a.seenAt);
      setFailed(false);
      api.markActivitySeen().catch(() => {});
    } catch { setFailed(true); setRows((r) => r ?? []); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function followBack(item: Extract<Row, { kind: 'follow' }>) {
    setRows((r) => r?.map((x) => (x === item ? { ...item, iFollow: true } : x)) ?? r);
    try { await api.setFollow(item.userId, true); }
    catch (e) {
      setRows((r) => r?.map((x) => (x.kind === 'follow' && x.userId === item.userId ? { ...x, iFollow: false } : x)) ?? r);
      toast({ text: errorCopy(e), tone: 'error' });
    }
  }

  const today = startOfDay(now);
  const ago = (at: number) => agoFrom(at, now);
  const sections: [string, Row[]][] = rows ? [['Today', rows.filter((r) => r.at >= today)], ['Earlier', rows.filter((r) => r.at < today)]] : [];

  function render(r: Row, i: number) {
    const unread = r.kind !== 'streak_risk' && r.at > seenAt;
    const card = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, padding: 12, borderRadius: 22,
      backgroundColor: unread ? t.accentDripSoft : t.surfaceCard, borderWidth: 1, borderColor: unread ? 'rgba(255,94,94,0.35)' : t.strokeSubtle };
    switch (r.kind) {
      case 'result':
        return (
          <Pressy key={`r${r.fitId}`} scaleTo={0.98} style={card} onPress={() => router.push({ pathname: '/fit/[id]', params: { id: r.fitId } })}
            accessibilityLabel={`Your fit hit ${r.pct}% Drip, ${r.caption ?? ''}, ${ago(r.at)}`}>
            <Tile icon="heat" tint={t.accentDripSoft} />
            <View style={{ flex: 1 }}>
              <T v="bodyStrong">Your fit hit {r.pct}% Drip{r.pct >= 80 ? ' 🔥' : ''}</T>
              <T v="caption" c="textSecondary" numberOfLines={1}>{[r.caption, `${r.votes} votes`, ago(r.at)].filter(Boolean).join(' · ')}</T>
            </View>
            <Image source={r.photoUrl} contentFit="cover" contentPosition="top" style={{ width: 40, height: 48, borderRadius: 10 }} />
          </Pressy>
        );
      case 'removed':
        return (
          <Pressy key={`x${r.fitId}`} scaleTo={0.98} style={card} onPress={() => router.push({ pathname: '/rejected', params: { fitId: r.fitId } })}
            accessibilityLabel={`We took down a fit, ${ago(r.at)}. See why`}>
            <Tile icon="lock" tint={t.accentDripSoft} />
            <View style={{ flex: 1 }}>
              <T v="bodyStrong">We took down a fit</T>
              <T v="caption" c="textSecondary" numberOfLines={1}>Your upload was refunded · {ago(r.at)}</T>
            </View>
            <Icon name="chevron" size={20} color={t.iconSubtle} />
          </Pressy>
        );
      case 'follow':
        return (
          <View key={`f${r.userId}${i}`} style={card}>
            <Pressy onPress={() => router.push({ pathname: '/u/[username]', params: { username: r.username } })} accessibilityLabel={`Open @${r.username}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
              <Avatar src={r.avatarUrl} size={44} name={r.username} />
              <View style={{ flex: 1 }}>
                <T v="bodyStrong" numberOfLines={2}>@{r.username} followed you</T>
                <T v="caption" c="textSecondary">{ago(r.at)}</T>
              </View>
            </Pressy>
            {r.iFollow ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10 }}><Icon name="check" size={16} color={t.textSecondary} /><T v="caption" c="textSecondary">Following</T></View>
            ) : <Button label="Follow back" size="m" onPress={() => followBack(r)} />}
          </View>
        );
      case 'streak_risk':
        return (
          <Pressy key="risk" scaleTo={0.98} style={[card, { backgroundColor: t.accentGoldSoft, borderColor: 'rgba(255,184,0,0.35)' }]} onPress={() => router.navigate('/(tabs)')}
            accessibilityLabel={`Streak at risk. Vote once today to keep your ${r.streak}-day streak`}>
            <Tile icon="streak" tint="rgba(255,184,0,0.2)" />
            <View style={{ flex: 1 }}>
              <T v="bodyStrong">Streak at risk 🔥</T>
              <T v="caption" c="textSecondary">Vote once today to keep your {r.streak}-day streak</T>
            </View>
          </Pressy>
        );
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bgBase, paddingTop: insets.top }}>
      <Glows />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 56, paddingVertical: 6 }}>
        <IconButton icon="back" label="Back" onPress={() => router.back()} />
        <T v="title" accessibilityRole="header">Activity</T>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={t.brandDrip} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        {rows === null ? (
          <View style={{ gap: 8, marginTop: 8 }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} w="100%" h={68} r={22} />)}</View>
        ) : rows.length === 0 ? (
          <View style={{ alignItems: 'center', marginTop: 80, gap: 10, paddingHorizontal: 16 }}>
            <Icon name="bell" size={56} active />
            <T v="title" center>{failed ? 'Couldn’t load activity' : 'All quiet for now'}</T>
            <T v="callout" c="textSecondary" center>{failed ? 'Pull down to try again.' : 'Results, new followers and streak nudges show up here.'}</T>
          </View>
        ) : sections.map(([label, items]) => items.length ? (
          <View key={label} style={{ gap: 8, marginTop: 10 }}>
            <T v="micro" c="textSecondary" style={{ marginLeft: 4 }}>{label.toUpperCase()}</T>
            {items.map(render)}
          </View>
        ) : null)}
      </ScrollView>
    </View>
  );
}
