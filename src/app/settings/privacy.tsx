import { View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Group, ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { api } from '@/lib';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme/ThemeProvider';

const RULES = [
  'Just you in the photo. No other people, especially anyone under 18.',
  'No nudity or sexual content.',
  'No hate, harassment or body-shaming in names or captions.',
  'Only photos you took or that show you.',
];

/** SET-03 */
export default function Privacy() {
  const { t } = useTheme();
  const { profile, setProfile } = useSession();
  const set = async (patch: { showScore: boolean }) => {
    if (profile) setProfile({ ...profile, ...patch });
    await api.updateProfile(patch).catch(() => {});
  };
  return (
    <Screen back title="Privacy & safety" scroll>
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center', padding: 16, borderRadius: 24, backgroundColor: t.surfaceCard, borderWidth: 1, borderColor: t.strokeSubtle }}>
        <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: t.accentDropSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="lock" size={26} active /></View>
        <View style={{ flex: 1 }}>
          <T v="bodyStrong">You’re in control</T>
          <T v="caption" c="textSecondary">Votes are anonymous. Only you see the full split on your fits.</T>
        </View>
      </View>
      <Group label="Your fits">
        <ListRow icon="leaderboard" title="Show my scores" subtitle="Your best fits can rank in Top fits, and your Drip % shows on your profile" toggle={profile?.showScore ?? true} onToggle={(v) => set({ showScore: v })} />
      </Group>
      <Group label="Community rules">
        <View style={{ padding: 16, borderRadius: 22, backgroundColor: t.surfaceCard, borderWidth: 1, borderColor: t.strokeSubtle, gap: 10 }}>
          {RULES.map((r, i) => (
            <View key={r} style={{ flexDirection: 'row', gap: 10 }}>
              <T v="numberS" c="textAccent" style={{ width: 16, marginTop: 1 }}>{i + 1}</T>
              <T v="callout" style={{ flex: 1 }}>{r}</T>
            </View>
          ))}
          <T v="caption" c="textSecondary">Fits reported by several people are hidden until a person reviews them. Breaking the rules pauses uploads for 48 hours.</T>
        </View>
      </Group>
      <Group label="Blocking">
        <T v="callout" c="textSecondary">Tap any card in the feed and choose “Hide” to block someone. They won’t see your fits and you won’t see theirs.</T>
      </Group>
    </Screen>
  );
}
