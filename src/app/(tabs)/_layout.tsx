import { Redirect, Tabs } from 'expo-router';

import { LiquidTabBar } from '@/components/LiquidTabBar';
import { useSession } from '@/lib/session';

export default function TabsLayout() {
  const { userId, profile } = useSession();
  if (userId === null) return <Redirect href="/welcome" />;
  if (profile && !profile.onboarded) return <Redirect href="/setup/profile" />;
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <LiquidTabBar {...(props as any)} />}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="explore" options={{ title: 'Explore' }} />
      <Tabs.Screen name="top" options={{ title: 'Top fits' }} />
      <Tabs.Screen name="you" options={{ title: 'You' }} />
    </Tabs>
  );
}
