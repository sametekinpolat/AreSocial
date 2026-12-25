import { z } from "zod";

/**
 * Text that may have several lines, up to `max` characters. A web form's
 * `FormData` sends each line break as two characters; counted as one here,
 * like the counter in the form (#416).
 */
export const multilineText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .overwrite((s) => s.replace(/\r\n/g, "\n"))
    .max(max, message);
