import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { MediaRejectedError, processImage } from "@/lib/media/process-image";
import { checkMediaFile, describeTypes, MEDIA_RULES } from "@aresocial/shared/validations/media";
import { displayVariant, mediaIdOfKey, renditionKey, sourceKey, srcSet } from "@/lib/media/keys";

const solid = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: { r: 10, g: 120, b: 200 } } });

/** An animation with plain frames of alternating colour, so that large ones stay quick to make. */
async function animation(width: number, height: number, frames: number, format: "gif" | "webp" = "gif"): Promise<Buffer> {
  const frame = width * height * 3;
  const pixels = Buffer.alloc(frame * frames);
  for (let i = 1; i < frames; i += 2) pixels.fill(200, i * frame, (i + 1) * frame);
  const stacked = sharp(pixels, { raw: { width, height: height * frames, channels: 3, pageHeight: height }, limitInputPixels: false });
  return format === "gif" ? stacked.gif({ effort: 1 }).toBuffer() : stacked.webp({ effort: 0 }).toBuffer();
}

async function rejection(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof MediaRejectedError) return error.reason;
    throw error;
  }
  throw new Error("expected a rejection");
}

/** A valid PNG header claiming `width` × `height`, with no pixel data behind it. */
function pngBomb(width: number, height: number): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", Buffer.alloc(16)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

describe("processImage", () => {
  it("re-encodes to WebP without any of the source's metadata", async () => {
    const input = await solid(800, 600)
      .withExif({ IFD0: { Artist: "secret-name", Copyright: "gps-and-more" } })
      .jpeg()
      .toBuffer();
    expect(input.includes("secret-name")).toBe(true);

    const result = await processImage("POST_IMAGE", input);
    expect(result.detectedMime).toBe("image/jpeg");
    for (const r of result.renditions) {
      expect(r.mime).toBe("image/webp");
      const meta = await sharp(r.body).metadata();
      expect(meta.format).toBe("webp");
      expect(meta.exif).toBeUndefined();
      expect(r.body.includes("secret-name")).toBe(false);
    }
  });

  it("drops data smuggled after the image (polyglots)", async () => {
    const png = await solid(400, 300).png().toBuffer();
    const polyglot = Buffer.concat([png, Buffer.from("<script>alert(document.cookie)</script>")]);

    const result = await processImage("POST_IMAGE", polyglot);
    expect(result.renditions.every((r) => !r.body.includes("<script>"))).toBe(true);
  });

  it("goes by the file's bytes, not its claimed type", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect(await rejection(processImage("POST_IMAGE", svg))).toMatch(/supported image/);
    expect(await rejection(processImage("POST_IMAGE", Buffer.from("MZ\x90\x00 not an image")))).toMatch(/supported image/);

    // A real GIF is fine for posts but not for avatars.
    const gif = await solid(64, 64).gif().toBuffer();
    expect((await processImage("POST_IMAGE", gif)).detectedMime).toBe("image/gif");
    expect(await rejection(processImage("AVATAR", gif))).toMatch(/supported image/);
  });

  it("refuses decompression bombs from the header alone", async () => {
    const bomb = pngBomb(100_000, 100_000);
    expect(bomb.byteLength).toBeLessThan(200);
    expect(await rejection(processImage("POST_IMAGE", bomb))).toMatch(/too large|couldn't be read/);
  });

  it("rejects truncated or corrupt images", async () => {
    const jpeg = await solid(400, 300).jpeg().toBuffer();
    expect(await rejection(processImage("POST_IMAGE", jpeg.subarray(0, 200)))).toBeTruthy();
  });

  it("crops avatars and banners to fixed sizes and never upscales photos", async () => {
    const input = await solid(1000, 700).jpeg().toBuffer();

    const avatar = await processImage("AVATAR", input);
    expect(avatar.renditions.map((r) => [r.name, r.width, r.height])).toEqual([
      ["sm", 96, 96],
      ["md", 256, 256],
      ["lg", 512, 512],
    ]);

    const banner = await processImage("BANNER", input);
    expect(banner.renditions.map((r) => [r.width, r.height])).toEqual([
      [960, 320],
      [1920, 640],
    ]);

    const small = await processImage("POST_IMAGE", await solid(300, 200).png().toBuffer());
    expect(small.renditions.map((r) => [r.name, r.width, r.height])).toEqual([["sm", 300, 200]]);
  });

  it("applies EXIF orientation before measuring", async () => {
    const rotated = await solid(400, 200).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    const result = await processImage("POST_IMAGE", rotated);
    expect([result.width, result.height]).toEqual([200, 400]);
    expect([result.renditions[0].width, result.renditions[0].height]).toEqual([200, 400]);
  });
});

describe("processImage with animations", () => {
  const limits = MEDIA_RULES.POST_IMAGE.animation!;

  it.each(["gif", "webp"] as const)("keeps an animated %s moving and saves the height of one frame", async (format) => {
    const result = await processImage("POST_IMAGE", await animation(64, 48, 10, format));
    expect([result.width, result.height]).toEqual([64, 48]);
    expect(result.renditions.map((r) => [r.name, r.width, r.height])).toEqual([["sm", 64, 48]]);

    const meta = await sharp(result.renditions[0].body, { animated: true }).metadata();
    expect([meta.pages, meta.pageHeight]).toEqual([10, 48]);
  });

  it("accepts an animation with more pixels in total than a photo may have", async () => {
    const frames = 170;
    expect(640 * 480 * frames).toBeGreaterThan(MEDIA_RULES.POST_IMAGE.maxPixels);

    const result = await processImage("POST_IMAGE", await animation(640, 480, frames));
    expect([result.width, result.height]).toEqual([640, 480]);
    expect((await sharp(result.renditions[0].body).metadata()).pages).toBe(frames);
  }, 60_000);

  it("refuses one above the animation limit and says what to do", async () => {
    const frames = Math.floor(limits.maxPixels / (1280 * 720)) + 1;
    expect(await rejection(processImage("POST_IMAGE", await animation(1280, 720, frames)))).toBe(
      "That animation is too long or too large. Try a shorter or smaller one."
    );
  }, 60_000);

  it("cuts one with too many frames", async () => {
    const result = await processImage("POST_IMAGE", await animation(16, 12, limits.maxFrames + 20));
    expect([result.width, result.height]).toEqual([16, 12]);
    expect((await sharp(result.renditions[0].body).metadata()).pages).toBe(limits.maxFrames);
  });

  it("makes no size wider than the animation limit, unlike for photos", async () => {
    const moving = await processImage("POST_IMAGE", await animation(2100, 90, 2));
    expect(moving.renditions.map((r) => r.width)).toEqual([640, 1280]);

    const still = await processImage("POST_IMAGE", await solid(2100, 90).webp().toBuffer());
    expect(still.renditions.map((r) => r.width)).toEqual([640, 1280, 2048]);
  });

  it("flattens an animated WebP where only stills are allowed", async () => {
    const avatar = await processImage("AVATAR", await animation(64, 48, 3, "webp"));
    expect([avatar.width, avatar.height]).toEqual([64, 48]);
    expect((await sharp(avatar.renditions[0].body).metadata()).pages ?? 1).toBe(1);
  });
});

describe("media rules and keys", () => {
  it("checks picked files against the purpose's limits", () => {
    expect(checkMediaFile("AVATAR", { type: "image/png", size: 1000 })).toBeNull();
    expect(checkMediaFile("AVATAR", { type: "image/svg+xml", size: 1000 })).toMatch(/isn't supported/);
    expect(checkMediaFile("AVATAR", { type: "image/png", size: 0 })).toMatch(/empty/);
    expect(checkMediaFile("POST_IMAGE", { type: "image/png", size: MEDIA_RULES.POST_IMAGE.maxBytes + 1 })).toMatch(/over 15 MB/);
    expect(describeTypes("AVATAR")).toBe("JPG, PNG, WebP or AVIF");
  });

  it("builds keys from ids only and picks the display rendition", () => {
    expect(sourceKey("u1", "m1")).toBe("uploads/u1/m1");
    expect(renditionKey("AVATAR", "m1", "md", "webp")).toBe("avatars/m1/md.webp");

    const variants = {
      sm: { key: "posts/m/sm.webp", width: 640, height: 480, bytes: 1, mime: "image/webp" },
      lg: { key: "posts/m/lg.webp", width: 2048, height: 1536, bytes: 1, mime: "image/webp" },
    };
    expect(displayVariant("POST_IMAGE", variants)?.key).toBe("posts/m/lg.webp");
    expect(displayVariant("AVATAR", { sm: variants.sm })?.key).toBe("posts/m/sm.webp");
    expect(displayVariant("POST_IMAGE", null)).toBeNull();

    process.env.MEDIA_PUBLIC_BASE_URL = "https://media.test/";
    expect(srcSet(variants)).toBe("https://media.test/posts/m/sm.webp 640w, https://media.test/posts/m/lg.webp 2048w");
  });
});

describe("mediaIdOfKey", () => {
  const id = "0b0c8f8e-4c1a-4a43-9d7e-1f2a3b4c5d6e";
  const user = "11111111-2222-4333-8444-555555555555";

  it("reads the media id from keys this app makes", () => {
    expect(mediaIdOfKey("UPLOAD", sourceKey(user, id))).toBe(id);
    expect(mediaIdOfKey("MEDIA", renditionKey("POST_IMAGE", id, "md", "webp"))).toBe(id);
    expect(mediaIdOfKey("MEDIA", renditionKey("AVATAR", id, "sm", "webp"))).toBe(id);
  });

  it("ignores keys it didn't make", () => {
    expect(mediaIdOfKey("MEDIA", "readme.txt")).toBeNull();
    expect(mediaIdOfKey("MEDIA", `other/${id}/md.webp`)).toBeNull();
    expect(mediaIdOfKey("MEDIA", `posts/not-a-uuid/md.webp`)).toBeNull();
    expect(mediaIdOfKey("UPLOAD", `uploads/${user}/${id}/extra`)).toBeNull();
    expect(mediaIdOfKey("UPLOAD", `posts/${id}/md.webp`)).toBeNull();
  });
});
