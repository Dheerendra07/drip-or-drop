import { Text as RNText, type TextProps, type TextStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { type as typeScale, type Palette, type TypeName } from '@/theme/tokens';

type ColorKey = { [K in keyof Palette]: K extends `text${string}` ? K : never }[keyof Palette];

export interface TProps extends TextProps {
  v?: TypeName;
  c?: ColorKey;
  center?: boolean;
}

/** Text that only accepts text tokens, so every label stays AA-compliant in both themes. */
export function T({ v = 'body', c = 'textPrimary', center, style, ...rest }: TProps) {
  const { t } = useTheme();
  const s: TextStyle = { ...typeScale[v], color: t[c], textAlign: center ? 'center' : undefined };
  return <RNText allowFontScaling maxFontSizeMultiplier={v.startsWith('display') ? 1.2 : 1.3} style={[s, style]} {...rest} />;
}
