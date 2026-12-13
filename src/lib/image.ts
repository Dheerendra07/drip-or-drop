import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';

/** Resize to `maxWidth` and re-encode as JPEG before upload (keeps uploads ~200 KB). */
export async function compressForUpload(uri: string, maxWidth: number): Promise<string> {
  if (Platform.OS === 'web') return uri;
  const ref = await ImageManipulator.manipulate(uri).resize({ width: maxWidth }).renderAsync();
  const out = await ref.saveAsync({ compress: 0.82, format: SaveFormat.JPEG });
  return out.uri;
}
