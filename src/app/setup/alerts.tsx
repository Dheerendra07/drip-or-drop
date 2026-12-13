import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { requestAlerts } from '@/lib/alerts';
import { useTheme } from '@/theme/ThemeProvider';

function Preview({ title, body, style }: { title: string; body?: string; style?: object }) {
  const { t } = useTheme();
  return (
    <View style={[{ padding: 14, borderRadius: 22, backgroundColor: t.surfaceSheet, borderWidth: 1, borderColor: t.glassStroke, flexDirection: 'row', gap: 12 }, style]}>
      <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: t.bgBase, alignItems: 'center', justifyContent: 'center' }}>
        <Image source={require('../../../assets/brand/cat-mark-256.png')} style={{ width: 26, height: 21 }} />
      </View>
      <View style={{ flex: 1 }}>
        <T v="caption" c="textSecondary">Drip or Drop · now</T>
        <T v="bodyStrong">{title}</T>
        {body ? <T v="callout" c="textSecondary" style={{ marginTop: 6 }}>{body}</T> : null}
      </View>
    </View>
  );
}

/** PERM-02: why alerts matter, before the system prompt. */
export default function AlertsPrimer() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const next = () => router.replace('/(tabs)');

  async function allow() {
    setBusy(true);
    await requestAlerts();
    setBusy(false);
    next();
  }

  return (
    <Screen footer={
      <View style={{ gap: 6 }}>
        <Button label="Turn on alerts" loading={busy} onPress={allow} />
        <Button kind="ghost" label="Maybe later" onPress={next} />
      </View>
    }>
      <View style={{ height: 300, justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Preview title="3 friends voted on your fit" style={{ marginHorizontal: 18, opacity: 0.7, marginBottom: -26 }} />
        <Preview title="Your fit hit 87% Drip 🔥" body="“Sunday brunch fit” is #4 today. 2 votes from the top 3." />
      </View>
      <T v="displayL" accessibilityRole="header">Know the moment it goes 🔥</T>
      <T v="body" c="textSecondary" style={{ marginTop: 12 }}>
        Results land in 30 seconds. We’ll ping you when your fit is live, when it’s done and when you climb the board. Nothing else.
      </T>
    </Screen>
  );
}
