/** The token of an email link sent by the app (#272), or undefined. Never logged. */
export function linkToken(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 && value.length <= 200 ? value : undefined;
}
