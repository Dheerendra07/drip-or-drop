import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { Pressy } from '@/components/Pressy';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { api } from '@/lib';
import type { AuthChannel } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { errorCopy } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

/** AUTH-03: 6-digit code with auto-submit and resend timer. */
export default function Verify() {
  const { t } = useTheme();
  const router = useRouter();
  const { refreshProfile } = useSession();
  const { kind, to } = useLocalSearchParams<{ kind: 'email' | 'phone'; to: string }>();
  const channel: AuthChannel = kind === 'phone' ? { kind: 'phone', phone: to } : { kind: 'email', email: to };
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(30);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => { const id = setInterval(() => setWait((w) => Math.max(0, w - 1)), 1000); return () => clearInterval(id); }, []);

  async function submit(c = code) {
    if (c.length !== 6 || busy) return;
    setBusy(true); setError(null);
    try {
      await api.verifyCode(channel, c);
      await refreshProfile();
      haptic.reward();
      router.replace('/');
    } catch (e) {
      haptic.error(); setError((e as Error).message?.includes('6-digit') ? 'Enter the 6-digit code' : 'That code didn’t work. Check it and try again.'); setCode('');
    } finally { setBusy(false); }
  }

  async function resend() {
    try { await api.sendCode(channel); setWait(30); } catch (e) { setError(errorCopy(e)); }
  }

  return (
    <Screen back footer={<Button label="Verify" disabled={code.length !== 6} loading={busy} onPress={() => submit()} />}>
      <T v="displayL" style={{ marginTop: 12 }} accessibilityRole="header">Enter the code</T>
      <T v="body" c="textSecondary" style={{ marginTop: 8 }}>Sent to {to}</T>
      <Pressable onPress={() => input.current?.focus()} style={{ flexDirection: 'row', gap: 10, marginTop: 28 }} accessibilityLabel="Verification code">
        {Array.from({ length: 6 }).map((_, i) => {
          const focus = i === code.length;
          return (
            <View key={i} style={{ flex: 1, height: 60, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surfaceField,
              borderWidth: 1.5, borderColor: error ? t.stateError : focus ? t.brandDrip : t.strokeSubtle }}>
              <T v="numberM">{code[i] ?? ''}</T>
            </View>
          );
        })}
      </Pressable>
      <TextInput ref={input} value={code} autoFocus maxLength={6} keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code"
        onChangeText={(v) => { const c = v.replace(/\D/g, '').slice(0, 6); setCode(c); setError(null); if (c.length === 6) submit(c); }}
        style={{ position: 'absolute', opacity: 0, height: 1, width: 1, fontFamily: fonts.mono }} />
      {error ? <T v="caption" style={{ color: t.stateError, marginTop: 12 }} accessibilityLiveRegion="polite">{error}</T> : null}
      <View style={{ flexDirection: 'row', marginTop: 20 }}>
        {wait > 0 ? <T v="callout" c="textSecondary">Resend code in 0:{String(wait).padStart(2, '0')}</T>
          : <Pressy onPress={resend}><T v="callout" c="textAccent">Resend code</T></Pressy>}
      </View>
      {api.mode === 'demo' ? <T v="caption" c="textGold" style={{ marginTop: 12 }}>Demo mode: type any 6 digits.</T> : null}
    </Screen>
  );
}
