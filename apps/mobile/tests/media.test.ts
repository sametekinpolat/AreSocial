import { mediaUrl, uploadUrl } from "@/lib/media";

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
