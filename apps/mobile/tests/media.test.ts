import { PixelRatio } from "react-native";
import { fittingFile, fullSizeFile, mediaUrl, previewFile, uploadUrl } from "@/lib/media";

jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));

describe("mediaUrl", () => {
  it("loads local media through the dev server in development", () => {
    expect(mediaUrl("http://localhost:8333/arel-media/posts/p1/md.webp", true)).toBe(
      "http://192.168.1.20:3000/api/dev/media/arel-media/posts/p1/md.webp"
    );
    expect(mediaUrl("http://127.0.0.1:8333/arel-media/a.webp", true)).toBe("http://192.168.1.20:3000/api/dev/media/arel-media/a.webp");
  });

  it("leaves other addresses alone", () => {
    expect(mediaUrl("https://cdn.aresocial.app/posts/p1/md.webp", true)).toBe("https://cdn.aresocial.app/posts/p1/md.webp");
    expect(mediaUrl("https://localhost.example.com/a.webp", true)).toBe("https://localhost.example.com/a.webp");
  });

  it("never rewrites in release builds", () => {
    expect(mediaUrl("http://localhost:8333/arel-media/a.webp", false)).toBe("http://localhost:8333/arel-media/a.webp");
  });
});

describe("uploadUrl", () => {
  const signed = "?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Signature=abc";

  it("sends local uploads through the dev server in development, signature included", () => {
    expect(uploadUrl(`http://localhost:8333/arel-uploads/uploads/u1/m1${signed}`, true)).toBe(
      `http://192.168.1.20:3000/api/dev/uploads/arel-uploads/uploads/u1/m1${signed}`
    );
    expect(uploadUrl(`http://127.0.0.1:8333/arel-uploads/uploads/u1/m1${signed}`, true)).toBe(
      `http://192.168.1.20:3000/api/dev/uploads/arel-uploads/uploads/u1/m1${signed}`
    );
  });

  it("leaves real storage addresses alone", () => {
    const s3 = `https://arel-uploads.s3.eu-central-1.amazonaws.com/uploads/u1/m1${signed}`;
    expect(uploadUrl(s3, true)).toBe(s3);
  });

  it("never rewrites in release builds", () => {
    const local = `http://localhost:8333/arel-uploads/uploads/u1/m1${signed}`;
    expect(uploadUrl(local, false)).toBe(local);
  });
});

describe("choosing a photo's file (#431)", () => {
  const file = (w: number) => `https://cdn.example.com/${w}.webp`;
  const photo = (width: number | null, height: number | null, widths = [640, 1280, 2048]) => ({
    url: file(widths.at(-1)!),
    srcSet: widths.length > 1 ? widths.map((w) => `${file(w)} ${w}w`).join(", ") : null,
    width,
    height,
  });
  /** A card's strip on a common phone. */
  const card = { width: 330, height: 247.5 };
  const screenBox = { width: 360, height: 800 };
  const density = (value: number) => jest.spyOn(PixelRatio, "getPixelSizeForLayoutSize").mockImplementation((dp) => Math.round(dp * value));

  beforeEach(() => density(3));
  afterEach(() => jest.restoreAllMocks());

  it("covers the width the photo is drawn at, for any shape", () => {
    expect(fittingFile(photo(2048, 1536), card)).toBe(file(1280)); // 990 px
    expect(fittingFile(photo(2048, 2048), card)).toBe(file(1280)); // 743 px
    expect(fittingFile(photo(2048, 2731), card)).toBe(file(640)); // 557 px
    expect(fittingFile(photo(2048, 1536), screenBox)).toBe(file(1280)); // 1080 px
  });

  it("follows the screen's density", () => {
    density(1.5);
    expect(fittingFile(photo(2048, 1536), card)).toBe(file(640));
    density(4);
    expect(fittingFile(photo(2048, 1536), card)).toBe(file(2048));
  });

  it("takes the largest when none covers the width", () => {
    expect(fittingFile(photo(1280, 960, [640, 1280]), { width: 1000, height: 1000 })).toBe(file(1280));
  });

  it("uses the width of the space when the photo's size is unknown", () => {
    expect(fittingFile(photo(null, null), card)).toBe(file(1280));
  });

  it("uses the only file there is", () => {
    const small = photo(500, 400, [500]);
    expect([previewFile(small), fittingFile(small, card), fullSizeFile(small)]).toEqual([file(500), file(500), file(500)]);
  });

  it("previews with the smallest file, whatever the order", () => {
    expect(previewFile(photo(2048, 1536, [2048, 640, 1280]))).toBe(file(640));
  });

  it("zooms into the largest file, or a smaller one for a very tall photo", () => {
    expect(fullSizeFile(photo(2048, 1536))).toBe(file(2048));
    expect(fullSizeFile(photo(2048, 12_800))).toBe(file(2048)); // exactly 100 MB
    expect(fullSizeFile(photo(2048, 16_000))).toBe(file(1280));
    expect(fullSizeFile(photo(null, null))).toBeNull();
  });
});
