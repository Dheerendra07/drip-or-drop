import { View } from 'react-native';

import { Pressy } from '@/components/Pressy';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { haptic } from '@/lib/haptics';
import { useTheme, type ThemePref } from '@/theme/ThemeProvider';
import { palettes } from '@/theme/tokens';

function Mini({ mode }: { mode: 'dark' | 'light' | 'system' }) {
  const half = (m: 'dark' | 'light') => {
    const p = palettes[m];
    return (
      <View style={{ flex: 1, backgroundColor: p.bgBase, padding: 8, gap: 6 }}>
        <View style={{ width: 34, height: 6, borderRadius: 3, backgroundColor: p.textPrimary }} />
        <View style={{ flex: 1, borderRadius: 12, backgroundColor: p.brandDrip, opacity: 0.85 }} />
        <View style={{ height: 16, borderRadius: 8, backgroundColor: p.glassFill, borderWidth: 1, borderColor: p.glassStroke }} />
      </View>
    );
  };
  return <View style={{ flex: 1, flexDirection: 'row' }}>{mode === 'system' ? <>{half('dark')}{half('light')}</> : half(mode)}</View>;
}

/** SET-05: theme switches the whole app instantly. */
export default function Appearance() {
  const { t, pref, setPref } = useTheme();
  const opts: { key: ThemePref; label: string }[] = [{ key: 'dark', label: 'Dark' }, { key: 'light', label: 'Light' }, { key: 'system', label: 'System' }];
  return (
    <Screen back title="Appearance" scroll>
      <T v="micro" c="textSecondary" style={{ marginTop: 8, marginBottom: 12 }}>THEME</T>
      <View style={{ flexDirection: 'row', gap: 12 }} accessibilityRole="radiogroup">
        {opts.map((o) => {
          const on = pref === o.key;
          return (
            <Pressy key={o.key} style={{ flex: 1, alignItems: 'center', gap: 8 }} onPress={() => { haptic.tick(); setPref(o.key); }}
              accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${o.label} theme`}>
              <View style={{ width: '100%', aspectRatio: 0.56, borderRadius: 22, overflow: 'hidden', borderWidth: on ? 3 : 1, borderColor: on ? t.brandDrip : t.strokeSubtle }}>
                <Mini mode={o.key} />
              </View>
              <T v="callout" c={on ? 'textAccent' : 'textSecondary'}>{o.label}</T>
            </Pressy>
          );
        })}
      </View>
      <T v="caption" c="textSecondary" style={{ marginTop: 20 }}>Motion follows your phone’s Reduce Motion setting.</T>
    </Screen>
  );
}
