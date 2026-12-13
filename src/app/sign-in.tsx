import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { Button } from '@/components/Button';
import { Segmented } from '@/components/Controls';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { api } from '@/lib';
import { haptic } from '@/lib/haptics';
import { errorCopy } from '@/lib/types';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** AUTH-01/02: email or phone, plus Apple/Google. */
export default function SignIn() {
  const router = useRouter();
  const [kind, setKind] = useState<'email' | 'phone'>('email');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const normalized = kind === 'phone' ? `+91${value.replace(/\D/g, '').replace(/^91/, '')}` : value.trim().toLowerCase();
  const valid = kind === 'email' ? EMAIL.test(normalized) : normalized.replace(/\D/g, '').length >= 12;

  async function send() {
    setBusy('code'); setError(null);
    try {
      await api.sendCode(kind === 'email' ? { kind, email: normalized } : { kind, phone: normalized });
      router.push({ pathname: '/verify', params: { kind, to: normalized } });
    } catch (e) { haptic.error(); setError(errorCopy(e)); } finally { setBusy(null); }
  }
  async function provider(p: 'apple' | 'google') {
    setBusy(p); setError(null);
    try { await api.signInWithProvider(p); router.replace('/'); }
    catch (e) { if ((e as Error).message !== 'cancelled') setError(errorCopy(e)); } finally { setBusy(null); }
  }

  return (
    <Screen back scroll>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'position' : undefined}>
        <View style={{ height: 190, marginTop: 4 }}>
          {[['kofi', -9, 10, 30], ['mei', 8, 190, 22], ['zoya', -1, 98, 0]].map(([w, r, x, y]) => (
            <Image key={w as string} contentFit="cover" source={{ kofi: require('../../assets/demo/kofi.jpg'), mei: require('../../assets/demo/mei.jpg'), zoya: require('../../assets/demo/zoya.jpg') }[w as 'kofi']}
              style={{ position: 'absolute', left: x as number, top: y as number, width: 120, height: 160, borderRadius: 22, transform: [{ rotate: `${r}deg` }] }} />
          ))}
        </View>
        <T v="displayL" style={{ marginTop: 20 }} accessibilityRole="header">Let’s get you voting</T>
        <T v="body" c="textSecondary" style={{ marginTop: 8, marginBottom: 20 }}>Make an account in about 20 seconds.</T>

        <View style={{ gap: 12 }}>
          {Platform.OS === 'ios' ? <Button kind="secondary" label="Continue with Apple" loading={busy === 'apple'} onPress={() => provider('apple')} /> : null}
          <Button kind="secondary" label="Continue with Google" loading={busy === 'google'} onPress={() => provider('google')} />
          {Platform.OS !== 'ios' ? <Button kind="secondary" label="Continue with Apple" loading={busy === 'apple'} onPress={() => provider('apple')} /> : null}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 20 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: 'rgba(128,128,128,0.25)' }} /><T v="caption" c="textSecondary">or</T><View style={{ flex: 1, height: 1, backgroundColor: 'rgba(128,128,128,0.25)' }} />
        </View>

        <Segmented options={[{ key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone' }] as const} value={kind} onChange={(k) => { setKind(k); setValue(''); setError(null); }} />
        <View style={{ marginTop: 14 }}>
          {kind === 'email'
            ? <Field label="Email" value={value} onChangeText={setValue} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" error={error} returnKeyType="send" onSubmitEditing={() => valid && send()} />
            : <Field label="Phone" prefix="+91" value={value} onChangeText={setValue} placeholder="98765 43210" keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" error={error} helper="We’ll text you a 6-digit code." />}
        </View>
        <Button label="Send code" style={{ marginTop: 18 }} disabled={!valid} loading={busy === 'code'} onPress={send} />
        <T v="caption" c="textSecondary" center style={{ marginTop: 16 }}>By continuing you agree to the Terms and Privacy Policy. You must be 18 or older.</T>
        {api.mode === 'demo' ? <T v="caption" c="textGold" center style={{ marginTop: 8 }}>Demo mode · no account needed, any code works</T> : null}
      </KeyboardAvoidingView>
    </Screen>
  );
}
