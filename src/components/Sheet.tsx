import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { springs } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';

import { T } from './Text';

/** Bottom sheet: scrim fades, sheet rises on the sheet spring (k260 c22), closes on k460 c36. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  const { t } = useTheme();
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(open);
  const p = useSharedValue(0);

  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (open) { p.set(withSpring(1, springs.sheetOpen)); }
    else if (mounted) p.set(withSpring(0, springs.sheetClose, (done) => { if (done) scheduleOnRN(setMounted, false); }));
  }, [open, mounted, p]);

  const scrim = useAnimatedStyle(() => ({ opacity: withTiming(Math.min(1, p.value)) }));
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.value) * 520 }] }));
  if (!mounted) return null;
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: t.overlayScrim }, scrim]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      </Animated.View>
      <Animated.View accessibilityViewIsModal style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: t.surfaceSheet,
        borderTopLeftRadius: 34, borderTopRightRadius: 34, borderWidth: 1, borderColor: t.glassStroke, paddingHorizontal: 20,
        paddingTop: 10, paddingBottom: Math.max(insets.bottom, 20) }, sheet]}>
        <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: t.strokeTrack, marginBottom: 14 }} />
        {title ? <T v="title" style={{ marginBottom: 14 }} accessibilityRole="header">{title}</T> : null}
        {children}
      </Animated.View>
    </Modal>
  );
}
