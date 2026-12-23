/**
 * The address people can write to when they can't get in (#349), from
 * SUPPORT_EMAIL. Optional: null when it's empty or not an address, and then
 * nothing about contacting the team is shown. Support requests: #351.
 */
export function supportEmail(env: Record<string, string | undefined> = process.env): string | null {
  const value = env.SUPPORT_EMAIL?.trim();
  return value && /^[^\s@<>"?&]+@[^\s@<>"?&]+$/.test(value) ? value : null;
}
