/**
 * Colour maths for the tokens (#162): CSS OKLCH strings to hex, and the
 * OKLab mixing that `color-mix(in oklab, ...)` does on the web. React Native
 * can't read OKLCH, so the mobile app uses these hex results.
 */

type Oklab = { L: number; a: number; b: number; alpha: number };

const OKLCH_RE = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+))?\s*\)$/;

export function parseOklch(value: string): Oklab {
  const m = OKLCH_RE.exec(value.trim());
  if (!m) throw new Error(`Not an oklch() colour: ${value}`);
  const [L, C, h] = [Number(m[1]), Number(m[2]), (Number(m[3]) * Math.PI) / 180];
  return { L, a: C * Math.cos(h), b: C * Math.sin(h), alpha: m[4] === undefined ? 1 : Number(m[4]) };
}

const toGamma = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
const toLinear = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

function oklabToRgb({ L, a, b }: Oklab): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => clamp01(toGamma(c))) as [number, number, number];
}

function rgbToOklab(r: number, g: number, b: number, alpha = 1): Oklab {
  const [lr, lg, lb] = [r, g, b].map(toLinear);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    alpha,
  };
}

const byte = (x: number) => Math.round(clamp01(x) * 255).toString(16).padStart(2, "0");

function oklabToHex(color: Oklab): string {
  const [r, g, b] = oklabToRgb(color);
  return `#${byte(r)}${byte(g)}${byte(b)}${color.alpha < 1 ? byte(color.alpha) : ""}`;
}

function hexToOklab(hex: string): Oklab {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(hex);
  if (!m) throw new Error(`Not a hex colour: ${hex}`);
  const n = parseInt(m[1], 16);
  const alpha = m[2] ? parseInt(m[2], 16) / 255 : 1;
  return rgbToOklab(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, alpha);
}

/** `oklch(L C h)` or `oklch(L C h / a)` as `#rrggbb` or `#rrggbbaa`. */
export function oklchToHex(value: string): string {
  return oklabToHex(parseOklch(value));
}

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** WCAG contrast between two solid `#rrggbb` colours: 1 to 21. Normal text needs 4.5, icons 3. */
export function contrast(a: string, b: string): number {
  const [low, high] = [a, b]
    .map((hex) => {
      const [r, g, blue] = channels(hex).map((c) => toLinear(c / 255));
      return 0.2126 * r + 0.7152 * g + 0.0722 * blue;
    })
    .sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

/** The solid colour you see when `top` (`#rrggbb` or `#rrggbbaa`) lies on the solid `bottom`. */
export function flatten(top: string, bottom: string): string {
  const alpha = top.length > 7 ? parseInt(top.slice(7), 16) / 255 : 1;
  const under = channels(bottom);
  return `#${channels(top).map((c, i) => byte((c * alpha + under[i] * (1 - alpha)) / 255)).join("")}`;
}

/**
 * `color-mix(in oklab, a percent%, b)` for hex colours. `b` may be
 * `"transparent"`, which keeps `a`'s colour at `percent`% opacity.
 */
export function mixOklab(a: string, percent: number, b: string | "transparent"): string {
  const p = percent / 100;
  const ca = hexToOklab(a);
  if (b === "transparent") return oklabToHex({ ...ca, alpha: ca.alpha * p });
  const cb = hexToOklab(b);
  const mix = (x: number, y: number) => x * p + y * (1 - p);
  return oklabToHex({ L: mix(ca.L, cb.L), a: mix(ca.a, cb.a), b: mix(ca.b, cb.b), alpha: mix(ca.alpha, cb.alpha) });
}
