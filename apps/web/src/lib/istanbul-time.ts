/** "24 December 2026 at 14:05 (Istanbul time)": the same for everyone, on the server and in the browser. */
export const istanbulTime = (at: Date | string) =>
  `${new Date(at).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Istanbul" })} (Istanbul time)`;
