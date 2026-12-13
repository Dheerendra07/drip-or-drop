import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Field } from '@/components/Field';
import { Icon, type AnyIcon } from '@/components/Icon';
import { TAB_BAR_SPACE } from '@/components/LiquidTabBar';
import { Pressy } from '@/components/Pressy';
import { Glows } from '@/components/Screen';
import { T } from '@/components/Text';
import { OCCASIONS, VIBES } from '@/lib/api';
import { useTheme } from '@/theme/ThemeProvider';

const LOOK: Record<string, { c: [string, string]; icon: AnyIcon }> = {
  Streetwear: { c: ['#FF5E5E', '#B0183D'], icon: 'hanger' }, Minimal: { c: ['#F5E6DC', '#C9B2A4'], icon: 'outfit' },
  Desi: { c: ['#FFB800', '#E23C64'], icon: 'heart' }, 'Old money': { c: ['#2E4A3B', '#16261E'], icon: 'crown' },
  Y2K: { c: ['#FF9AD5', '#8E5CFF'], icon: 'heat' }, Vintage: { c: ['#D9A66B', '#7A4F2B'], icon: 'bookmark' },
  'Gym fits': { c: ['#38B6E8', '#1A6E99'], icon: 'boost' }, Sneakerhead: { c: ['#FFD464', '#F28C28'], icon: 'tag' },
  Office: { c: ['#5A6B85', '#2B3648'], icon: 'occasion' }, Party: { c: ['#E23C64', '#5A0F26'], icon: 'drip' },
  Boho: { c: ['#E8C39E', '#B5835A'], icon: 'eye' }, Techwear: { c: ['#3B3F47', '#15171B'], icon: 'lock' },
};
const light = new Set(['Minimal', 'Boho']);

/** EXP-01: browse by vibe → filtered live feed. */
export default function Explore() {
  const { t } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [q, setQ] = useState('');
  const w = (width - 48 - 12) / 2;
  const vibes = VIBES.filter((v) => v.toLowerCase().includes(q.trim().toLowerCase()));
  const open = (vibe: string) => router.push({ pathname: '/(tabs)', params: { vibe } });

  return (
    <View style={{ flex: 1, backgroundColor: t.bgBase }}>
      <Glows />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 24, paddingBottom: TAB_BAR_SPACE + insets.bottom + 16 }}>
        <T v="title" style={{ height: 52, textAlignVertical: 'center', lineHeight: 52 }} accessibilityRole="header">Explore</T>
        <Field value={q} onChangeText={setQ} placeholder="Search vibes" accessibilityLabel="Search vibes" returnKeyType="search" />
        <T v="headline" style={{ marginTop: 22, marginBottom: 12 }}>Vibes</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {vibes.map((v, i) => {
            const look = LOOK[v];
            const tall = i % 3 === 0;
            return (
              <Pressy key={v} scaleTo={0.96} onPress={() => open(v)} accessibilityLabel={`${v} fits`} style={{ width: w, height: tall ? 190 : 140 }}>
                <LinearGradient colors={look.c} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, borderRadius: 26, padding: 16, justifyContent: 'space-between' }}>
                  <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={look.icon} size={26} color={light.has(v) ? '#24070F' : '#fff'} />
                  </View>
                  <T v="headline" style={{ color: light.has(v) ? '#24070F' : '#fff' }}>{v}</T>
                </LinearGradient>
              </Pressy>
            );
          })}
        </View>
        <T v="headline" style={{ marginTop: 26, marginBottom: 12 }}>Occasions</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {OCCASIONS.map((o) => (
            <Pressy key={o} onPress={() => open(o)} style={{ height: 40, paddingHorizontal: 16, borderRadius: 999, justifyContent: 'center', backgroundColor: t.glassFill, borderWidth: 1, borderColor: t.glassStroke }}>
              <T v="callout">{o}</T>
            </Pressy>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
