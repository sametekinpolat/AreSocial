import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PUT } from "@/app/api/dev/uploads/[...path]/route";

const SIGNED = "?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=a%2Fb&X-Amz-SignedHeaders=content-length%3Bcontent-type%3Bhost&X-Amz-Signature=abc";

const put = (pathAndQuery: string, body = "bytes", type = "image/jpeg") =>
  PUT(
    new Request(`http://192.168.1.20:3000/api/dev/uploads${pathAndQuery}`, {
      method: "PUT",
      headers: { "content-type": type },
      body,
    })
  );

describe("dev upload passthrough", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("S3_ENDPOINT", "http://localhost:8333");
    vi.stubEnv("S3_PUBLIC_ENDPOINT", "");
    vi.stubEnv("S3_UPLOAD_BUCKET", "arel-uploads");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sends the presigned PUT on to the store, unchanged", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    const res = await put(`/arel-uploads/uploads/u1/m1${SIGNED}`);
    expect(res.status).toBe(200);
    const [target, init] = fetchMock.mock.calls[0];
    expect(target).toBe(`http://localhost:8333/arel-uploads/uploads/u1/m1${SIGNED}`);
    expect(init.method).toBe("PUT");
    expect(init.headers).toEqual({ "content-type": "image/jpeg" });
    expect(new TextDecoder().decode(init.body)).toBe("bytes");
  });

  it("uses the endpoint uploads are signed for", async () => {
    vi.stubEnv("S3_PUBLIC_ENDPOINT", "http://127.0.0.1:9000");
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    await put(`/arel-uploads/uploads/u1/m1${SIGNED}`);
    expect(fetchMock.mock.calls[0][0]).toMatch(/^http:\/\/127\.0\.0\.1:9000\/arel-uploads\//);
  });

  it("passes the store's refusal back", async () => {
    fetchMock.mockResolvedValue(new Response("<Error>SignatureDoesNotMatch</Error>", { status: 403 }));
    const res = await put(`/arel-uploads/uploads/u1/m1${SIGNED}`);
    expect(res.status).toBe(403);
    expect(await res.text()).toBe("");
  });

  it("answers 502 when the store is down", async () => {
    fetchMock.mockRejectedValue(new Error("ECONNREFUSED"));
    expect((await put(`/arel-uploads/uploads/u1/m1${SIGNED}`)).status).toBe(502);
  });

  it("only writes presigned uploads into the upload bucket", async () => {
    for (const path of [
      `/arel-media/posts/p1/md.webp${SIGNED}`,
      `/arel-vault/x${SIGNED}`,
      `/arel-uploads/../arel-media/x${SIGNED}`,
      `/arel-uploads${SIGNED}`,
      "/arel-uploads/uploads/u1/m1",
    ]) {
      expect((await put(path)).status).toBe(404);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("doesn't exist outside development", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect((await put(`/arel-uploads/uploads/u1/m1${SIGNED}`)).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
