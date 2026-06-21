import { supabase } from "@/lib/supabase";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { decode } from "base64-arraybuffer";

/**
 * Picks an image from the device library and uploads it to
 * Supabase Storage under the `avatars/{userId}/avatar.jpg` path.
 *
 * Returns the public URL of the uploaded avatar, or an error message.
 */
export async function uploadAvatar(
  userId: string
): Promise<{ url: string | null; error: string | null }> {
  try {
    // Request permission
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      return { url: null, error: "Permission to access media library was denied." };
    }

    // Launch picker
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (result.canceled || !result.assets?.[0]) {
      return { url: null, error: null }; // User cancelled — not an error
    }

    const asset = result.assets[0];
    const fileUri = asset.uri;

    // Read file as base64
    const base64 = await FileSystem.readAsStringAsync(fileUri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    const filePath = `${userId}/avatar.jpg`;

    // Upload to Supabase Storage
    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(filePath, decode(base64), {
        contentType: "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      return { url: null, error: uploadError.message };
    }

    // Get the public URL
    const { data } = supabase.storage.from("avatars").getPublicUrl(filePath);

    // Append cache buster to force refresh
    const publicUrl = `${data.publicUrl}?t=${Date.now()}`;

    return { url: publicUrl, error: null };
  } catch {
    return { url: null, error: "Failed to upload image. Please try again." };
  }
}
