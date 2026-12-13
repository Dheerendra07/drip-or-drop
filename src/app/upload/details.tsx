import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip, Segmented } from '@/components/Controls';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { api } from '@/lib';
import { OCCASIONS, VIBES } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { ApiError, errorCopy } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';

/** UP-05/06: caption, occasion, tags, audience → go live. */
export default function UploadDetails() {
  const { t } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const { uri } = useLocalSearchParams<{ uri: string }>();
  const [caption, setCaption] = useState('');
  const [occasion, setOccasion] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [audience, setAudience] = useState<'everyone' | 'nearby'>('everyone');
  const [busy, setBusy] = useState(false);

  const toggleTag = (v: string) => setTags((p) => (p.includes(v) ? p.filter((x) => x !== v) : p.length >= 3 ? p : [...p, v]));

  async function goLive() {
    setBusy(true);
    try {
      const fit = await api.createFit({ imageUri: uri, caption: caption.trim(), occasion, tags, audience });
      haptic.reward();
      router.replace({ pathname: '/live/[id]', params: { id: fit.id, until: String(fit.liveUntil), photo: uri } });
    } catch (e) {
      haptic.error();
      const code = e instanceof ApiError ? e.code : '';
      if (code === 'uploads_paused') { router.replace('/restricted'); return; }
      // future server-side photo checks answer with rejected_<reason> (see README)
      if (code.startsWith('rejected_')) { router.replace({ pathname: '/rejected', params: { reason: code.slice('rejected_'.length) } }); return; }
      toast({ text: errorCopy(e), icon: 'close', tone: 'error' });
    } finally { setBusy(false); }
  }

  return (
    <Screen back title="Details" scroll footer={<Button label="Go live · 30s" icon="timer" loading={busy} onPress={goLive} />}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'position' : undefined} keyboardVerticalOffset={-120}>
        <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start' }}>
          <Image source={uri} contentFit="cover" style={{ width: 112, height: 140, borderRadius: 20, backgroundColor: t.surfaceTrack }} accessibilityLabel="Your photo" />
          <View style={{ flex: 1 }}>
            <Field label="Caption" value={caption} onChangeText={setCaption} placeholder="Sunday brunch fit" maxLength={80} returnKeyType="done"
              helper={`${caption.length}/80 · optional`} />
          </View>
        </View>
        <T v="micro" c="textSecondary" style={{ marginTop: 22, marginBottom: 10 }}>OCCASION</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {OCCASIONS.map((o) => <Chip key={o} label={o} selected={occasion === o} onPress={() => setOccasion(occasion === o ? null : o)} />)}
        </View>
        <T v="micro" c="textSecondary" style={{ marginTop: 22, marginBottom: 10 }}>VIBE · UP TO 3</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {VIBES.map((v) => <Chip key={v} label={v} selected={tags.includes(v)} onPress={() => toggleTag(v)} />)}
        </View>
        <T v="micro" c="textSecondary" style={{ marginTop: 22, marginBottom: 10 }}>WHO VOTES</T>
        <Segmented options={[{ key: 'everyone', label: 'Everyone' }, { key: 'nearby', label: 'Nearby' }] as const} value={audience} onChange={setAudience} />
        <View style={{ marginTop: 18, padding: 14, borderRadius: 20, backgroundColor: t.accentGoldSoft, gap: 2 }}>
          <T v="bodyStrong">Uses 1 upload</T>
          <T v="caption" c="textSecondary">Votes are anonymous. Only you see the full split.</T>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
