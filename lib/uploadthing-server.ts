import "server-only";

/**
 * Server-side UploadThing helpers.
 *
 * UploadThing is optional outside the admin image flow: seeded venues point at
 * local placeholder files, so every helper degrades to a no-op (with a warning)
 * when `UPLOADTHING_TOKEN` is absent instead of breaking the venue screens.
 */
import { UTApi } from "uploadthing/server";

export function isUploadThingConfigured(): boolean {
  return Boolean(process.env.UPLOADTHING_TOKEN?.trim());
}

/** Remote keys look like `2e0fdb0e-....png`; seeded images use `/venues/*.png`. */
function isRemoteKey(value: string): boolean {
  return !value.startsWith("/") && !value.startsWith("http");
}

/**
 * Deletes the UploadThing files behind the given keys.
 *
 * Returns how many keys were handed to UploadThing so callers can log or count
 * cleanups. Failures are swallowed on purpose: a stale remote file must never
 * fail the venue update that already committed.
 */
export async function deleteUploadedFiles(
  fileKeys: Array<string | null | undefined>,
): Promise<number> {
  const keys = [
    ...new Set(
      fileKeys.filter(
        (key): key is string => typeof key === "string" && key.length > 0 && isRemoteKey(key),
      ),
    ),
  ];
  if (keys.length === 0) return 0;

  if (!isUploadThingConfigured()) {
    console.warn(
      `[uploadthing] UPLOADTHING_TOKEN is not set; skipping cleanup of ${keys.length} replaced file(s).`,
    );
    return 0;
  }

  try {
    await new UTApi().deleteFiles(keys);
    return keys.length;
  } catch (error) {
    console.error("[uploadthing] failed to delete replaced venue images", error);
    return 0;
  }
}
