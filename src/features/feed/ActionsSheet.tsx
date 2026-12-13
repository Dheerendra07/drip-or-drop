import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Toggle } from '@/components/Controls';
import { Icon } from '@/components/Icon';
import { ListRow } from '@/components/ListRow';
import { Sheet } from '@/components/Sheet';
import { T } from '@/components/Text';
import { api } from '@/lib';
import { haptic } from '@/lib/haptics';
import type { FeedFit, ReportReason } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';

const REASONS: { key: ReportReason; label: string }[] = [
  { key: 'nudity', label: 'Nudity or sexual content' },
  { key: 'minor', label: 'Looks under 18' },
  { key: 'hate', label: 'Hate or harassment' },
  { key: 'not_me', label: 'Uses my photo' },
  { key: 'spam', label: 'Spam or ad' },
  { key: 'other', label: 'Something else' },
];

/** VOTE-08 card actions → report flow → SYS-04 report sent. */
export function ActionsSheet({ fit, onClose, onRemove }: { fit: FeedFit | null; onClose: () => void; onRemove: (f: FeedFit) => void }) {
  const { t } = useTheme();
  const router = useRouter();
  const [step, setStep] = useState<'menu' | 'report' | 'sent'>('menu');
  const [block, setBlock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<FeedFit | null>(fit);
  if (fit && fit !== last) { setLast(fit); setStep('menu'); setBlock(true); }
  const f = fit ?? last;
  if (!f) return null;

  async function report(reason: ReportReason) {
    setBusy(true);
    try { await api.report(f!.id, reason, block); haptic.reward(); onRemove(f!); setStep('sent'); }
    catch { haptic.error(); } finally { setBusy(false); }
  }

  return (
    <Sheet open={!!fit} onClose={onClose} title={step === 'menu' ? 'This fit' : step === 'report' ? 'Why are you reporting it?' : undefined}>
      {step === 'menu' ? (
        <View style={{ gap: 10 }}>
          <ListRow icon="profile" title={`View @${f.username}`} subtitle="Their best fits and streak"
            onPress={() => { onClose(); router.push({ pathname: '/u/[username]', params: { username: f.username } }); }} />
          <ListRow icon="eye" title="Not interested" subtitle="Skip it without voting" onPress={() => { onRemove(f); onClose(); }} />
          <ListRow icon="close" title={`Hide @${f.username}`} subtitle="You won’t see their fits again" tint={t.surfaceTrack}
            onPress={async () => { await api.block(f.userId).catch(() => {}); onRemove(f); onClose(); }} />
          <ListRow icon="lock" title="Report" subtitle="Nudity, hate, spam or someone under 18" tint={t.accentDropSoft} onPress={() => setStep('report')} />
        </View>
      ) : step === 'report' ? (
        <View style={{ gap: 8 }}>
          {REASONS.map((r) => <ListRow key={r.key} title={r.label} onPress={busy ? undefined : () => report(r.key)} />)}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: t.surfaceField, marginTop: 6 }}>
            <View style={{ flex: 1 }}>
              <T v="bodyStrong">Also hide @{f.username}</T>
              <T v="caption" c="textSecondary">You won’t see their fits again</T>
            </View>
            <Toggle value={block} onChange={setBlock} label={`Also hide ${f.username}`} />
          </View>
        </View>
      ) : (
        <View style={{ alignItems: 'center', paddingTop: 8 }}>
          <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: t.stateSuccess, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="check" size={40} color={t.textOnSuccess} />
          </View>
          <T v="title" center style={{ marginTop: 16 }} accessibilityRole="header">Thanks, we’ll take a look</T>
          <T v="body" c="textSecondary" center style={{ marginTop: 6 }}>Your report is anonymous. They won’t know it was you.</T>
          <View style={{ alignSelf: 'stretch', marginTop: 18, padding: 16, borderRadius: 24, backgroundColor: t.surfaceCard, borderWidth: 1, borderColor: t.strokeSubtle, gap: 12 }}>
            {[['Received', 'Just now', 2], ['Reviewed by a person', 'Usually within 24 h', 1], ['Outcome sent to you', 'In the app', 0]].map(([a, b, st]) => (
              <View key={a as string} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center',
                  backgroundColor: st === 2 ? t.stateSuccess : st === 1 ? t.accentGoldSoft : 'transparent', borderWidth: st === 0 ? 2 : st === 1 ? 2 : 0, borderColor: st === 1 ? t.brandTimer : t.strokeTrack }}>
                  {st === 2 ? <Icon name="check" size={14} color={t.textOnSuccess} /> : null}
                </View>
                <View><T v="bodyStrong" c={st === 0 ? 'textSecondary' : 'textPrimary'}>{a}</T><T v="caption" c="textSecondary">{b}</T></View>
              </View>
            ))}
          </View>
          <Button label="Back to voting" style={{ alignSelf: 'stretch', marginTop: 18 }} onPress={onClose} />
        </View>
      )}
    </Sheet>
  );
}
