import { type ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { springs } from '@/theme/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Pressable that squishes on a spring (press spec k700 c22). */
export function Pressy({ children, style, scaleTo = 0.94, hitSlop = 6, ...rest }: PressableProps & { children?: ReactNode; style?: StyleProp<ViewStyle>; scaleTo?: number }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <AnimatedPressable
      hitSlop={hitSlop}
      onPressIn={(e) => { s.set(withSpring(scaleTo, springs.press)); rest.onPressIn?.(e); }}
      onPressOut={(e) => { s.set(withSpring(1, springs.press)); rest.onPressOut?.(e); }}
      accessibilityRole="button"
      {...rest}
      style={[style, a]}
    >
      {children}
    </AnimatedPressable>
  );
}
