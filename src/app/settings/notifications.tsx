import { DEFAULT_NOTIFY } from '@/lib/api';
import { Group, ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { api } from '@/lib';
import { useSession } from '@/lib/session';
import type { NotifyPrefs } from '@/lib/types';

const ROWS: { key: keyof NotifyPrefs; title: string; sub: string; icon: 'heat' | 'friends' | 'crown' | 'streak' | 'timer' }[] = [
  { key: 'results', title: 'My results are ready', sub: 'The moment your 30 s ends', icon: 'heat' },
  { key: 'friends', title: 'Friends vote on my fit', sub: 'Batched, max 3 a day', icon: 'friends' },
  { key: 'board', title: 'I move on the board', sub: 'Top 10 and Fit of the Day', icon: 'crown' },
  { key: 'streak', title: 'My streak is at risk', sub: 'Once, at 8 pm', icon: 'streak' },
  { key: 'weekly', title: 'Weekly recap', sub: 'Sunday mornings', icon: 'timer' },
];

/** SET-04 */
export default function Notifications() {
  const { profile, setProfile } = useSession();
  const prefs = profile?.notify ?? DEFAULT_NOTIFY;
  const set = (k: keyof NotifyPrefs, v: boolean) => {
    const notify = { ...prefs, [k]: v };
    if (profile) setProfile({ ...profile, notify });
    api.updateProfile({ notify }).catch(() => {});
  };
  return (
    <Screen back title="Notifications" scroll>
      <Group label="Tell me when">
        {ROWS.map((r) => <ListRow key={r.key} icon={r.icon} title={r.title} subtitle={r.sub} toggle={prefs[r.key]} onToggle={(v) => set(r.key, v)} />)}
      </Group>
      <T v="caption" c="textSecondary" style={{ marginTop: 16 }}>Your phone’s notification settings always win. You can turn everything off there too.</T>
    </Screen>
  );
}
