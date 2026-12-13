import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { useTheme } from '@/theme/ThemeProvider';

const POINTS = [
  'An outfit frame keeps you centred, head to shoes',
  'Nothing is posted until you tap Go live',
  'You choose who gets to vote',
];

function Pill({ label, style }: { label: string; style: object }) {
  const { t } = useTheme();
  return (
    <View style={[{ position: 'absolute', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: t.surfaceSheet, borderWidth: 1, borderColor: t.glassStroke }, style]}>
      <T v="caption">{label}</T>
    </View>
  );
}

/** PERM-01: explain the camera before the system prompt. */
export default function CameraPrimer() {
  const { t } = useTheme();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const next = () => router.replace('/setup/alerts');

  // already allowed (or decided) → nothing to explain
  useEffect(() => {
    ImagePicker.getCameraPermissionsAsync().then((p) => { if (p.granted || !p.canAskAgain) next(); }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function allow() {
    setBusy(true);
    await ImagePicker.requestCameraPermissionsAsync().catch(() => null);
    setBusy(false);
    next();
  }

  return (
    <Screen footer={
      <View style={{ gap: 6 }}>
        <Button label="Allow camera" loading={busy} onPress={allow} />
        <Button kind="ghost" label="Not now" onPress={next} />
      </View>
    }>
      <View style={{ height: 300, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 176, height: 176, borderRadius: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: t.accentDripSoft,
          borderWidth: 1, borderColor: t.glassStroke, shadowColor: '#FF5E5E', shadowOpacity: 0.45, shadowRadius: 40, shadowOffset: { width: 0, height: 12 } }}>
          <Icon name="camera" size={92} active />
        </View>
        <Pill label="Streetwear" style={{ left: 8, top: 66, transform: [{ rotate: '-8deg' }] }} />
        <Pill label="Outfit frame" style={{ right: 4, top: 96, transform: [{ rotate: '-4deg' }] }} />
        <Pill label="4:5" style={{ left: 48, bottom: 52 }} />
      </View>
      <T v="displayL" accessibilityRole="header">Snap your fit</T>
      <View style={{ gap: 14, marginTop: 18 }}>
        {POINTS.map((p) => (
          <View key={p} style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}>
            <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: t.accentDripSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="check" size={18} color={t.textAccent} />
            </View>
            <T v="body" style={{ flex: 1 }}>{p}</T>
          </View>
        ))}
      </View>
    </Screen>
  );
}
