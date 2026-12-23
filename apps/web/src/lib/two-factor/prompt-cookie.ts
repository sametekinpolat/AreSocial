/**
 * "Not now" on the "Protect your account" prompt (#349): the account that
 * dismissed it, so someone else using this browser still sees theirs. Read
 * by the server, so a dismissed prompt never flashes.
 */
export const TWO_FACTOR_PROMPT_COOKIE = "aresocial.two-factor-prompt";
export const TWO_FACTOR_PROMPT_DAYS = 90;
