import { Image } from 'expo-image';
import { View } from 'react-native';

import type { Photo } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';

import { Icon } from './Icon';
import { T } from './Text';

export function Avatar({ src, size = 44, streak, name }: { src?: Photo | null; size?: number; streak?: number; name?: string | null }) {
  const { t } = useTheme();
  const initial = (name ?? '?').replace('@', '').slice(0, 1).toUpperCase();
  return (
    <View style={{ width: size, height: size }} accessibilityLabel={name ? `${name}${streak ? `, ${streak}-day streak` : ''}` : undefined}>
      {/* ring: gold once the streak has earned the On Fire badge (7 days), coral before that */}
      <View style={{ width: size, height: size, borderRadius: size / 2, padding: 2.5, backgroundColor: streak ? (streak >= 7 ? t.brandTimer : t.brandDrip) : t.glassStroke }}>
        {src ? (
          <Image source={src} contentFit="cover" contentPosition="top" transition={150}
            style={{ flex: 1, borderRadius: size / 2, borderWidth: 2, borderColor: t.bgBase }} />
        ) : (
          <View style={{ flex: 1, borderRadius: size / 2, borderWidth: 2, borderColor: t.bgBase, backgroundColor: t.accentDripSoft, alignItems: 'center', justifyContent: 'center' }}>
            <T v={size > 60 ? 'title' : 'bodyStrong'} c="textAccent">{initial}</T>
          </View>
        )}
      </View>
      {streak && size >= 40 ? (
        <View style={{ position: 'absolute', right: -4, bottom: -4, height: 22, minWidth: 22, paddingHorizontal: 5, borderRadius: 11,
          backgroundColor: t.brandTimer, borderWidth: 2, borderColor: t.bgBase, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
          <Icon name="streak" size={11} color={t.textOnGold} />
          <T v="micro" c="textOnGold">{streak}</T>
        </View>
      ) : null}
    </View>
  );
}
