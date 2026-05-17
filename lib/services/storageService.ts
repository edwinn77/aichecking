import { supabase } from '../supabase';

/**
 * Uploads a local file URI to a Supabase Storage bucket.
 * Uses FormData (not fetch→Blob) so React Native streams the file natively — much faster.
 */
export async function uploadImage(uri: string, bucketName: string, folderPath: string): Promise<string | null> {
  try {
    const fileName = uri.split('/').pop() || `image_${Date.now()}.jpg`;
    const ext = fileName.split('.').pop()?.toLowerCase() || 'jpg';
    const contentType = ext === 'png' ? 'image/png' : 'image/jpeg';
    const filePath = `${folderPath}/${Date.now()}_${fileName}`;

    // FormData streams the local file natively — avoids the slow JS fetch→Blob conversion
    const formData = new FormData();
    formData.append('file', {
      uri,
      name: fileName,
      type: contentType,
    } as any);

    const { data, error } = await supabase.storage
      .from(bucketName)
      .upload(filePath, formData, {
        contentType,
        upsert: false,
      });

    if (error) {
      console.error(`Storage upload error (${bucketName}):`, error.message);
      return null;
    }

    const { data: publicUrlData } = supabase.storage
      .from(bucketName)
      .getPublicUrl(data.path);

    return publicUrlData.publicUrl;
  } catch (err) {
    console.error(`Unexpected storage upload error (${bucketName}):`, err);
    return null;
  }
}
