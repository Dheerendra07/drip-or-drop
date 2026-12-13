import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { api } from '@/lib';
import { haptic } from '@/lib/haptics';
import { errorCopy } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';

/** SET-07: type DELETE; account hidden now, erased after 30 days. */
export default function DeleteAccount() {
  const { t } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const ok = text === 'DELETE';
  return (
    <Screen back title="Delete account" scroll footer={
      <View style={{ gap: 10 }}>
        <Button kind="secondary" label="Keep my account" onPress={() => router.back()} />
        <Button danger label="Delete forever" disabled={!ok} loading={busy} onPress={async () => {
          setBusy(true);
          try { await api.requestDeletion(); haptic.reward(); router.replace('/welcome'); }
          catch (e) { toast({ text: errorCopy(e), icon: 'close', tone: 'error' }); } finally { setBusy(false); }
        }} />
      </View>
    }>
      <T v="displayL" style={{ marginTop: 8 }}>We’ll miss your fits</T>
      <T v="body" c="textSecondary" style={{ marginTop: 8 }}>Your profile disappears right away. After 30 days everything is erased for good. Sign back in before then to undo it.</T>
      <View style={{ marginTop: 18, padding: 16, borderRadius: 24, backgroundColor: t.surfaceCard, borderWidth: 1, borderColor: t.strokeSubtle, gap: 12 }}>
        <T v="micro" style={{ color: t.stateError }}>YOU’LL LOSE</T>
        {[['outfit', 'All your fits and verdicts'], ['streak', 'Your streak'], ['crown', 'Your place on the board']].map(([i, l]) => (
          <View key={l} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Icon name={i as 'outfit'} size={22} /><T v="callout">{l}</T></View>
        ))}
      </View>
      <View style={{ marginTop: 18 }}>
        <Field label="Type DELETE to confirm" value={text} onChangeText={setText} autoCapitalize="characters" autoCorrect={false}
          error={text && !ok && text.length >= 6 ? 'Type DELETE in capitals' : null} />
      </View>
    </Screen>
  );
}
