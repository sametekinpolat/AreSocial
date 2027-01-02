/**
 * When a character counter speaks (#424), so a screen reader doesn't read
 * "13/300", "14/300" while someone types: only on passing 90%, at the limit
 * and over it.
 */
export type CharCountStage = "room" | "near" | "full" | "over";

export function charCountStage(count: number, max: number): CharCountStage {
  if (count > max) return "over";
  if (count === max) return "full";
  return count > max * 0.9 ? "near" : "room";
}

/** How long typing pauses before the counter speaks. */
export const CHAR_COUNT_PAUSE_MS = 1_000;

const characters = (n: number) => `${n} ${n === 1 ? "character" : "characters"}`;

/** What the counter says on reaching a stage; empty while there is room. */
export function charCountMessage(count: number, max: number): string {
  switch (charCountStage(count, max)) {
    case "room":
      return "";
    case "near":
      return `${characters(max - count)} left`;
    case "full":
      return "Character limit reached";
    case "over":
      return `${characters(count - max)} over the limit`;
  }
}
