import { z } from "zod";

import { shortText } from "./common";

export const bookingEventOptionSchema = z.object({
  kind: z.enum(["LEVEL", "TYPE"], { message: "Choose a category." }),
  name: shortText("Option name", 120),
});

export const bookingEventOptionStatusSchema = z.object({
  id: z.string().uuid("Choose a valid event option."),
  isActive: z.preprocess(
    (value) => value === true || value === "true" || value === "on" || value === "1",
    z.boolean(),
  ),
});
