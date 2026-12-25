import { describe, expect, it } from "vitest";
import { networkKey } from "@/lib/network-key";

describe("networkKey (#406)", () => {
  it("keeps an IPv4 address, however it is written", () => {
    expect(networkKey("203.0.113.7")).toBe("203.0.113.7");
    expect(networkKey("::ffff:203.0.113.7")).toBe("203.0.113.7");
  });

  it("gives every address in an IPv6 /64 block the same key", () => {
    const block = networkKey("2001:db8:1:2::1");
    for (const ip of ["2001:DB8:1:2:ffff:ffff:ffff:ffff", "2001:0db8:0001:0002::", "2001:db8:1:2:3:4:203.0.113.7"]) {
      expect(networkKey(ip)).toBe(block);
    }
    expect(networkKey("2001:db8:1:3::1")).not.toBe(block);
  });

  it("fills in shortened addresses", () => {
    expect(networkKey("2001:db8::1")).toBe(networkKey("2001:db8:0:0:9::"));
    expect(networkKey("::1")).toBe("0:0:0:0::/64");
    expect(networkKey("fe80::1%eth0")).toBe("fe80:0:0:0::/64");
  });

  it("leaves anything else as it is", () => {
    expect(networkKey("unknown")).toBe("unknown");
  });
});
