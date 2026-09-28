import { createRouteHandler } from "uploadthing/next";

import { ourFileRouter } from "./core";

/**
 * UploadThing's own endpoint. Requests never carry the file bytes themselves —
 * this handler only signs uploads and records the resulting key.
 */
export const { GET, POST } = createRouteHandler({ router: ourFileRouter });
