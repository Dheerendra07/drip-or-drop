import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { springs } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';

import { Icon, type AnyIcon } from './Icon';
import { T } from './Text';

type Tone = 'drip' | 'drop' | 'gold' | 'error';
interface Msg { text: string; icon?: AnyIcon; tone?: Tone }
const Ctx = createContext<(m: Msg) => void>(() => {});

/** Spring toast from the top (k320 c24), auto-dismiss after 1.5 s. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useTheme();
  const insets = useSafeAreaInsets();
  const [msg, setMsg] = useState<Msg | null>(null);
  const y = useSharedValue(-160);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((m: Msg) => {
    setMsg(m);
    y.set(withSpring(0, springs.toast));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { y.set(withDelay(0, withSpring(-160, springs.toast))); }, 1700);
  }, [y]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const tint = { drip: t.accentDripSoft, drop: t.accentDropSoft, gold: t.accentGoldSoft, error: t.accentDripSoft }[msg?.tone ?? 'drip'];

  return (
    <Ctx.Provider value={show}>
      {children}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: insets.top + 8, left: 0, right: 0, alignItems: 'center' }, style]}>
        {msg ? (
          <View accessibilityLiveRegion="polite" accessibilityRole="alert"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 8, paddingRight: 16, paddingVertical: 8, borderRadius: 999,
              backgroundColor: t.surfaceSheet, borderWidth: 1, borderColor: t.glassStroke, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 10 }, elevation: 8 }}>
            {msg.icon ? <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}><Icon name={msg.icon} size={20} active /></View> : null}
            <T v="callout">{msg.text}</T>
          </View>
        ) : null}
      </Animated.View>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
