import type * as ImagePickerModule from "expo-image-picker";
import { createUploader, UploadError } from "@aresocial/shared/composer";
import { MEDIA_LIMITS } from "@aresocial/shared/validations/media";
import { api } from "@/lib/api";
import { uploadUrl } from "@/lib/media";

/**
 * Photo uploads in the app (#180). The flow (ticket → bytes → complete →
 * one shared status poll) is the web's, from `@aresocial/shared/composer`;
 * this file only knows how to pick a photo and send its bytes.
 */

/** A photo picked on the phone, with what the upload rules check. */
export type PickedFile = { uri: string; name: string; type: string; size: number };

export const uploader = createUploader<PickedFile>({
  describe: (file) => ({ type: file.type, size: file.size }),
  createUpload: (input) => api.media.createUpload(input),
  complete: (id) => api.media.complete(id),
  statuses: (ids) => api.media.statuses(ids),
  put: async (ticket, file, signal, onProgress) => {
    // The photo's bytes, read from its local file.
    const blob = await (await fetch(file.uri)).blob();
    await new Promise<void>((resolve, reject) => {
      // XHR rather than fetch: fetch has no upload progress.
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", uploadUrl(ticket.uploadUrl));
      for (const [name, value] of Object.entries(ticket.headers)) xhr.setRequestHeader(name, value);
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
      xhr.onload = () =>
        xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new UploadError("The photo couldn't be uploaded. Please try again."));
      xhr.onerror = () => reject(new UploadError("Network error while uploading."));
      xhr.onabort = () => {
        const error = new Error("Upload cancelled");
        error.name = "AbortError";
        reject(error);
      };
      signal?.addEventListener("abort", () => xhr.abort(), { once: true });
      xhr.send(blob);
    });
  },
});

const TYPES_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  gif: "image/gif",
  heic: "image/heic",
};

async function toPicked(asset: ImagePickerModule.ImagePickerAsset): Promise<PickedFile> {
  const name = asset.fileName ?? asset.uri.split("/").pop() ?? "photo";
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  const type = asset.mimeType ?? TYPES_BY_EXTENSION[extension] ?? "application/octet-stream";
  // Some libraries don't report the size; read it from the file then.
  const size = asset.fileSize ?? (await (await fetch(asset.uri)).blob()).size;
  return { uri: asset.uri, name, type, size };
}

export type PickResult = { files: PickedFile[] } | { denied: true } | { unavailable: true };

/**
 * The picker is native: loaded on first use, so a build made before it was
 * added still opens the composer (text and links work) instead of crashing.
 */
async function loadPicker(): Promise<typeof ImagePickerModule | null> {
  try {
    return await import("expo-image-picker");
  } catch {
    return null;
  }
}

/**
 * Lets the user choose photos from the library (several at once) or take
 * one with the camera. iPhone HEIC photos come out as JPEG, which the
 * upload rules accept.
 */
export async function pickPhotos(source: "library" | "camera", room: number): Promise<PickResult> {
  const ImagePicker = await loadPicker();
  if (!ImagePicker) return { unavailable: true };
  const options: ImagePickerModule.ImagePickerOptions = {
    mediaTypes: ["images"],
    quality: 1,
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  };
  let result: ImagePickerModule.ImagePickerResult;
  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return { denied: true };
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    result = await ImagePicker.launchImageLibraryAsync({
      ...options,
      allowsMultipleSelection: true,
      selectionLimit: Math.max(1, Math.min(room, MEDIA_LIMITS.photosMax)),
      orderedSelection: true,
    });
  }
  if (result.canceled) return { files: [] };
  return { files: await Promise.all(result.assets.map(toPicked)) };
}

/**
 * One photo for the avatar (square) or banner (3:1) (#269), cropped in the
 * system's editor. Permission is asked only now, when the user taps to change it.
 */
export async function pickProfileImage(source: "library" | "camera", purpose: "AVATAR" | "BANNER"): Promise<PickResult> {
  const ImagePicker = await loadPicker();
  if (!ImagePicker) return { unavailable: true };
  const options: ImagePickerModule.ImagePickerOptions = {
    mediaTypes: ["images"],
    quality: 1,
    allowsEditing: true,
    aspect: purpose === "AVATAR" ? [1, 1] : [3, 1],
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  };
  const permission =
    source === "camera" ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return { denied: true };
  const result = source === "camera" ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled) return { files: [] };
  return { files: await Promise.all(result.assets.slice(0, 1).map(toPicked)) };
}
