import { ApiRequestError } from "@aresocial/shared/client";

/** The text to show for a failed request. */
export function errorMessage(error: unknown): string {
  if (isApiError(error, "NETWORK")) return "Can't reach AreSocial. Check your connection and try again.";
  if (error instanceof ApiRequestError) return error.message;
  return "Something went wrong. Please try again.";
}

export const isApiError = (error: unknown, code: string): error is ApiRequestError =>
  error instanceof ApiRequestError && error.code === code;
