import { LinearGradient } from 'expo-linear-gradient';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Group, ListRow } from '@/components/ListRow';
import { Pressy } from '@/components/Pressy';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { api } from '@/lib';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme/ThemeProvider';

/** SET-01 */
export default function Settings() {
  const { t, pref } = useTheme();
  const router = useRouter();
  const { profile } = useSession();
  return (
    <Screen back title="Settings" scroll>
      <Pressy scaleTo={0.98} onPress={() => router.push('/settings/account')} accessibilityLabel="Edit profile">
        <LinearGradient colors={['#D92D52', '#8E0F30']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={{ borderRadius: 28, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Avatar src={profile?.avatarUrl} size={56} name={profile?.displayName} />
          <View style={{ flex: 1 }}>
            <T v="headline" style={{ color: '#fff' }}>{profile?.displayName ?? 'You'}</T>
            <T v="caption" style={{ color: 'rgba(255,255,255,0.85)' }}>@{profile?.username}</T>
          </View>
          <View style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.16)' }}><T v="callout" style={{ color: '#fff' }}>Edit</T></View>
        </LinearGradient>
      </Pressy>
      <Group label="You">
        <ListRow icon="profile" title="Account" subtitle="Name, photo, sign-in" onPress={() => router.push('/settings/account')} />
        <ListRow icon="lock" title="Privacy & safety" subtitle="Score visibility, blocked people" onPress={() => router.push('/settings/privacy')} />
        <ListRow icon="bell" title="Notifications" subtitle="Results, streaks, the board" onPress={() => router.push('/settings/notifications')} />
      </Group>
      <Group label="App">
        <ListRow icon="settings" title="Appearance" subtitle="Theme" value={pref === 'system' ? 'System' : pref === 'dark' ? 'Dark' : 'Light'} onPress={() => router.push('/settings/appearance')} />
        <ListRow icon="friends" title="Invite friends" subtitle="More voters, faster verdicts" onPress={() => router.push('/settings/invite')} />
        <ListRow icon="chat" title="Help & feedback" subtitle="FAQ, contact, report a bug" onPress={() => router.push('/settings/help')} />
      </Group>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 24 }}>
        <Button kind="secondary" size="m" label="Log out" style={{ flex: 1 }} onPress={async () => { await api.signOut(); router.replace('/welcome'); }} />
        <Button kind="ghost" size="m" danger label="Delete account" style={{ flex: 1 }} onPress={() => router.push('/settings/delete')} />
      </View>
      <T v="caption" c="textSecondary" center style={{ marginTop: 16 }}>
        Drip or Drop {Constants.expoConfig?.version ?? '1.0.0'}{api.mode === 'demo' ? ' · demo mode' : ''}
      </T>
      <View style={{ height: 1, backgroundColor: t.strokeSubtle, opacity: 0 }} />
    </Screen>
  );
}
