import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Share, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/Button';
import { HeatMeter, Skeleton } from '@/components/Meters';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { api } from '@/lib';
import type { FitResult, MyFit } from '@/lib/types';
import { verdictFor } from '@/lib/verdict';
import { useTheme } from '@/theme/ThemeProvider';

/** PRO-02: one of my fits with its final verdict. */
export default function FitDetail() {
  const { t } = useTheme();
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [fit, setFit] = useState<MyFit | null>(null);
  const [res, setRes] = useState<FitResult | null>(null);

  useEffect(() => {
    api.myFits().then((all) => setFit(all.find((f) => f.id === id) ?? null)).catch(() => {});
    api.fitResult(id).then(setRes).catch(() => {});
  }, [id]);

  const w = width - 48;
  const v = res ? verdictFor(res.pct, res.total) : null;
  return (
    <Screen back title={fit?.caption ?? 'Your fit'} scroll
      footer={res ? <Button kind="secondary" label="Share verdict" icon="share" onPress={() => Share.share({ message: `My fit got ${res.pct}% Drip on Drip or Drop 🔥` }).catch(() => {})} /> : undefined}>
      {fit ? <Image source={fit.photoUrl} contentFit="cover" style={{ width: w, height: w * 1.1, borderRadius: 30, backgroundColor: t.surfaceTrack }} /> : <Skeleton w={w} h={w * 1.1} r={30} />}
      {res && v ? (
        <View style={{ marginTop: 20, gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <T v="displayXL" c={res.pct >= 70 ? 'textAccent' : 'textPrimary'}>{res.total ? `${res.pct}%` : '—'}</T>
            {res.ranked && res.rankToday <= 50 ? <View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: t.accentGoldSoft }}><T v="callout" c="textGold">#{res.rankToday} that day</T></View> : null}
          </View>
          <View><T v="title">{v.title}</T><T v="callout" c="textSecondary" style={{ marginTop: 4 }}>{v.body}</T></View>
          <HeatMeter pct={res.pct} />
          <View style={{ height: 12, borderRadius: 6, overflow: 'hidden', flexDirection: 'row', backgroundColor: t.surfaceTrack }} accessibilityLabel={`${res.drip} Drip, ${res.drop} Drop`}>
            <View style={{ flex: Math.max(res.drip, 0.001), backgroundColor: t.brandDrip }} />
            <View style={{ flex: Math.max(res.drop, 0.001), backgroundColor: t.brandDrop }} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="numberS" c="textAccent">Drip {res.drip}</T><T v="numberS" c="textDrop">Drop {res.drop}</T>
          </View>
        </View>
      ) : null}
    </Screen>
  );
}
