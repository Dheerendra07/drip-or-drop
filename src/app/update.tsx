import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { ForceUpdate } from '@/features/system/ForceUpdate';
import { api } from '@/lib';
import type { ClientConfig } from '@/lib/types';

/**
 * SYS-06 preview route. The real gate is <UpdateGate/> in the root layout, which covers every screen.
 * Only the demo backend opens this page, so it can be reviewed without changing min_app_version.
 */
export default function UpdatePreview() {
  const [config, setConfig] = useState<ClientConfig | null>(null);
  useEffect(() => { api.clientConfig().then((c) => setConfig({ ...c, latestVersion: '1.1.0' })).catch(() => {}); }, []);
  if (api.mode !== 'demo') return <Redirect href="/" />;
  return config ? <ForceUpdate config={config} /> : null;
}
