import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

import { Toggle } from './Controls';
import { Icon, type AnyIcon } from './Icon';
import { Pressy } from './Pressy';
import { T } from './Text';

export function ListRow({
  title, subtitle, icon, onPress, value, toggle, onToggle, danger, tint,
}: {
  title: string; subtitle?: string; icon?: AnyIcon; onPress?: () => void; value?: string;
  toggle?: boolean; onToggle?: (v: boolean) => void; danger?: boolean; tint?: string;
}) {
  const { t } = useTheme();
  const body = (
    <View style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 10,
      borderRadius: radius.lg, backgroundColor: t.surfaceCard, borderWidth: 1, borderColor: t.strokeSubtle }}>
      {icon ? (
        <View style={{ width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: tint ?? t.accentDripSoft }}>
          <Icon name={icon} size={22} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <T v="bodyStrong" c="textPrimary" style={danger ? { color: t.stateError } : undefined}>{title}</T>
        {subtitle ? <T v="caption" c="textSecondary">{subtitle}</T> : null}
      </View>
      {toggle !== undefined ? <Toggle value={toggle} onChange={(v) => onToggle?.(v)} label={title} />
        : value ? <T v="callout" c="textAccent">{value}</T>
        : onPress ? <Icon name="chevron" size={18} color={t.iconSubtle} /> : null}
    </View>
  );
  if (!onPress) return body;
  return <Pressy scaleTo={0.98} onPress={onPress} accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}>{body}</Pressy>;
}

export function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8, marginTop: 18 }}>
      <T v="micro" c="textSecondary" style={{ marginLeft: 4 }}>{label.toUpperCase()}</T>
      {children}
    </View>
  );
}
