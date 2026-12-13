import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Controls';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { tutorialStore } from '@/features/feed/Tutorial';
import { profileDraft } from '@/features/setup/draft';
import { api } from '@/lib';
import { VIBES } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { errorCopy } from '@/lib/types';

/** PROF-02: pick at least 3 vibes, then finish onboarding (server re-checks the 18+ gate). */
export default function SetupVibes() {
  const router = useRouter();
  const toast = useToast();
  const { setProfile } = useSession();
  const [draft] = useState(profileDraft.get);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const toggle = (v: string) => setPicked((p) => (p.includes(v) ? p.filter((x) => x !== v) : [...p, v]));

  // opened directly (e.g. a reload on web): step 1's answers are gone, so start there
  if (!draft) return <Redirect href="/setup/profile" />;
  const { name, username, birthdate, avatar } = draft;

  async function finish() {
    setBusy(true);
    try {
      let p = await api.completeProfile({ username, displayName: name, birthdate, vibes: picked });
      if (avatar) { const url = await api.setAvatar(avatar).catch(() => null); if (url) p = { ...p, avatarUrl: url }; }
      profileDraft.clear();
      setProfile(p);
      haptic.reward();
      await tutorialStore.start();
      router.replace('/setup/camera');
    } catch (e) {
      haptic.error();
      toast({ text: errorCopy(e), icon: 'close', tone: 'error' });
      if ((e as Error).message?.includes('username')) router.back();
    } finally { setBusy(false); }
  }

  return (
    <Screen back title="" scroll footer={
      <View style={{ gap: 10 }}>
        <T v="callout" c={picked.length >= 3 ? 'textAccent' : 'textSecondary'} center>{picked.length >= 3 ? `${picked.length} picked · nice taste` : `Pick ${3 - picked.length} more`}</T>
        <Button label="Start voting" disabled={picked.length < 3} loading={busy} onPress={finish} />
      </View>
    }>
      <T v="micro" c="textSecondary">STEP 2 OF 2</T>
      <T v="displayL" style={{ marginTop: 6 }} accessibilityRole="header">Pick your vibe</T>
      <T v="body" c="textSecondary" style={{ marginTop: 8, marginBottom: 22 }}>Choose at least 3. We’ll show you fits you’ll actually rate.</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {VIBES.map((v) => <Chip key={v} label={v} selected={picked.includes(v)} onPress={() => toggle(v)} />)}
      </View>
    </Screen>
  );
}
