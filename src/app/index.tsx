import { Image } from 'expo-image';
import { Redirect } from 'expo-router';
import { View } from 'react-native';

import { Glows } from '@/components/Screen';
import { T } from '@/components/Text';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme/ThemeProvider';

/** ONB-00 splash + router: decides where a launch should land. */
export default function Index() {
  const { t } = useTheme();
  const { userId, profile } = useSession();

  if (userId === null) return <Redirect href="/welcome" />;
  if (userId && profile && !profile.onboarded) return <Redirect href="/setup/profile" />;
  if (userId && profile?.onboarded) return <Redirect href="/(tabs)" />;

  return (
    <View style={{ flex: 1, backgroundColor: t.bgBase, alignItems: 'center', justifyContent: 'center' }}>
      <Glows />
      <Image source={require('../../assets/brand/cat-mark.png')} style={{ width: 180, height: 145 }} contentFit="contain" accessibilityLabel="Drip or Drop" />
      <T v="displayL" style={{ marginTop: 28 }}>Drip or Drop</T>
      <T v="callout" c="textSecondary" style={{ marginTop: 6 }}>Rate a fit in 30 seconds.</T>
    </View>
  );
}
