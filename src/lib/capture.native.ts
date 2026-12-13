import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** Renders the share card (RES-04) to a JPEG in the cache folder. */
export async function captureCard(ref: RefObject<ComponentRef<typeof View> | null>): Promise<string | null> {
  try {
    if (!ref.current) return null;
    return await captureRef(ref, { format: 'jpg', quality: 0.92, result: 'tmpfile' });
  } catch {
    return null;
  }
}

/** Opens the system share sheet with the image (Instagram stories, WhatsApp, Photos…). */
export async function shareImage(uri: string, title?: string): Promise<boolean> {
  try {
    if (!(await Sharing.isAvailableAsync())) return false;
    await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', UTI: 'public.jpeg', dialogTitle: title });
    return true;
  } catch {
    return false;
  }
}
