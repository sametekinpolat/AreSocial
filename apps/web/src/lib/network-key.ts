import { isIPv6 } from "node:net";

/**
 * What a per-network limit counts (#406). An IPv4 address stands for itself.
 * One device or household gets a whole IPv6 /64 and can change address inside
 * it at will, so the block counts as one network.
 */
export function networkKey(ip: string): string {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) return mapped[1];
  if (!isIPv6(ip)) return ip;

  const [head, tail] = ip.toLowerCase().split("%")[0].split("::");
  const left = head ? head.split(":") : [];
  // An IPv4 ending ("::1.2.3.4") fills the last two of the eight groups.
  const right = tail ? tail.split(":").flatMap((group) => (group.includes(".") ? ["0", "0"] : [group])) : [];
  const groups = tail === undefined ? left : [...left, ...Array<string>(8 - left.length - right.length).fill("0"), ...right];
  return `${groups.slice(0, 4).map((group) => parseInt(group, 16).toString(16)).join(":")}::/64`;
}
