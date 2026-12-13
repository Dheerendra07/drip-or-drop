import { Image } from 'expo-image';
import { Share, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme/ThemeProvider';

/** INV-01 (simplified): share the app. More friends online = faster, bigger verdicts. */
export default function Invite() {
  const { t } = useTheme();
  const { profile } = useSession();
  const msg = `Rate my fits on Drip or Drop 🔥 Swipe right to Drip, left to Drop. I’m @${profile?.username ?? ''}`;
  return (
    <Screen back title="" footer={<Button label="Share invite" icon="share" onPress={() => Share.share({ message: msg }).catch(() => {})} />}>
      <View style={{ alignItems: 'center', marginTop: 20 }}>
        <View style={{ width: 200, height: 200, borderRadius: 100, backgroundColor: t.accentDripSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Image source={require('../../../assets/brand/cat-mark-256.png')} style={{ width: 130, height: 105 }} />
        </View>
      </View>
      <T v="displayL" center style={{ marginTop: 24 }}>Bring your style squad</T>
      <T v="body" c="textSecondary" center style={{ marginTop: 10 }}>Verdicts are bigger and faster when your friends are voting too. Send them the app.</T>
      <View style={{ marginTop: 20, padding: 16, borderRadius: 22, backgroundColor: t.surfaceCard, borderWidth: 1, borderColor: t.strokeSubtle }}>
        <T v="callout" c="textSecondary">{msg}</T>
      </View>
    </Screen>
  );
}
