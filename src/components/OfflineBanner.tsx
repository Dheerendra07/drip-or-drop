import { useNetworkState } from 'expo-network';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';

import { Icon } from './Icon';
import { T } from './Text';

/** SYS-01: thin banner when the device goes offline. Votes made offline are refused by the server, so we say so. */
export function OfflineBanner() {
  const { t } = useTheme();
  const insets = useSafeAreaInsets();
  const net = useNetworkState();
  if (net.isConnected !== false) return null;
  return (
    <View pointerEvents="none" accessibilityLiveRegion="polite"
      style={{ position: 'absolute', top: insets.top + 6, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8,
        paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: t.surfaceSheet, borderWidth: 1, borderColor: t.glassStroke }}>
      <Icon name="wifiOff" size={16} color={t.stateError} />
      <T v="caption">You’re offline · reconnecting…</T>
    </View>
  );
}
