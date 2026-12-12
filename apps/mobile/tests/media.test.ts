import { mediaUrl } from "@/lib/media";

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
