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
