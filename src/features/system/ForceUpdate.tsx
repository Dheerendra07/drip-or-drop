import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Icon, type AnyIcon } from '@/components/Icon';
import { Glows } from '@/components/Screen';
import { T } from '@/components/Text';
import { api } from '@/lib';
import type { ClientConfig } from '@/lib/types';
import { DEFAULT_WHATS_NEW, isOutdated } from '@/lib/version';
import { useTheme } from '@/theme/ThemeProvider';

export const APP_VERSION = Constants.expoConfig?.version ?? '0.0.0';
const ICONS: AnyIcon[] = ['leaderboard', 'streak', 'crown', 'friends', 'boost']; // in order of DEFAULT_WHATS_NEW

function storeUrl(cfg: ClientConfig): string | null {
  if (Platform.OS === 'ios') return cfg.storeUrlIos || null;
  if (Platform.OS === 'android') return cfg.storeUrlAndroid || 'market://details?id=com.dripordrop.app';
  return null; // web always serves the latest build: a reload is the update
}

/** SYS-06: this build is below app_config.min_app_version. Blocks the app until updated. */
export function ForceUpdate({ config }: { config: ClientConfig }) {
  const { t } = useTheme();
  const insets = useSafeAreaInsets();
  const items = config.whatsNew.length ? config.whatsNew : DEFAULT_WHATS_NEW;
  const url = storeUrl(config);
  const version = config.latestVersion !== '0.0.0' ? config.latestVersion : config.minVersion;

  function update() {
    if (Platform.OS === 'web') { globalThis.location?.reload(); return; }
    if (url) Linking.openURL(url).catch(() => {});
  }

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: t.bgBase, paddingTop: insets.top }]} accessibilityViewIsModal>
      <Glows />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 40, paddingBottom: 24, alignItems: 'center' }}>
        <View style={{ width: 112, height: 112, borderRadius: 30, backgroundColor: '#E23C64', alignItems: 'center', justifyContent: 'center',
          shadowColor: '#FF5E5E', shadowOpacity: 0.5, shadowRadius: 30, shadowOffset: { width: 0, height: 12 }, elevation: 12 }}>
          <Image source={require('../../../assets/brand/cat-mark-256.png')} style={{ width: 84, height: 68 }} accessibilityIgnoresInvertColors />
        </View>
        <View style={{ marginTop: 18, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: t.brandTimer }}>
          <T v="micro" c="textOnGold">NEW · v{version}</T>
        </View>
        <T v="displayL" center style={{ marginTop: 14 }} accessibilityRole="header">A new drop just landed</T>
        <T v="body" c="textSecondary" center style={{ marginTop: 10 }}>
          This version of Drip or Drop has retired. Update to keep voting. It takes about 20 seconds.
        </T>
        <View style={{ alignSelf: 'stretch', marginTop: 22, padding: 16, borderRadius: 24, backgroundColor: t.surfaceCard, borderWidth: 1, borderColor: t.strokeSubtle, gap: 14 }}>
          <T v="micro" c="textGold">WHAT’S NEW</T>
          {items.slice(0, 4).map((w, i) => (
            <View key={w.title} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: i % 2 ? t.accentDropSoft : t.accentDripSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={ICONS[i % ICONS.length]} size={22} active />
              </View>
              <View style={{ flex: 1 }}>
                <T v="bodyStrong">{w.title}</T>
                {w.body ? <T v="caption" c="textSecondary">{w.body}</T> : null}
              </View>
            </View>
          ))}
        </View>
        <T v="caption" c="textSecondary" center style={{ marginTop: 14 }}>You have v{APP_VERSION}</T>
      </ScrollView>
      <View style={{ paddingHorizontal: 24, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 16) }}>
        <Button label={Platform.OS === 'web' ? 'Reload' : 'Update now'} onPress={update} />
        {!url && Platform.OS === 'ios' ? (
          <T v="caption" c="textSecondary" center style={{ marginTop: 8 }}>Open the App Store and update Drip or Drop.</T>
        ) : null}
      </View>
    </View>
  );
}

/** Asks the server once per launch whether this build is still supported. Fails open: offline means no gate. */
export function UpdateGate() {
  const [config, setConfig] = useState<ClientConfig | null>(null);
  useEffect(() => {
    api.clientConfig().then((c) => { if (isOutdated(APP_VERSION, c.minVersion)) setConfig(c); }).catch(() => {});
  }, []);
  return config ? <ForceUpdate config={config} /> : null;
}
