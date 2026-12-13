/**
 * Asks the OS for notification permission (PERM-02). Loaded lazily so the module only
 * initialises when someone taps "Turn on alerts". Sending pushes is a separate step (see README).
 */
export async function requestAlerts(): Promise<boolean> {
  try {
    const N = await import('expo-notifications');
    const current = await N.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await N.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}
