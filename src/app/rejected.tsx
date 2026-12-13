import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Skeleton } from '@/components/Meters';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { api } from '@/lib';
import { reasonCopy } from '@/lib/moderation';
import type { RemovedFit } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * RES-05: a fit was taken down after reports (`?fitId=`), or a future upload check turned it away (`?reason=`).
 * Either way the upload credit has been refunded.
 */
export default function Rejected() {
  const { t } = useTheme();
  const router = useRouter();
  const { fitId, reason: reasonParam } = useLocalSearchParams<{ fitId?: string; reason?: string }>();
  const [fit, setFit] = useState<RemovedFit | null | undefined>(fitId ? undefined : null);

  useEffect(() => {
    if (!fitId) return;
    api.removedFit(fitId).then(setFit).catch(() => setFit(null));
  }, [fitId]);

  const copy = reasonCopy(fit?.reason ?? reasonParam);
  const removed = !!fitId;

  return (
    <Screen
      footer={
        <View style={{ gap: 6 }}>
          <Button label="Choose another photo" icon="camera" onPress={() => router.replace('/create')} />
          <Button kind="ghost" label="Read the community rules" onPress={() => router.push('/settings/privacy')} />
        </View>
      }>
      <View style={{ alignItems: 'flex-start', marginTop: 6, marginLeft: -8 }}>
        <IconButton icon="close" label="Close" onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} />
      </View>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <View style={{ alignSelf: 'center', width: 116, height: 116, borderRadius: 34, backgroundColor: t.accentDripSoft, borderWidth: 1.5, borderColor: t.brandDrip,
          alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="lock" size={56} active />
        </View>
        <T v="displayL" center style={{ marginTop: 24 }} accessibilityRole="header">
          {removed ? 'We took this fit down' : 'We couldn’t post this fit'}
        </T>
        <T v="body" c="textSecondary" center style={{ marginTop: 10 }}>
          No stress, it happens. Your upload credit has been refunded.
        </T>

        <View style={{ marginTop: 24, padding: 16, borderRadius: 24, backgroundColor: t.surfaceCard, borderWidth: 1.5, borderColor: t.brandDrip, gap: 8 }}>
          <T v="micro" c="textAccent">REASON · {copy.rule.toUpperCase()}</T>
          <T v="bodyStrong">{copy.title}</T>
          <T v="callout" c="textSecondary">{copy.body}</T>
          {fit === undefined ? <Skeleton w={64} h={80} r={12} /> : fit ? (
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginTop: 4 }}>
              <Image source={fit.photoUrl} blurRadius={14} contentFit="cover" style={{ width: 64, height: 80, borderRadius: 12 }} accessibilityIgnoresInvertColors />
              <T v="caption" c="textSecondary" style={{ flex: 1 }}>Only you can see this photo now. It’s hidden from voters.</T>
            </View>
          ) : null}
        </View>
      </View>
    </Screen>
  );
}
