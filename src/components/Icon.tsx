import { memo } from 'react';
import { SvgXml } from 'react-native-svg';

import { ICONS, type IconName } from '@/theme/icons';
import { useTheme } from '@/theme/ThemeProvider';

const EXTRA = {
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chevron: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  wifiOff: '<svg viewBox="0 0 24 24"><path d="M4 9.5a12 12 0 0 1 16 0M7 12.8a7.5 7.5 0 0 1 10 0M10 16a3 3 0 0 1 4 0M4 4l16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="19" r="1.2" fill="currentColor"/></svg>',
  add: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  more: '<svg viewBox="0 0 24 24"><circle cx="6" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="18" cy="12" r="1.8" fill="currentColor"/></svg>',
  freeze: '<svg viewBox="0 0 24 24"><path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5M3.6 10.6l3.4.9-.9 3.4M20.4 13.4l-3.4-.9.9-3.4M6.1 9.1l.9 3.4M17.9 14.9l-.9-3.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
} as const;

export type AnyIcon = IconName | keyof typeof EXTRA;

export const Icon = memo(function Icon({ name, size = 24, color, active = false }: { name: AnyIcon; size?: number; color?: string; active?: boolean }) {
  const { t } = useTheme();
  const xml = name in EXTRA ? EXTRA[name as keyof typeof EXTRA] : ICONS[name as IconName][active ? 1 : 0];
  return <SvgXml xml={xml} width={size} height={size} color={color ?? t.iconDefault} />;
});
