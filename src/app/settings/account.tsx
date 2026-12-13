import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button, IconButton } from '@/components/Button';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { useToast } from '@/components/Toast';
import { api } from '@/lib';
import { useSession } from '@/lib/session';
import { errorCopy } from '@/lib/types';

/** SET-02 */
export default function Account() {
  const toast = useToast();
  const { profile, refreshProfile } = useSession();
  const [name, setName] = useState(profile?.displayName ?? '');
  const [busy, setBusy] = useState(false);

  async function pick() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.9 });
    if (r.canceled) return;
    try { await api.setAvatar(r.assets[0].uri); await refreshProfile(); toast({ text: 'Photo updated', icon: 'camera', tone: 'drip' }); }
    catch (e) { toast({ text: errorCopy(e), icon: 'close', tone: 'error' }); }
  }
  async function save() {
    setBusy(true);
    try { await api.updateProfile({ displayName: name.trim() }); await refreshProfile(); toast({ text: 'Saved', icon: 'heart', tone: 'drip' }); }
    catch (e) { toast({ text: errorCopy(e), icon: 'close', tone: 'error' }); } finally { setBusy(false); }
  }

  return (
    <Screen back title="Account" scroll footer={<Button label="Save" disabled={!name.trim() || name.trim() === profile?.displayName} loading={busy} onPress={save} />}>
      <View style={{ alignItems: 'center', marginVertical: 16 }}>
        <View>
          <Avatar src={profile?.avatarUrl} size={104} name={profile?.displayName} />
          <View style={{ position: 'absolute', right: -6, bottom: -6 }}><IconButton icon="camera" label="Change photo" solid size={40} onPress={pick} /></View>
        </View>
      </View>
      <View style={{ gap: 16 }}>
        <Field label="Display name" value={name} onChangeText={setName} maxLength={40} />
        <Field label="Username" value={`@${profile?.username ?? ''}`} editable={false} helper="Usernames can’t be changed yet." />
      </View>
    </Screen>
  );
}
