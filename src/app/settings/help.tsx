import { useState } from 'react';
import { Linking, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Pressy } from '@/components/Pressy';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { useTheme } from '@/theme/ThemeProvider';

const SUPPORT_EMAIL = 'support@dripordrop.app';

const FAQ = [
  ['How do upload credits work?', 'You get 1 free upload every day. Every 10 votes you give earns 1 more. Unused credits stack up to 5.'],
  ['Why 30 seconds?', 'Fast, gut reactions are the most honest. The short window also means your verdict lands while you’re still watching.'],
  ['Who can see who voted?', 'Nobody. Votes are anonymous. Only you see the full Drip/Drop split on your own fits.'],
  ['Why was my fit removed?', 'Fits reported by several people are hidden until a person reviews them. Check the community rules in Privacy & safety.'],
  ['How does the board work?', 'Today’s board ranks fits by Drip % once they have enough votes. It resets every morning at 9.'],
];

/** SET-06 */
export default function Help() {
  const { t } = useTheme();
  const [open, setOpen] = useState(0);
  return (
    <Screen back title="Help & feedback" scroll>
      <T v="micro" c="textSecondary" style={{ marginTop: 8, marginBottom: 10 }}>POPULAR QUESTIONS</T>
      <View style={{ gap: 8 }}>
        {FAQ.map(([q, a], i) => (
          <Pressy key={q} scaleTo={0.99} onPress={() => setOpen(open === i ? -1 : i)} accessibilityState={{ expanded: open === i }}
            style={{ padding: 16, borderRadius: 22, backgroundColor: t.surfaceCard, borderWidth: 1, borderColor: open === i ? t.brandDrip : t.strokeSubtle, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <T v="bodyStrong" style={{ flex: 1 }}>{q}</T>
              <T v="headline" c={open === i ? 'textAccent' : 'textSecondary'}>{open === i ? '–' : '+'}</T>
            </View>
            {open === i ? <T v="callout" c="textSecondary">{a}</T> : null}
          </Pressy>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 20 }}>
        {[['chat', 'Email us', 'Replies within a day', t.accentDripSoft, `mailto:${SUPPORT_EMAIL}`], ['close', 'Report a bug', 'Tell us what broke', t.accentDropSoft, `mailto:${SUPPORT_EMAIL}?subject=Bug%20report`]].map(([icon, title, sub, bg, url]) => (
          <Pressy key={title} onPress={() => Linking.openURL(url).catch(() => {})} style={{ flex: 1, padding: 16, borderRadius: 24, backgroundColor: bg, gap: 6 }}>
            <Icon name={icon as 'chat'} size={30} active />
            <T v="bodyStrong">{title}</T>
            <T v="caption" c="textSecondary">{sub}</T>
          </Pressy>
        ))}
      </View>
      <T v="caption" c="textSecondary" center style={{ marginTop: 16 }}>{SUPPORT_EMAIL}</T>
    </Screen>
  );
}
