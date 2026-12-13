import type { ClientConfig } from './types';

export const DEFAULT_WHATS_NEW: ClientConfig['whatsNew'] = [
  { title: 'Weekly & friends boards', body: 'See who’s on top this week, and among people you follow' },
  { title: 'Streak freezes', body: 'Miss a day and your streak survives, once a week' },
  { title: 'Badges', body: 'Unlock On Fire, Fit of the Day and more' },
];

export const DEFAULT_CONFIG: ClientConfig = {
  minVersion: '0.0.0',
  latestVersion: '0.0.0',
  storeUrlIos: '',
  storeUrlAndroid: '',
  whatsNew: [],
};

/** Compares dotted versions numerically: 1.10.0 > 1.9.3. Missing parts count as 0. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((x) => parseInt(x, 10) || 0);
  const pb = b.split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d > 0 ? 1 : -1;
  }
  return 0;
}

export function isOutdated(current: string, minVersion: string): boolean {
  return compareVersions(current, minVersion) < 0;
}

/** client_config() row → ClientConfig, tolerant of missing or malformed keys. */
export function parseClientConfig(raw: unknown): ClientConfig {
  const r = (raw ?? {}) as Record<string, unknown>;
  const str = (v: unknown, d: string) => (typeof v === 'string' ? v : d);
  const whatsNew = Array.isArray(r.whats_new)
    ? (r.whats_new as unknown[]).filter((x): x is { title: string; body: string } =>
      !!x && typeof (x as { title?: unknown }).title === 'string').map((x) => ({ title: x.title, body: String(x.body ?? '') }))
    : [];
  return {
    minVersion: str(r.min_app_version, DEFAULT_CONFIG.minVersion),
    latestVersion: str(r.latest_app_version, DEFAULT_CONFIG.latestVersion),
    storeUrlIos: str(r.store_url_ios, ''),
    storeUrlAndroid: str(r.store_url_android, ''),
    whatsNew,
  };
}
