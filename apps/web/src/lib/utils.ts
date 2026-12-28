import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Shared with the mobile app (#163).
export { formatKarma } from "@aresocial/shared/format";

// Shared with the mobile app (#173).
export { commentPath, postPath, slugify } from "@aresocial/shared/format";
