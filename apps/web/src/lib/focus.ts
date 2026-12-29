/**
 * Whether the reader is still at this form, so the focus should go somewhere
 * sensible when it closes (#424). Sending turns its fields off, which leaves
 * the focus nowhere; that counts too. Someone who moved on is left alone.
 */
export function isFocusAt(form: HTMLElement | null) {
  const now = document.activeElement;
  return !now || now === document.body || !!form?.contains(now);
}
