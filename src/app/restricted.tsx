import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { Button, IconButton } from '@/components/Button';
import { Field } from '@/components/Field';
import { Icon, type AnyIcon } from '@/components/Icon';
import { Skeleton } from '@/components/Meters';
import { Screen } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { T } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { api } from '@/lib';
import { hms, reasonCopy } from '@/lib/moderation';
import { errorCopy, type Restriction } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';

const WINDOW_MS = 48 * 3600e3; // app_config.restriction_hours default; only used to draw the ring

function demoRestriction(): Restriction {
  return { until: Date.now() + WINDOW_MS - 48_000, reason: 'multiple_people', fitId: 'demo-removed', photoUrl: require('../../assets/demo/mei.jpg'), appealed: false };
}

function Ring({ left, size = 200 }: { left: number; size?: number }) {
  const { t } = useTheme();
  const r = (size - 14) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, left / WINDOW_MS));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Defs>
          <LinearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFD464" /><Stop offset="1" stopColor="#FF5E5E" />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={t.surfaceTrack} strokeWidth={10} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="url(#ring)" strokeWidth={10} fill="none" strokeLinecap="round"
          strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - p)} />
      </Svg>
      <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: t.accentGoldSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="lock" size={28} active />
      </View>
      <T v="numberM" style={{ marginTop: 8 }}>{hms(left)}</T>
      <T v="micro" c="textSecondary">UNTIL UPLOADS RETURN</T>
    </View>
  );
}

function Pill({ icon, label }: { icon: AnyIcon; label: string }) {
  const { t } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: t.accentDripSoft }}>
      <Icon name={icon} size={14} active /><T v="caption">{label}</T>
    </View>
  );
}

/** SYS-05: uploads paused after a confirmed takedown. Voting, streaks and ranks keep working. */
export default function Restricted() {
  const { t } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const preview = useLocalSearchParams<{ preview?: string }>().preview === '1' && api.mode === 'demo';
  const [r, setR] = useState<Restriction | null | undefined>(() => (preview ? demoRestriction() : undefined));
  const [now, setNow] = useState(() => Date.now());
  const [appealOpen, setAppealOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!preview) api.restriction().then(setR).catch(() => setR(null));
  }, [preview]);
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));
  const left = r ? Math.max(0, r.until - now) : 0;
  const over = r !== undefined && (!r || left === 0);
  const copy = reasonCopy(r?.reason);
  const hours = Math.max(1, Math.ceil(left / 3600e3));

  async function sendAppeal() {
    setSending(true);
    try {
      await api.appeal(message.trim() || undefined);
      setR((x) => (x ? { ...x, appealed: true } : x));
      setAppealOpen(false);
      toast({ text: 'Appeal sent. A person will review it', icon: 'check', tone: 'gold' });
    } catch (e) {
      toast({ text: errorCopy(e), tone: 'error' });
    } finally { setSending(false); }
  }

  if (over) {
    return (
      <Screen footer={<Button label="Drop a fit" icon="camera" onPress={() => router.replace('/create')} />}>
        <View style={{ alignItems: 'flex-start', marginTop: 6, marginLeft: -8 }}><IconButton icon="close" label="Close" onPress={close} /></View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingBottom: 40 }}>
          <Icon name="camera" size={64} active />
          <T v="displayL" center accessibilityRole="header">Uploads are back on</T>
          <T v="body" c="textSecondary" center>Thanks for keeping Drip or Drop fun for everyone.</T>
        </View>
      </Screen>
    );
  }

  return (
    <Screen scroll footer={
      <View style={{ gap: 8 }}>
        <Button kind="secondary" label={r?.appealed ? 'Appeal sent' : 'Appeal this decision'} icon={r?.appealed ? 'check' : undefined}
          onPress={r && !r.appealed ? () => setAppealOpen(true) : undefined} />
        <Button label="Keep voting" onPress={() => router.replace('/(tabs)')} />
      </View>
    }>
      <View style={{ alignItems: 'flex-start', marginTop: 6, marginLeft: -8 }}><IconButton icon="close" label="Close" onPress={close} /></View>
      {r === undefined ? (
        <View style={{ alignItems: 'center', gap: 16 }}><Skeleton w={200} h={200} r={100} /><Skeleton w={260} h={40} /><Skeleton w="100%" h={120} r={24} /></View>
      ) : r ? (
        <>
          <View style={{ alignItems: 'center' }} accessible accessibilityLabel={`Uploads return in ${hms(left).replace(/:/g, ' ')}`}>
            <Ring left={left} />
          </View>
          <T v="displayL" center style={{ marginTop: 20 }} accessibilityRole="header">Uploads paused for {hours} h</T>
          <T v="body" c="textSecondary" center style={{ marginTop: 8 }}>
            One of your fits broke a community rule. You can still vote, keep your streak and climb the board.
          </T>
          <View style={{ marginTop: 20, padding: 14, borderRadius: 24, backgroundColor: t.surfaceCard, borderWidth: 1, borderColor: t.strokeSubtle, gap: 12 }}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              {r.photoUrl ? <Image source={r.photoUrl} blurRadius={14} contentFit="cover" style={{ width: 56, height: 70, borderRadius: 12 }} /> : null}
              <View style={{ flex: 1 }}>
                <T v="micro" c="textGold">REASON</T>
                <T v="bodyStrong">{copy.title}</T>
                <T v="caption" c="textSecondary">{copy.rule}</T>
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <Pill icon="heart" label="Voting on" /><Pill icon="streak" label="Streak safe" /><Pill icon="crown" label="Rank kept" />
            </View>
          </View>
          {r.appealed ? <T v="caption" c="textSecondary" center style={{ marginTop: 12 }}>Your appeal is with our team. We’ll tell you in the app if it changes anything.</T> : null}
        </>
      ) : null}

      <Sheet open={appealOpen} onClose={() => setAppealOpen(false)} title="Appeal this decision">
        <View style={{ gap: 14 }}>
          <T v="callout" c="textSecondary">A person on our team will look at the fit again. If we got it wrong, uploads come back straight away.</T>
          <Field label="Anything we should know? (optional)" value={message} onChangeText={setMessage} maxLength={500}
            placeholder="e.g. That’s a mirror, it’s just me" returnKeyType="done" />
          <Button label="Send appeal" loading={sending} onPress={sendAppeal} />
        </View>
      </Sheet>
    </Screen>
  );
}
