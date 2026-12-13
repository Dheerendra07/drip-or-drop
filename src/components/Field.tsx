import { useState, type ComponentRef, type Ref } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius } from '@/theme/tokens';

import { T } from './Text';

export function Field({ label, helper, error, prefix, style, onFocus, onBlur, ref, ...rest }:
  Omit<TextInputProps, 'ref'> & { label?: string; helper?: string; error?: string | null; prefix?: string; ref?: Ref<ComponentRef<typeof TextInput>> }) {
    const { t } = useTheme();
    const [focus, setFocus] = useState(false);
    return (
      <View style={{ gap: 6 }}>
        {label ? <T v="micro" c="textSecondary">{label.toUpperCase()}</T> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', height: 56, minWidth: 0, borderRadius: radius.md, paddingHorizontal: 16,
          backgroundColor: t.surfaceField, borderWidth: 1.5, borderColor: error ? t.stateError : focus ? t.brandDrip : t.strokeSubtle }}>
          {prefix ? <T v="body" c="textSecondary" style={{ marginRight: 6 }}>{prefix}</T> : null}
          <TextInput ref={ref} placeholderTextColor={t.textSecondary} selectionColor={t.brandDrip}
            onFocus={(e) => { setFocus(true); onFocus?.(e); }} onBlur={(e) => { setFocus(false); onBlur?.(e); }}
            style={[{ flex: 1, minWidth: 0, width: '100%', color: t.textPrimary, fontFamily: fonts.body, fontSize: 17, height: '100%' }, style]}
            accessibilityLabel={label} {...rest} />
        </View>
        {error ? <T v="caption" style={{ color: t.stateError }} accessibilityLiveRegion="polite">{error}</T>
          : helper ? <T v="caption" c="textSecondary">{helper}</T> : null}
      </View>
    );
}
