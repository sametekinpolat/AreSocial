import { describe, expect, it } from "vitest";
import { cn, formatKarma, postPath, slugify } from "@/lib/utils";
import { normalizeUsername } from "@/lib/username";

describe("cn", () => {
  it("merges conflicting tailwind classes, last one wins", () => {
    expect(cn("p-2 text-sm", false && "hidden", "p-4")).toBe("text-sm p-4");
  });
});

describe("formatKarma", () => {
  it.each([
    [0, "0"],
    [999, "999"],
    [-999, "-999"],
    [1250, "1.2k"],
    [15_400, "15.4k"],
    [1_500_000, "1.5m"],
    [-1250, "-1.2k"],
  ])("%i → %s", (n, expected) => {
    expect(formatKarma(n)).toBe(expected);
  });
});

describe("slugify", () => {
  it("lowercases, strips punctuation and joins words with underscores", () => {
    expect(slugify("  Hello, World! How are you?  ")).toBe("hello_world_how_are_you");
  });

  it("falls back to 'post' when nothing usable is left", () => {
    expect(slugify("!!!")).toBe("post");
    expect(slugify("___")).toBe("post");
  });

  it("drops underscores at both ends only, and stays fast on long runs of them (#419)", () => {
    expect(slugify("__ snake_case__name _")).toBe("snake_case__name");
    const run = "_".repeat(200_000);
    const start = performance.now();
    expect(slugify(`${run}a${run}b${run}`)).toBe(`a${run}b`);
    expect(performance.now() - start).toBeLessThan(1000);
    expect(slugify("")).toBe("post");
  });
});

describe("slugify with Turkish and other accented letters (#494)", () => {
  it.each([
    ["Öğrenci işleri çok yavaş", "ogrenci_isleri_cok_yavas"],
    ["Üşüdüm, kütüphane neden soğuk?", "usudum_kutuphane_neden_soguk"],
    ["çğıöşü ÇĞIÖŞÜ", "cgiosu_cgiosu"],
    ["IŞIK İzmir ığdır", "isik_izmir_igdir"],
    ["Çığ", "cig"],
    ["Café Straße Østerbro", "cafe_strasse_osterbro"],
  ])("%j → %s", (title, slug) => {
    expect(slugify(title)).toBe(slug);
    // The same title typed as plain letters plus separate accents.
    expect(slugify(title.normalize("NFD"))).toBe(slug);
  });

  it("keeps the addresses that titles with signs have today", () => {
    expect(slugify("Nike™ shoes")).toBe("nike_shoes");
    expect(slugify("E=mc² explained")).toBe("emc_explained");
    expect(slugify("Wait… what?")).toBe("wait_what");
  });

  it("falls back to 'post' for other scripts", () => {
    expect(slugify("Привет")).toBe("post");
    expect(slugify("日本語")).toBe("post");
  });
});

describe("postPath", () => {
  it("builds the canonical post URL", () => {
    expect(postPath("arel", "abc123", "My first post")).toBe("/communities/arel/comments/abc123/my_first_post");
  });
});

describe("normalizeUsername", () => {
  it.each([
    ["ada", "ada"],
    ["  ada  ", "ada"],
    ["@ada", "ada"],
    ["u/ada", "ada"],
    ["U/Ada", "Ada"],
    [" @ ada ", "ada"],
  ])("%j → %s", (raw, expected) => {
    expect(normalizeUsername(raw)).toBe(expected);
  });

  it("strips only one prefix", () => {
    expect(normalizeUsername("@@ada")).toBe("@ada");
  });
});
