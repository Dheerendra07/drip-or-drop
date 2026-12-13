import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient as SvgGradient, Stop, Text as SvgText } from 'react-native-svg';

import { Button } from '@/components/Button';
import { Confetti } from '@/components/Confetti';
import { Icon } from '@/components/Icon';
import { Glows } from '@/components/Screen';
import { T } from '@/components/Text';
import { MILESTONE_BADGE } from '@/lib/achievements';
import { haptic } from '@/lib/haptics';
import { springs } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

const COPY: Record<number, string> = {
  7: 'A whole week of showing up. That’s how taste gets sharp.',
  30: 'A month straight. You’re part of the furniture now.',
  100: 'One hundred days. Most people never get here.',
  365: 'A full year of daily votes. Legendary, literally.',
};

/** VOTE-10: streak milestone celebration (7 / 30 / 100 / 365 days). */
export default function Milestone() {
  const { t } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const days = Number(useLocalSearchParams<{ days?: string }>().days) || 7;
  const badge = MILESTONE_BADGE[days] ?? 'Streak';
  const pop = useSharedValue(0.4);
  const rise = useSharedValue(40);

  useEffect(() => {
    haptic.reward();
    pop.set(withSpring(1, springs.verdictPop));
    rise.set(withDelay(250, withSpring(0, springs.stagger)));
  }, [pop, rise]);

  const numStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }], opacity: Math.min(1, pop.value * 1.5) }));
  const cardStyle = useAnimatedStyle(() => ({ transform: [{ translateY: rise.value }], opacity: 1 - rise.value / 40 }));

  const big = Math.min(260, height * 0.3);
  const label = String(days);
  const svgW = Math.min(width - 48, label.length * big * 0.62 + 20);

  return (
    <View style={{ flex: 1, backgroundColor: t.bgBase, paddingTop: insets.top + 24, paddingBottom: Math.max(insets.bottom, 16), paddingHorizontal: 24 }}>
      <Glows />
      <LinearGradient pointerEvents="none" colors={['rgba(255,184,0,0.32)', 'rgba(255,184,0,0)']} style={[StyleSheet.absoluteFill, { height: height * 0.55 }]} />

      <Animated.View style={[{ flex: 1, alignItems: 'center', justifyContent: 'center' }, numStyle]}
        accessible accessibilityLabel={`${days}-day streak`}>
        <View>
          <Svg width={svgW} height={big}>
            <Defs>
              <SvgGradient id="num" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#FFD464" />
                <Stop offset="1" stopColor="#FF7A6B" />
              </SvgGradient>
            </Defs>
            <SvgText x={svgW / 2} y={big * 0.86} textAnchor="middle" fontFamily={fonts.display} fontSize={big} fill="url(#num)">{label}</SvgText>
          </Svg>
          <View style={{ position: 'absolute', right: -12, top: big * 0.12 }}><Icon name="streak" size={big * 0.24} active /></View>
        </View>
      </Animated.View>

      <T v="displayL" center accessibilityRole="header">{days}-day streak!</T>
      <T v="body" c="textSecondary" center style={{ marginTop: 8 }}>{COPY[days] ?? 'Keep showing up.'}</T>

      <Animated.View style={[{ flexDirection: 'row', gap: 14, alignItems: 'center', padding: 16, marginTop: 24, borderRadius: 24,
        backgroundColor: t.accentGoldSoft, borderWidth: 1.5, borderColor: t.brandTimer }, cardStyle]}>
        <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: t.brandTimer, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="crown" size={28} color={t.textOnGold} />
        </View>
        <View style={{ flex: 1 }}>
          <T v="bodyStrong">Badge unlocked · {badge}</T>
          <T v="caption" c="textSecondary">+1 free upload{days === 7 ? ' and a gold ring on your avatar' : ''}</T>
        </View>
      </Animated.View>

      <Button label="Claim badge" style={{ marginTop: 28 }} onPress={() => router.replace('/achievements')} />
      <Button kind="ghost" label="Share my streak" style={{ marginTop: 6 }}
        onPress={() => Share.share({ message: `${days}-day streak on Drip or Drop 🔥 I’ve voted on fits every day for ${days} days.` }).catch(() => {})} />

      <Confetti width={width} height={height} originY={0.3} count={44} />
    </View>
  );
}
