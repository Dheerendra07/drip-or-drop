import { BlurView } from 'expo-blur';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, useAnimatedProps, useAnimatedStyle, useSharedValue, withSpring, Extrapolation } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Button } from '@/components/Button';
import { Icon, type AnyIcon } from '@/components/Icon';
import { Pressy } from '@/components/Pressy';
import { T } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { api } from '@/lib';
import { haptic } from '@/lib/haptics';
import type { Stats } from '@/lib/types';
import { springs } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { orbGradient } from '@/theme/tokens';

const ABlur = Animated.createAnimatedComponent(BlurView);

function Item({ i, p, icon, label, hot, onPress, disabled }: { i: number; p: { value: number }; icon: AnyIcon; label: string; hot?: boolean; onPress: () => void; disabled?: boolean }) {
  const { t } = useTheme();
  const s = useAnimatedStyle(() => {
    const v = interpolate(p.value, [0.55 + i * 0.035, 0.9 + i * 0.035], [0, 1], Extrapolation.CLAMP);
    return { opacity: v, transform: [{ translateY: (1 - v) * 18 }, { scale: 0.86 + 0.14 * v }] };
  });
  return (
    <Animated.View style={[{ flex: 1, alignItems: 'center' }, s]}>
      <Pressy onPress={disabled ? undefined : onPress} accessibilityLabel={label} accessibilityState={{ disabled }} style={{ alignItems: 'center', gap: 8, opacity: disabled ? 0.45 : 1 }}>
        <View style={{ width: 64, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: hot ? t.accentDripSoft : t.surfaceCard, borderWidth: 1, borderColor: hot ? 'transparent' : t.glassStroke }}>
          <Icon name={icon} size={32} active={hot} />
        </View>
        <T v="caption" c="textSecondary">{label}</T>
      </Pressy>
    </Animated.View>
  );
}

/** UP-01: the + orb morphs into this sheet (open k260 c22, close k460 c36). */
export default function Create() {
  const { t, name } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [stats, setStats] = useState<Stats | null>(null);
  const [pausedHours, setPausedHours] = useState(0);
  const p = useSharedValue(0);

  const orb = { x: width - 16 - 62, y: height - Math.max(insets.bottom, 12) - 4 - 66, w: 62, h: 62 };
  const sheetH = 388;
  const sheet = { x: 16, y: height - Math.max(insets.bottom, 12) - 90 - sheetH, w: width - 32, h: sheetH };

  useEffect(() => {
    p.set(withSpring(1, springs.sheetOpen));
    api.stats().then((st) => {
      setStats(st);
      const until = st.uploadPausedUntil;
      setPausedHours(until && until > Date.now() ? Math.max(1, Math.ceil((until - Date.now()) / 36e5)) : 0);
    }).catch(() => {});
  }, [p]);

  const close = (then?: () => void) => {
    haptic.tick();
    p.set(withSpring(0, springs.sheetClose, (done) => { if (done) scheduleOnRN(then ?? router.back); }));
  };

  const morph = useAnimatedStyle(() => {
    const c = Math.min(1.12, Math.max(0, p.value));
    return {
      left: orb.x + (sheet.x - orb.x) * c, top: orb.y + (sheet.y - orb.y) * c,
      width: Math.max(20, orb.w + (sheet.w - orb.w) * c), height: Math.max(20, orb.h + (sheet.h - orb.h) * c),
      borderRadius: 31 + 3 * Math.min(1, c),
    };
  });
  const orbFill = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, Math.max(0, p.value * 1.7)) }));
  const sheetFill = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, p.value * 1.6 - 0.1)) }));
  const scrim = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, p.value)) }));
  const blur = useAnimatedProps(() => ({ intensity: 30 * Math.min(1, Math.max(0, p.value)) }));
  const x = useAnimatedStyle(() => {
    const c = Math.min(1, Math.max(0, p.value));
    return {
      left: orb.w / 2 + (sheet.w - 36 - orb.w / 2) * c - 20, top: orb.h / 2 + (34 - orb.h / 2) * c - 20,
      transform: [{ rotate: `${45 * Math.min(1.1, Math.max(0, p.value))}deg` }],
    };
  });
  const head = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.5, 0.85], [0, 1], Extrapolation.CLAMP) }));

  const paused = pausedHours > 0;
  const noCredits = stats ? stats.credits < 1 : false;

  async function pick(source: 'camera' | 'library') {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [4, 5], quality: 0.9 };
    try {
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          toast({ text: 'Camera is off for Drip or Drop. Turn it on in Settings.', icon: 'camera', tone: 'error' });
          if (!perm.canAskAgain) Linking.openSettings().catch(() => {});
          return;
        }
      }
      const r = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (r.canceled) return;
      const uri = r.assets[0].uri;
      close(() => router.replace({ pathname: '/upload/details', params: { uri } }));
    } catch {
      toast({ text: 'Couldn’t open that. Try the other option.', icon: 'close', tone: 'error' });
    }
  }

  const hours = pausedHours;

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, scrim]}>
        <ABlur animatedProps={blur} tint={name === 'dark' ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: t.overlayScrim }]} />
        <Pressable style={StyleSheet.absoluteFill} onPress={() => close()} accessibilityLabel="Close" />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', overflow: 'hidden' }, morph]} accessibilityViewIsModal>
        <Animated.View style={[StyleSheet.absoluteFill, orbFill]}>
          <LinearGradient colors={orbGradient} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: t.surfaceSheet, borderWidth: 1, borderColor: t.glassStroke, borderRadius: 34 }, sheetFill]} />
        <View style={{ width: sheet.w, height: sheet.h, padding: 22 }}>
          <Animated.View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 48 }, head]}>
            <T v="title" accessibilityRole="header">Drop a fit</T>
            {stats ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingLeft: 6, paddingRight: 10, borderRadius: 999, backgroundColor: t.accentGoldSoft }}>
                <Icon name="boost" size={16} active /><T v="caption" c="textGold">{stats.credits} upload{stats.credits === 1 ? '' : 's'} left</T>
              </View>
            ) : null}
          </Animated.View>
          {paused ? (
            <Animated.View style={[{ marginTop: 18, gap: 12 }, head]}>
              <View style={{ padding: 16, borderRadius: 22, backgroundColor: t.accentGoldSoft, gap: 4 }}>
                <T v="bodyStrong">Uploads paused for {hours} h</T>
                <T v="caption" c="textSecondary">A recent fit broke a community rule. You can still vote, keep your streak and climb the board.</T>
              </View>
              <Button label="See why" onPress={() => close(() => router.replace('/restricted'))} />
              <Button kind="ghost" label="Keep voting" onPress={() => close()} />
            </Animated.View>
          ) : (
            <>
              <View style={{ flexDirection: 'row', marginTop: 24 }}>
                <Item i={0} p={p} icon="camera" label="Snap fit" hot disabled={noCredits} onPress={() => pick('camera')} />
                <Item i={1} p={p} icon="gallery" label="Gallery" hot disabled={noCredits} onPress={() => pick('library')} />
                <Item i={2} p={p} icon="outfit" label="Mirror cam" disabled={noCredits} onPress={() => pick('camera')} />
                <Item i={3} p={p} icon="tag" label="Tag pieces" disabled={noCredits} onPress={() => pick('library')} />
              </View>
              <Animated.View style={[{ marginTop: 20, padding: 14, borderRadius: 20, backgroundColor: t.surfaceField, gap: 4 }, head]}>
                {noCredits ? (
                  <>
                    <T v="bodyStrong">No uploads left today</T>
                    <T v="caption" c="textSecondary">Vote on {stats?.votesToNextCredit ?? 10} more fits to earn one, or come back tomorrow.</T>
                  </>
                ) : (
                  <>
                    <T v="bodyStrong">Full fit, good light, just you</T>
                    <T v="caption" c="textSecondary">Head to shoes in a 4:5 frame. Photos with other people or anyone under 18 get removed.</T>
                  </>
                )}
              </Animated.View>
              <Animated.View style={[{ marginTop: 16 }, head]}>
                {noCredits ? <Button label="Vote to earn uploads" onPress={() => close()} /> : <Button label="Choose a photo" icon="gallery" onPress={() => pick('library')} />}
              </Animated.View>
            </>
          )}
        </View>
        <Animated.View style={[{ position: 'absolute', width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }, x]}>
          <Pressy onPress={() => close()} accessibilityLabel="Close" hitSlop={10}>
            <Animated.View style={orbFill}><Icon name="add" size={28} color="#fff" /></Animated.View>
            <Animated.View style={[{ position: 'absolute' }, sheetFill]}><Icon name="add" size={28} color={t.iconDefault} /></Animated.View>
          </Pressy>
        </Animated.View>
      </Animated.View>
    </View>
  );
}
