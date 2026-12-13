import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Skeleton } from '@/components/Meters';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { api } from '@/lib';
import { STREAK_MILESTONES } from '@/lib/achievements';
import { isoDay, monthGrid } from '@/lib/time';
import type { ActiveDays, Stats } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** STR-01: your streak, a month calendar of voting days, this week’s freeze and milestones. */
export default function Streak() {
  const { t } = useTheme();
  const [stats, setStats] = useState<Stats | null>(null);
  const [days, setDays] = useState<ActiveDays | null>(null);
  const now = new Date();
  const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() });

  useFocusEffect(useCallback(() => { api.stats().then(setStats).catch(() => {}); }, []));
  useEffect(() => {
    const from = isoDay(new Date(cursor.y, cursor.m, 1));
    const to = isoDay(new Date(cursor.y, cursor.m + 1, 0));
    api.activeDays(from, to).then(setDays).catch(() => setDays({ active: [], frozen: [] }));
  }, [cursor]);

  const isCurrent = cursor.y === now.getFullYear() && cursor.m === now.getMonth();
  const today = isoDay(now);
  const move = (d: number) => {
    setDays(null);
    setCursor((c) => { const n = new Date(c.y, c.m + d, 1); return { y: n.getFullYear(), m: n.getMonth() }; });
  };
  const streak = stats?.streak ?? 0;
  const big = streak >= 100 ? 52 : streak >= 10 ? 64 : 84; // "365 days" still fits a 375 pt screen

  return (
    <Screen back title="Your streak" scroll>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 }} accessible
        accessibilityLabel={stats ? `${streak}-day streak. Longest ${stats.streakBest} days` : 'Loading streak'}>
        <Icon name="streak" size={56} active />
        <T style={{ fontFamily: fonts.display, fontSize: big, lineHeight: big * 1.08, letterSpacing: -big / 28, color: t.textGold }} maxFontSizeMultiplier={1.1} numberOfLines={1}>
          {streak} {streak === 1 ? 'day' : 'days'}
        </T>
      </View>
      <T v="callout" c="textSecondary">
        {stats ? `Longest: ${stats.streakBest} ${stats.streakBest === 1 ? 'day' : 'days'}${stats.votedToday ? ' · Today’s vote is in' : streak ? ' · Vote today to keep it' : ''}` : ' '}
      </T>

      <View style={{ marginTop: 18, padding: 16, borderRadius: 26, backgroundColor: t.surfaceCard, borderWidth: 1, borderColor: t.strokeSubtle }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
          <T v="bodyStrong" style={{ flex: 1 }} accessibilityRole="header">{MONTHS[cursor.m]} {cursor.y}</T>
          <IconButton icon="back" label="Previous month" onPress={() => move(-1)} />
          {!isCurrent ? <IconButton icon="chevron" label="Next month" onPress={() => move(1)} /> : null}
        </View>
        <View style={{ flexDirection: 'row' }}>
          {DOW.map((d, i) => <T key={i} v="micro" c="textSecondary" center style={{ flex: 1 }}>{d}</T>)}
        </View>
        {days === null ? <Skeleton w="100%" h={220} r={16} /> : monthGrid(cursor.y, cursor.m).map((week, wi) => (
          <View key={wi} style={{ flexDirection: 'row', marginTop: 6 }}>
            {week.map((d, di) => {
              if (d === null) return <View key={di} style={{ flex: 1 }} />;
              const iso = isoDay(new Date(cursor.y, cursor.m, d));
              const active = days.active.includes(iso);
              const frozen = days.frozen.includes(iso);
              const isToday = iso === today;
              const future = iso > today;
              return (
                <View key={di} style={{ flex: 1, alignItems: 'center' }}
                  accessible accessibilityLabel={`${MONTHS[cursor.m]} ${d}${active ? ', voted' : frozen ? ', streak freeze used' : ''}${isToday ? ', today' : ''}`}>
                  <View style={{ width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
                    backgroundColor: active ? t.brandTimer : frozen ? t.accentDropSoft : t.surfaceTrack, opacity: future ? 0.45 : 1,
                    borderWidth: isToday ? 2 : 0, borderColor: t.brandDrip }}>
                    {frozen && !active ? <Icon name="freeze" size={18} color={t.textDrop} /> : <T v="numberS" c={active ? 'textOnGold' : 'textSecondary'}>{d}</T>}
                  </View>
                </View>
              );
            })}
          </View>
        ))}
        <View style={{ flexDirection: 'row', gap: 16, marginTop: 14 }}>
          {[[t.brandTimer, 'Voted'], [t.accentDropSoft, 'Freeze used']].map(([c, l]) => (
            <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: c }} /><T v="caption" c="textSecondary">{l}</T>
            </View>
          ))}
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14, padding: 16, borderRadius: 24, backgroundColor: t.accentDropSoft, borderWidth: 1, borderColor: t.strokeSubtle }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(56,182,232,0.22)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="freeze" size={24} color={t.textDrop} />
        </View>
        <View style={{ flex: 1 }}>
          <T v="bodyStrong">{stats?.freezeReady === false ? 'Streak freeze used this week' : '1 streak freeze ready'}</T>
          <T v="caption" c="textSecondary">
            {stats?.freezeReady === false ? 'You get a new one on Monday.' : 'Miss a day and it saves your streak automatically. Refills Monday.'}
          </T>
        </View>
      </View>

      <T v="micro" c="textSecondary" style={{ marginTop: 20, marginBottom: 8, marginLeft: 4 }}>MILESTONES</T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {STREAK_MILESTONES.map((m) => {
          const hit = (stats?.streakBest ?? 0) >= m;
          return (
            <View key={m} accessible accessibilityLabel={`${m} days${hit ? ', reached' : ''}`}
              style={{ flex: 1, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 4,
                backgroundColor: hit ? t.brandTimer : t.surfaceCard, borderWidth: 1, borderColor: hit ? t.brandTimer : t.strokeSubtle }}>
              <T v="numberS" c={hit ? 'textOnGold' : 'textSecondary'}>{m}</T>
              {hit ? <Icon name="check" size={14} color={t.textOnGold} /> : null}
            </View>
          );
        })}
      </View>
    </Screen>
  );
}
