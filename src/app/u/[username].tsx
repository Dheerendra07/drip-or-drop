import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Share, useWindowDimensions, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { ListRow } from '@/components/ListRow';
import { Skeleton } from '@/components/Meters';
import { Screen } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { T } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { api } from '@/lib';
import { haptic } from '@/lib/haptics';
import { errorCopy, type PublicProfile } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';

function Stat({ value, label, tone }: { value: string; label: string; tone?: 'textAccent' | 'textGold' }) {
  const { t } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 22, backgroundColor: t.surfaceCard, borderWidth: 1, borderColor: t.strokeSubtle }}>
      <T v="numberM" c={tone ?? 'textPrimary'}>{value}</T>
      <T v="caption" c="textSecondary">{label}</T>
    </View>
  );
}

/** PRO-03: someone else’s profile, with Follow and their best (closed) fits. */
export default function UserProfile() {
  const { t } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const { username } = useLocalSearchParams<{ username: string }>();
  const [p, setP] = useState<PublicProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);

  const fetchProfile = useCallback(() => {
    api.profile(username).then((x) => {
      if (x.isMe) router.replace('/(tabs)/you');
      else setP(x);
    }).catch((e) => setError(errorCopy(e)));
  }, [username, router]);
  useEffect(() => { fetchProfile(); }, [fetchProfile]);
  const retry = () => { setError(null); fetchProfile(); };

  async function toggleFollow() {
    if (!p) return;
    const on = !p.isFollowing;
    haptic.press();
    setP({ ...p, isFollowing: on, followers: p.followers + (on ? 1 : -1) }); // optimistic
    setBusy(true);
    try { await api.setFollow(p.id, on); }
    catch (e) {
      setP((cur) => (cur ? { ...cur, isFollowing: !on, followers: cur.followers + (on ? -1 : 1) } : cur));
      toast({ text: errorCopy(e), tone: 'error' });
    } finally { setBusy(false); }
  }

  async function hide() {
    if (!p) return;
    setMenu(false);
    await api.block(p.id).catch(() => {});
    toast({ text: `You won’t see @${p.username} again`, icon: 'eye', tone: 'drop' });
    router.back();
  }

  const cell = (width - 48 - 12) / 3;
  const more = <IconButton icon="more" label="More options" onPress={() => setMenu(true)} />;

  if (error) {
    return (
      <Screen back>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingBottom: 80 }}>
          <Icon name="profile" size={56} active />
          <T v="title" center>{error}</T>
          <Button kind="secondary" label="Try again" size="m" onPress={retry} />
        </View>
      </Screen>
    );
  }

  const handleLine = p ? [`@${p.username}`, ...p.vibes.slice(0, 2).map((v) => v.toLowerCase()), p.city].filter(Boolean).join(' · ') : '';
  const mutualLine = p?.mutuals.length
    ? `Followed by ${p.mutuals.slice(0, 2).map((m) => m.username).join(' and ')}${p.mutuals.length > 2 ? ` and ${p.mutuals.length - 2} more` : ''}`
    : null;

  return (
    <Screen back scroll right={p ? (
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <IconButton icon="share" label="Share profile" onPress={() => Share.share({ message: `Rate @${p.username}’s fits on Drip or Drop 🔥` }).catch(() => {})} />
        {more}
      </View>
    ) : undefined}>
      {!p ? (
        <View style={{ alignItems: 'center', gap: 12, marginTop: 8 }}>
          <Skeleton w={112} h={112} r={56} /><Skeleton w={180} h={28} /><Skeleton w="100%" h={52} r={26} /><Skeleton w="100%" h={76} r={22} />
        </View>
      ) : (
        <>
          <View style={{ alignItems: 'center' }}>
            <Avatar src={p.avatarUrl} size={112} streak={p.streak || undefined} name={p.displayName ?? p.username} />
            <T v="title" center style={{ marginTop: 14 }} accessibilityRole="header">{p.displayName ?? `@${p.username}`}</T>
            <T v="callout" c="textSecondary" center>{handleLine}</T>
            <T v="caption" c="textSecondary" center style={{ marginTop: 4 }}>
              {p.followers} followers · {p.following} following{p.followsYou ? ' · Follows you' : ''}
            </T>
          </View>

          <Button kind={p.isFollowing ? 'secondary' : 'primary'} label={p.isFollowing ? 'Following' : p.followsYou ? 'Follow back' : 'Follow'}
            icon={p.isFollowing ? 'check' : undefined} loading={busy} style={{ marginTop: 16 }} onPress={toggleFollow} />

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <Stat value={String(p.fits)} label="fits" />
            <Stat value={p.avgPct === null ? '·' : `${p.avgPct}%`} label="avg Drip" tone="textAccent" />
            <Stat value={p.weekRank ? `#${p.weekRank}` : '·'} label="this week" tone="textGold" />
          </View>

          {mutualLine ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 }}>
              <View style={{ flexDirection: 'row' }}>
                {p.mutuals.slice(0, 2).map((m, i) => (
                  <View key={m.username} style={{ marginLeft: i ? -10 : 0 }}><Avatar src={m.avatarUrl} size={28} name={m.username} /></View>
                ))}
              </View>
              <T v="caption" c="textSecondary" style={{ flex: 1 }}>{mutualLine}</T>
            </View>
          ) : null}

          <T v="headline" style={{ marginTop: 22, marginBottom: 12 }}>Best fits</T>
          {p.best.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {p.best.map((b) => (
                <View key={b.id} accessible accessibilityLabel={`${b.caption ?? 'Fit'}${b.pct !== null ? `, ${b.pct}% Drip` : ''}`}>
                  <Image source={b.photoUrl} contentFit="cover" contentPosition="top" style={{ width: cell, height: cell * 1.25, borderRadius: 18, backgroundColor: t.surfaceTrack }} />
                  {b.pct !== null ? (
                    <View style={{ position: 'absolute', left: 6, bottom: 6, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: '#C41E3A' }}>
                      <T v="micro" style={{ color: '#fff' }}>{b.pct}%</T>
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          ) : (
            <View style={{ padding: 20, borderRadius: 24, backgroundColor: t.surfaceCard, borderWidth: 1, borderColor: t.strokeSubtle, alignItems: 'center' }}>
              <T v="callout" c="textSecondary" center>No finished fits yet. Catch their next one live in your feed.</T>
            </View>
          )}
          {p.avgPct === null ? <T v="caption" c="textSecondary" center style={{ marginTop: 12 }}>@{p.username} keeps their scores private.</T> : null}
        </>
      )}

      <Sheet open={menu} onClose={() => setMenu(false)} title={p ? `@${p.username}` : undefined}>
        <View style={{ gap: 10 }}>
          <ListRow icon="close" title={`Hide @${p?.username ?? ''}`} subtitle="Blocks them. You won’t see each other’s fits" onPress={hide} />
        </View>
      </Sheet>
    </Screen>
  );
}
