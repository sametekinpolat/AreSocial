import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/dev/media/[...path]/route";

const call = (path: string[], headers: Record<string, string> = {}) =>
  GET(new Request("http://192.168.1.20:3000/api/dev/media/x", { headers }), { params: Promise.resolve({ path }) });

const image = (status = 200, type = "image/webp") =>
  new Response("bytes", { status, headers: { "content-type": type, "content-length": "5", etag: '"abc"', "set-cookie": "s=1" } });

describe("dev media passthrough", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("MEDIA_PUBLIC_BASE_URL", "http://localhost:8333/arel-media");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("serves a rendition from the public media bucket", async () => {
    fetchMock.mockResolvedValue(image());
    const res = await call(["arel-media", "posts", "d59662eb", "md.webp"]);
    expect(fetchMock).toHaveBeenCalledWith("http://localhost:8333/arel-media/posts/d59662eb/md.webp", expect.objectContaining({ redirect: "error" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/webp");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("passes Range through, so video can seek", async () => {
    fetchMock.mockResolvedValue(
      new Response("by", { status: 206, headers: { "content-type": "video/mp4", "content-range": "bytes 0-1/5" } })
    );
    const res = await call(["arel-media", "posts", "v1", "video.mp4"], { range: "bytes=0-1" });
    expect(fetchMock.mock.calls[0][1].headers).toEqual({ range: "bytes=0-1" });
    expect(res.status).toBe(206);
    expect(res.headers.get("content-range")).toBe("bytes 0-1/5");
  });

  it("doesn't exist outside development", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect((await call(["arel-media", "posts", "a.webp"])).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("only reads under the media base path", async () => {
    for (const path of [["arel-uploads", "u1", "raw"], ["arel-vault", "x"], ["arel-media", "..", "arel-vault", "x"], ["arel-media", "a b"]]) {
      expect((await call(path)).status).toBe(404);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("only passes back images and video", async () => {
    fetchMock.mockResolvedValue(image(200, "text/html"));
    expect((await call(["arel-media", "posts", "a.html"])).status).toBe(404);
  });

  it("answers 404 for missing files and 502 when the store is down", async () => {
    fetchMock.mockResolvedValueOnce(image(404));
    expect((await call(["arel-media", "posts", "gone.webp"])).status).toBe(404);
    fetchMock.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    expect((await call(["arel-media", "posts", "a.webp"])).status).toBe(502);
  });
});
