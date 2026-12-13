import { useRouter } from 'expo-router';
import { type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';

import { IconButton } from './Button';
import { T } from './Text';

/** The two soft brand glows behind every screen (coral top-left, gold bottom-right). */
export function Glows() {
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <RadialGradient id="g1" cx="0%" cy="0%" r="75%">
          <Stop offset="0" stopColor="#FF5E5E" stopOpacity={0.3} />
          <Stop offset="1" stopColor="#FF5E5E" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="g2" cx="100%" cy="88%" r="60%">
          <Stop offset="0" stopColor="#FFB800" stopOpacity={0.13} />
          <Stop offset="1" stopColor="#FFB800" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#g1)" />
      <Rect width="100%" height="100%" fill="url(#g2)" />
    </Svg>
  );
}

export function Screen({
  children, scroll, title, back, right, padded = true, footer, style, glows = true,
}: {
  children?: ReactNode; scroll?: boolean; title?: string; back?: boolean | (() => void); right?: ReactNode;
  padded?: boolean; footer?: ReactNode; style?: StyleProp<ViewStyle>; glows?: boolean;
}) {
  const { t } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const header = title !== undefined || back ? (
    <View style={styles.header}>
      {back ? <IconButton icon="back" label="Back" onPress={typeof back === 'function' ? back : () => router.back()} /> : null}
      {title ? <T v="title" style={{ flex: 1 }} accessibilityRole="header" numberOfLines={1}>{title}</T> : <View style={{ flex: 1 }} />}
      {right}
    </View>
  ) : null;
  const body = scroll ? (
    <ScrollView contentContainerStyle={[{ paddingHorizontal: padded ? 24 : 0, paddingBottom: 32 + (footer ? 0 : insets.bottom) }, style]}
      keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1, paddingHorizontal: padded ? 24 : 0 }, style]}>{children}</View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: t.bgBase, paddingTop: insets.top }}>
      {glows ? <Glows /> : null}
      {header}
      <View style={{ flex: 1 }}>{body}</View>
      {footer ? <View style={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 16) }}>{footer}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 6, minHeight: 56 },
});
