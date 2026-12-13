import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Skeleton } from '@/components/Meters';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { api } from '@/lib';
import { badgesFor, nextBadge, type Badge } from '@/lib/achievements';
import type { Stats } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';

function Bar({ value, gold }: { value: number; gold?: boolean }) {
  const { t } = useTheme();
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: t.surfaceTrack, overflow: 'hidden' }}>
      <View style={{ width: `${Math.round(Math.min(1, value) * 100)}%`, height: '100%', borderRadius: 4, backgroundColor: gold ? t.brandTimer : t.brandDrip }} />
    </View>
  );
}

const toGo = (b: Badge) => `${b.goal - b.progress}${b.unit ? ` ${b.unit}` : ''} to go`;

function BadgeTile({ b, w }: { b: Badge; w: number }) {
  const { t } = useTheme();
  const gold = b.tone === 'gold';
  const ring = b.earned ? (gold ? t.brandTimer : t.brandDrip) : t.strokeSubtle;
  return (
    <View accessible accessibilityLabel={`${b.title}. ${b.rule}. ${b.earned ? 'Unlocked' : `Locked, ${b.progress} of ${b.goal}`}`}
      style={{ width: w, minHeight: w * 1.12, alignItems: 'center', paddingHorizontal: 4, paddingVertical: 14, borderRadius: 24, gap: 6,
        backgroundColor: b.earned ? (gold ? t.accentGoldSoft : t.accentDripSoft) : t.surfaceCard, borderWidth: 1.5, borderColor: ring }}>
      <View style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center',
        backgroundColor: b.earned ? (gold ? 'rgba(255,184,0,0.22)' : 'rgba(255,94,94,0.22)') : t.surfaceTrack }}>
        {b.earned ? <Icon name={b.icon} size={28} active /> : <Icon name="lock" size={24} color={t.iconSubtle} />}
      </View>
      <T v="callout" c={b.earned ? 'textPrimary' : 'textSecondary'} center numberOfLines={2} style={{ fontSize: 14, alignSelf: 'stretch' }}>{b.title}</T>
      <T v="micro" c="textSecondary" center numberOfLines={2}>{b.rule}</T>
    </View>
  );
}

/** ACH-01: badges for streaks, votes, ranks and fits. Worked out from your stats, nothing extra stored. */
export default function Achievements() {
  const { t } = useTheme();
  const { width } = useWindowDimensions();
  const [stats, setStats] = useState<Stats | null>(null);
  useFocusEffect(useCallback(() => { api.stats().then(setStats).catch(() => {}); }, []));

  const list = stats ? badgesFor(stats) : null;
  const earned = list?.filter((b) => b.earned).length ?? 0;
  const next = list ? nextBadge(list) : null;
  const w = (width - 48 - 16) / 3;

  return (
    <Screen back title="Achievements" scroll>
      {!list ? (
        <View style={{ gap: 10 }}><Skeleton w="100%" h={84} r={24} /><Skeleton w="100%" h={96} r={24} /><Skeleton w="100%" h={260} r={24} /></View>
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 24, backgroundColor: t.surfaceCard, borderWidth: 1, borderColor: t.strokeSubtle }}
            accessible accessibilityLabel={`${earned} of ${list.length} badges unlocked`}>
            <T v="numberXL" c="textGold">{earned}</T>
            <View style={{ flex: 1, gap: 8 }}>
              <T v="bodyStrong">of {list.length} badges unlocked</T>
              <Bar value={earned / list.length} gold />
            </View>
          </View>

          {next ? (
            <View style={{ marginTop: 12, padding: 16, borderRadius: 24, backgroundColor: t.accentDripSoft, borderWidth: 1.5, borderColor: t.brandDrip, gap: 8 }}
              accessible accessibilityLabel={`Next up: ${next.title}. ${next.rule}. ${toGo(next)}`}>
              <T v="micro" c="textAccent">NEXT UP · {next.title.toUpperCase()}</T>
              <T v="bodyStrong">{next.rule} · {toGo(next)}</T>
              <Bar value={next.progress / next.goal} />
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
            {[...list].sort((a, b) => Number(b.earned) - Number(a.earned)).map((b) => <BadgeTile key={b.key} b={b} w={w} />)}
          </View>
        </>
      )}
    </Screen>
  );
}
