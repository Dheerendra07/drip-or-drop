import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';

/**
 * Web build: react-native-view-shot needs html2canvas in browsers, so image capture is left out
 * and the share screen falls back to sharing text. Phones use capture.native.ts.
 */
export async function captureCard(_ref: RefObject<ComponentRef<typeof View> | null>): Promise<string | null> {
  return null;
}

export async function shareImage(_uri: string, _title?: string): Promise<boolean> {
  return false;
}
