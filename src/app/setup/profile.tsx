import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button, IconButton } from '@/components/Button';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { profileDraft } from '@/features/setup/draft';
import { api } from '@/lib';
import { useSession } from '@/lib/session';
import { ageFrom } from '@/lib/age';
import { useTheme } from '@/theme/ThemeProvider';

const USER = /^[a-z0-9._]{3,20}$/;

/** PROF-01: avatar, name, username (live availability), birthday (18+). */
export default function SetupProfile() {
  const { t } = useTheme();
  const router = useRouter();
  const { profile } = useSession();
  const [avatar, setAvatar] = useState<string | null>(null);
  const [name, setName] = useState(profile?.displayName ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [check, setCheck] = useState<{ u: string; taken: boolean } | null>(null);
  const [dob, setDob] = useState({ d: '', m: '', y: '' });

  const u = username.trim().toLowerCase();
  useEffect(() => {
    if (!USER.test(u)) return;
    const id = setTimeout(() => api.usernameAvailable(u).then((ok) => setCheck({ u, taken: !ok })).catch(() => {}), 350);
    return () => clearTimeout(id);
  }, [u]);
  const taken = check && check.u === u ? check.taken : null;

  const age = ageFrom(dob.d, dob.m, dob.y);
  const dobDone = dob.y.length === 4;
  const ageError = dobDone && age === null ? 'That date doesn’t look right' : dobDone && age !== null && age < 18 ? 'Drip or Drop is for people 18 and over.' : null;
  const userError = u && !USER.test(u) ? '3–20 characters: letters, numbers, dots and underscores' : taken ? 'That username is taken' : null;
  const ready = name.trim().length > 0 && USER.test(u) && taken === false && age !== null && age >= 18;

  async function pick() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.9 });
    if (!r.canceled) setAvatar(r.assets[0].uri);
  }

  const suggestions = name.trim() ? [`${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '.')}.fits`, `${name.trim().toLowerCase().split(' ')[0].replace(/[^a-z0-9]/g, '')}.wears`] : [];

  return (
    <Screen back={async () => { await api.signOut(); router.replace('/welcome'); }} title="" scroll
      footer={<Button label="Continue" disabled={!ready} onPress={() => {
        profileDraft.set({ name: name.trim(), username: u, birthdate: `${dob.y}-${dob.m.padStart(2, '0')}-${dob.d.padStart(2, '0')}`, avatar });
        router.push('/setup/vibes');
      }} />}>
      <T v="micro" c="textSecondary">STEP 1 OF 2</T>
      <T v="displayL" style={{ marginTop: 6 }} accessibilityRole="header">Make it yours</T>
      <T v="body" c="textSecondary" style={{ marginTop: 8 }}>Pick a name people will hype in the comments.</T>
      <View style={{ alignItems: 'center', marginVertical: 22 }}>
        <View>
          <Avatar src={avatar} size={104} name={name || '?'} />
          <View style={{ position: 'absolute', right: -6, bottom: -6 }}><IconButton icon="camera" label="Choose a profile photo" solid size={40} onPress={pick} /></View>
        </View>
      </View>
      <View style={{ gap: 16 }}>
        <Field label="Display name" value={name} onChangeText={setName} placeholder="Aarav Mehta" maxLength={40} autoComplete="name" />
        <Field label="Username" value={username} onChangeText={(v) => setUsername(v.replace(/\s/g, ''))} placeholder="aarav.fits" autoCapitalize="none" autoCorrect={false} maxLength={20}
          error={userError} helper={taken === false ? '✓ Available' : 'Letters, numbers and dots'} />
        {suggestions.length && !u ? (
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {suggestions.map((s) => <T key={s} v="callout" c="textAccent" onPress={() => setUsername(s)} style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: t.accentDripSoft, overflow: 'hidden' }}>{s}</T>)}
          </View>
        ) : null}
        <View style={{ gap: 6 }}>
          <T v="micro" c="textSecondary">BIRTHDAY</T>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Field value={dob.d} onChangeText={(v) => setDob({ ...dob, d: v.replace(/\D/g, '').slice(0, 2) })} placeholder="DD" keyboardType="number-pad" accessibilityLabel="Day" /></View>
            <View style={{ flex: 1 }}><Field value={dob.m} onChangeText={(v) => setDob({ ...dob, m: v.replace(/\D/g, '').slice(0, 2) })} placeholder="MM" keyboardType="number-pad" accessibilityLabel="Month" /></View>
            <View style={{ flex: 1.4 }}><Field value={dob.y} onChangeText={(v) => setDob({ ...dob, y: v.replace(/\D/g, '').slice(0, 4) })} placeholder="YYYY" keyboardType="number-pad" accessibilityLabel="Year" /></View>
          </View>
          <T v="caption" style={{ color: ageError ? t.stateError : t.textSecondary }}>{ageError ?? 'You must be 18+. We never show your birthday.'}</T>
        </View>
      </View>
    </Screen>
  );
}
