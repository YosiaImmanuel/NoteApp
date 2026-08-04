import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { supabase } from './supabase';

const AVATAR_BUCKET = 'avatars';

export function getAvatarUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

export async function uploadAvatar(
  userId: string,
  asset: ImagePicker.ImagePickerAsset
): Promise<{ path: string | null; error: string | null }> {
  const ext =
    asset.mimeType?.split('/')[1] || asset.fileName?.split('.').pop() || 'jpg';
  const path = `${userId}/avatar-${Date.now()}.${ext}`;

  let fileBody: unknown;
  if (asset.file) {
    fileBody = asset.file;
  } else if (Platform.OS === 'web') {
    return { path: null, error: 'File gambar tidak valid.' };
  } else {
    const formData = new FormData();
    formData.append('file', {
      uri: asset.uri,
      name: asset.fileName || `avatar.${ext}`,
      type: asset.mimeType || 'image/jpeg',
    } as any);
    fileBody = formData;
  }

  const { error } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(path, fileBody as any, {
      upsert: true,
      contentType: asset.mimeType || 'image/jpeg',
    });

  if (error) return { path: null, error: error.message };
  return { path, error: null };
}
