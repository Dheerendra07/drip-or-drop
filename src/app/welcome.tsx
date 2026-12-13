import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/Button';
import { HeatMeter } from '@/components/Meters';
import { Pressy } from '@/components/Pressy';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { useTheme } from '@/theme/ThemeProvider';

const P = {
  zoya: require('../../assets/demo/zoya.jpg'),
  aarav: require('../../assets/demo/aarav.jpg'),
  mei: require('../../assets/demo/mei.jpg'),
  kofi: require('../../assets/demo/kofi.jpg'),
};

const SLIDES = [
  { title: 'Rate fits in 30 seconds', body: 'Swipe right to Drip, left to Drop. Every vote is anonymous.' },
  { title: 'Watch it heat up, live', body: 'Drop your fit and see the crowd’s verdict land in real time.' },
  { title: 'Climb the board', body: 'Daily streaks, Fit of the Day and weekly crowns. Show up, get ranked.' },
];

function Art({ i }: { i: number }) {
  const { t } = useTheme();
  const card = (src: number, rot: number, x: number, y: number, s = 1) => (
    <Image key={`${rot}`} source={src} contentFit="cover"
      style={{ position: 'absolute', width: 190 * s, height: 250 * s, borderRadius: 26, left: x, top: y, transform: [{ rotate: `${rot}deg` }], borderWidth: 2, borderColor: t.glassStroke }} />
  );
  if (i === 0) return <View style={{ height: 330 }}>{card(P.kofi, -10, 30, 40, 0.9)}{card(P.mei, 9, 150, 30, 0.9)}{card(P.zoya, -2, 80, 10)}</View>;
  if (i === 1) return (
    <View style={{ height: 330, justifyContent: 'center' }}>
      {card(P.aarav, 0, 90, 0, 0.8)}
      <View style={{ marginTop: 170, padding: 16, borderRadius: 24, backgroundColor: t.surfaceSheet, borderWidth: 1, borderColor: t.glassStroke }}>
        <T v="numberXL" style={{ color: t.textAccent }}>82%</T>
        <HeatMeter pct={82} />
      </View>
    </View>
  );
  const pod = (src: number, h: number, rank: number, pct: string) => (
    <View key={rank} style={{ alignItems: 'center', flex: 1 }}>
      <Image source={src} contentFit="cover" style={{ width: 96, height: 120, borderRadius: 20, borderWidth: rank === 1 ? 3 : 1, borderColor: rank === 1 ? t.brandTimer : t.glassStroke }} />
      <T v="numberM" style={{ marginTop: 8 }} c={rank === 1 ? 'textGold' : 'textPrimary'}>{pct}</T>
      <View style={{ width: '86%', height: h, marginTop: 6, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: rank === 1 ? t.accentGoldSoft : t.surfaceCard, alignItems: 'center', paddingTop: 8 }}>
        <T v="title" c={rank === 1 ? 'textGold' : 'textSecondary'}>{rank}</T>
      </View>
    </View>
  );
  return <View style={{ height: 330, flexDirection: 'row', alignItems: 'flex-end' }}>{pod(P.mei, 60, 2, '93%')}{pod(P.zoya, 96, 1, '96%')}{pod(P.kofi, 44, 3, '91%')}</View>;
}

export default function Welcome() {
  const { t } = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const last = page === SLIDES.length - 1;
  const next = () => {
    if (last) router.push('/sign-in');
    else ref.current?.scrollTo({ x: (page + 1) * width, animated: true });
  };
  return (
    <Screen padded={false} right={!last ? <Pressy onPress={() => router.push('/sign-in')} accessibilityLabel="Skip"><T v="callout" c="textAccent" style={{ padding: 10 }}>Skip</T></Pressy> : <View style={{ height: 44 }} />}
      title="" footer={<Button label={last ? 'Get started' : 'Next'} onPress={next} />}>
      <ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
        onScroll={(e) => { const p = Math.round(e.nativeEvent.contentOffset.x / width); if (p !== page) setPage(p); }} scrollEventThrottle={64}>
        {SLIDES.map((s, i) => (
          <View key={s.title} style={{ width, paddingHorizontal: 24 }}>
            <Art i={i} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 28 }}>
              {SLIDES.map((_, d) => <View key={d} style={{ height: 8, width: d === page ? 28 : 8, borderRadius: 4, backgroundColor: d === page ? t.brandDrip : t.surfaceTrack }} />)}
            </View>
            <T v="displayL" style={{ marginTop: 20 }} accessibilityRole="header">{s.title}</T>
            <T v="body" c="textSecondary" style={{ marginTop: 10 }}>{s.body}</T>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}
