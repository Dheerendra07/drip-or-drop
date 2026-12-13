import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { ctaGradient, radius } from '@/theme/tokens';

import { Icon, type AnyIcon } from './Icon';
import { Pressy } from './Pressy';
import { T } from './Text';

type Kind = 'primary' | 'secondary' | 'ghost';

export function Button({
  label, onPress, kind = 'primary', icon, loading, disabled, size = 'l', style, danger, accessibilityLabel,
}: {
  label: string; onPress?: () => void; kind?: Kind; icon?: AnyIcon; loading?: boolean; disabled?: boolean;
  size?: 'l' | 'm'; style?: StyleProp<ViewStyle>; danger?: boolean; accessibilityLabel?: string;
}) {
  const { t } = useTheme();
  const h = size === 'l' ? 56 : 48;
  const off = disabled || loading;
  const fg = kind === 'primary' ? t.textOnAccent : danger ? t.stateError : kind === 'ghost' ? t.textAccent : t.textPrimary;
  return (
    <Pressy
      onPress={off ? undefined : onPress}
      disabled={off}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      style={[{ height: h, borderRadius: radius.full, opacity: disabled ? 0.45 : 1 }, style]}
    >
      {kind === 'primary' ? (
        <LinearGradient colors={danger ? [t.stateError, t.stateError] : ctaGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: radius.full }]} />
      ) : kind === 'secondary' ? (
        <View style={[StyleSheet.absoluteFill, { borderRadius: radius.full, backgroundColor: t.glassFill, borderWidth: 1, borderColor: t.glassStroke }]} />
      ) : null}
      <View style={styles.row}>
        {loading ? <ActivityIndicator color={fg} /> : (
          <>
            {icon ? <Icon name={icon} size={20} color={fg} /> : null}
            <T v="bodyStrong" style={{ color: fg }}>{label}</T>
          </>
        )}
      </View>
    </Pressy>
  );
}

export function IconButton({ icon, onPress, label, solid, size = 44, color }: { icon: AnyIcon; onPress?: () => void; label: string; solid?: boolean; size?: number; color?: string }) {
  const { t } = useTheme();
  return (
    <Pressy onPress={onPress} accessibilityLabel={label} hitSlop={Math.max(0, (44 - size) / 2) + 4}
      style={{ width: size, height: size, borderRadius: size * 0.36, alignItems: 'center', justifyContent: 'center',
        backgroundColor: solid ? t.brandDrip : t.glassFill, borderWidth: solid ? 0 : 1, borderColor: t.glassStroke }}>
      <Icon name={icon} size={size * 0.5} color={color ?? (solid ? '#fff' : t.iconDefault)} />
    </Pressy>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20 },
});
