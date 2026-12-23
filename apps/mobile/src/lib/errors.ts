import { ApiRequestError } from "@aresocial/shared/client";
import { NETWORK_MESSAGE, UNEXPECTED_MESSAGE } from "@aresocial/shared/request-errors";

/** The text to show for a failed request. */
export function errorMessage(error: unknown): string {
  if (isApiError(error, "NETWORK")) return NETWORK_MESSAGE;
  if (error instanceof ApiRequestError) return error.message;
  return UNEXPECTED_MESSAGE;
}

export const isApiError = (error: unknown, code: string): error is ApiRequestError =>
  error instanceof ApiRequestError && error.code === code;
