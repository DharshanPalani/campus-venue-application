/**
 * UploadThing router for venue imagery.
 *
 * Files are uploaded straight to UploadThing's storage; our server only checks
 * permissions and tells the client where the accepted file landed. The returned
 * `fileKey` is what `setVenueImage` stores so replaced images can be deleted.
 */
import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";

import { getCurrentUser } from "@/lib/auth/session";

const f = createUploadthing();

export const ourFileRouter = {
  /** A single photo; the venue form replaces whatever image the venue had. */
  venueImage: f({ image: { maxFileSize: "4MB", maxFileCount: 1 } })
    .middleware(async () => {
      const user = await getCurrentUser();
      if (!user) {
        throw new UploadThingError("Please sign in before uploading an image.");
      }
      if (user.role !== "ADMIN") {
        throw new UploadThingError("Only administrators can upload venue images.");
      }
      return { userId: user.id };
    })
    .onUploadComplete(({ metadata, file }) => ({
      uploadedBy: metadata.userId,
      url: file.ufsUrl,
      fileKey: file.key,
      name: file.name,
    })),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
