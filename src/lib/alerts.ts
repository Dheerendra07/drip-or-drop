/**
 * Web build: push isn't wired up for browsers, so there is nothing to ask for.
 * Phones use alerts.native.ts (expo-notifications).
 */
export async function requestAlerts(): Promise<boolean> {
  return false;
}
