import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Share, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/Button';
import { Skeleton } from '@/components/Meters';
import { Glows } from '@/components/Screen';
import { T } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { api } from '@/lib';
import { captureCard, shareImage } from '@/lib/capture';
import { useSession } from '@/lib/session';
import type { Photo } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

interface Card { photo: Photo; pct: number; rank: number | null }

/** RES-04: a 9:16 story card of your verdict, shared as an image (phones) or text (web). */
export default function ShareCard() {
  const { t } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { profile } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [card, setCard] = useState<Card | null>(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef<ComponentRef<typeof View>>(null);

  useEffect(() => {
    let live = true;
    Promise.all([api.myFits(), api.fitResult(id)]).then(([fits, r]) => {
      const f = fits.find((x) => x.id === id);
      if (live && f) setCard({ photo: f.photoUrl, pct: r.pct, rank: r.ranked ? r.rankToday : null });
      else if (live) toast({ text: 'That fit isn’t available', tone: 'error' });
    }).catch(() => { if (live) toast({ text: 'Couldn’t load your verdict', tone: 'error' }); });
    return () => { live = false; };
  }, [id, toast]);

  const footerH = 160;
  const cardH = Math.min(height - insets.top - 72 - footerH - Math.max(insets.bottom, 16), ((width - 64) * 16) / 9);
  const cardW = (cardH * 9) / 16;
  const s = cardW / 260;

  const handle = profile?.username ? `@${profile.username}` : 'Drip or Drop';
  const line = card ? `${handle}${card.rank ? ` · #${card.rank} today` : ''}` : '';
  const text = card ? `My fit got ${card.pct}% Drip on Drip or Drop 🔥${card.rank ? ` #${card.rank} today.` : ''} Rate fits in 30 seconds.` : '';

  async function share() {
    if (!card) return;
    setBusy(true);
    const uri = await captureCard(ref);
    const ok = uri ? await shareImage(uri, 'Share your verdict') : false;
    if (!ok) await Share.share({ message: text }).catch(() => {});
    setBusy(false);
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bgBase, paddingTop: insets.top }}>
      <Glows />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 64 }}>
        <IconButton icon="close" label="Close" onPress={() => router.back()} />
        <T v="headline" accessibilityRole="header">Share your verdict</T>
      </View>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        {card ? (
          <View ref={ref} collapsable={false} accessible accessibilityLabel={`Share card: ${card.pct}% Drip. ${line}`}
            style={{ width: cardW, height: cardH, borderRadius: 28 * s, overflow: 'hidden', backgroundColor: '#4A0E1E' }}>
            <Image source={card.photo} contentFit="cover" contentPosition="top" style={{ position: 'absolute', inset: 0 }} />
            <LinearGradient colors={['rgba(36,7,15,0.45)', 'rgba(36,7,15,0)', 'rgba(36,7,15,0)', 'rgba(36,7,15,0.88)']} locations={[0, 0.22, 0.55, 1]}
              style={{ position: 'absolute', inset: 0 }} />
            <View style={{ position: 'absolute', left: 16 * s, top: 16 * s, flexDirection: 'row', alignItems: 'center', gap: 6 * s }}>
              <Image source={require('../../assets/brand/cat-mark-256.png')} style={{ width: 30 * s, height: 24 * s }} />
              <T v="bodyStrong" style={{ color: '#fff', fontSize: 15 * s, lineHeight: 20 * s }}>Drip or Drop</T>
            </View>
            <View style={{ position: 'absolute', left: 16 * s, right: 16 * s, bottom: 18 * s }}>
              <T style={{ fontFamily: fonts.display, fontSize: 46 * s, lineHeight: 50 * s, letterSpacing: -1 * s, color: '#FFD464' }}>
                DRIP <T style={{ fontFamily: fonts.display, fontSize: 46 * s, color: '#FF8A7A' }}>{card.pct}%</T>
              </T>
              <T v="callout" style={{ color: '#fff', fontSize: 14 * s, marginTop: 2 }}>{line}</T>
            </View>
          </View>
        ) : <Skeleton w={cardW} h={cardH} r={28} />}
      </View>

      <View style={{ height: footerH, paddingHorizontal: 24, paddingBottom: Math.max(insets.bottom, 16), justifyContent: 'flex-end', gap: 6 }}>
        <Button label={Platform.OS === 'web' ? 'Share' : 'Share to story'} icon="share" loading={busy} onPress={share} />
        <Button kind="ghost" label="Send as a message" onPress={() => card && Share.share({ message: text }).catch(() => {})} />
      </View>
    </View>
  );
}
