/**
 * The WHATWG `URL` class is built into browsers, Node and React Native
 * (Expo), but its type lives in the DOM and Node libraries, which this
 * package leaves out on purpose. Declare only the part shared code uses.
 */
declare class URL {
  constructor(url: string, base?: string);
  readonly href: string;
  readonly protocol: string;
  readonly hostname: string;
}

/**
 * `AbortSignal` and the timers are also built into every runtime the
 * composer runs in (browsers, React Native). Only what it uses is declared.
 */
interface AbortSignal {
  readonly aborted: boolean;
  addEventListener(type: "abort", listener: () => void, options?: { once?: boolean }): void;
}
declare function setTimeout(handler: () => void, ms?: number): unknown;
declare function clearTimeout(id: unknown): void;
/** The API client (#208) aborts requests that take too long. */
declare class AbortController {
  readonly signal: AbortSignal;
  abort(): void;
}
