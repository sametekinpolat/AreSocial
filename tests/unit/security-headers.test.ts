import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, securityHeaders } from "@/lib/security-headers";
import { formatBytes, mediaQuota } from "@/lib/media/config";

const directive = (csp: string, name: string) => csp.split("; ").find((d) => d.startsWith(`${name} `));

describe("content security policy", () => {
  const local = {
    NODE_ENV: "development",
    MEDIA_PUBLIC_BASE_URL: "http://localhost:8333/arel-media",
    S3_ENDPOINT: "http://localhost:8333",
  };

  it("lets images and uploads reach only the app, the media domain and storage", () => {
    const csp = contentSecurityPolicy({
      NODE_ENV: "production",
      MEDIA_PUBLIC_BASE_URL: "https://media.aresocial.app/",
      S3_ENDPOINT: "http://minio:9000",
      S3_PUBLIC_ENDPOINT: "https://uploads.aresocial.app",
    });
    expect(directive(csp, "img-src")).toBe(
      "img-src 'self' data: blob: https://media.aresocial.app https://uploads.aresocial.app https://avatars.githubusercontent.com"
    );
    expect(directive(csp, "connect-src")).toBe("connect-src 'self' https://uploads.aresocial.app");
    expect(directive(csp, "script-src")).toBe("script-src 'self' 'unsafe-inline'");
    expect(directive(csp, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(csp, "object-src")).toBe("object-src 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("falls back to AWS S3 bucket hosts and allows dev tooling only in development", () => {
    const aws = contentSecurityPolicy({ NODE_ENV: "production", MEDIA_PUBLIC_BASE_URL: "https://cdn.example.com" });
    expect(directive(aws, "connect-src")).toBe("connect-src 'self' https://*.amazonaws.com");

    const dev = contentSecurityPolicy(local);
    expect(directive(dev, "img-src")).toContain("http://localhost:8333");
    expect(directive(dev, "img-src")).not.toContain("/arel-media");
    expect(directive(dev, "script-src")).toContain("'unsafe-eval'");
    expect(directive(dev, "connect-src")).toContain("ws:");
    expect(dev).not.toContain("upgrade-insecure-requests");
  });

  it("ignores a malformed media URL and adds HSTS only in production", () => {
    expect(directive(contentSecurityPolicy({ ...local, MEDIA_PUBLIC_BASE_URL: "not a url" }), "img-src")).not.toContain("not");
    const keys = (env: Record<string, string>) => securityHeaders(env).map((h) => h.key);
    expect(keys(local)).not.toContain("Strict-Transport-Security");
    expect(keys({ ...local, NODE_ENV: "production" })).toEqual(
      expect.arrayContaining(["Content-Security-Policy", "X-Content-Type-Options", "X-Frame-Options", "Strict-Transport-Security"])
    );
  });
});

describe("upload quota settings", () => {
  it("has defaults, reads the environment, and formats limits", () => {
    const saved = { ...process.env };
    delete process.env.MEDIA_USER_STORAGE_MB;
    process.env.MEDIA_USER_DAILY_UPLOADS = "nonsense";
    expect(mediaQuota()).toEqual({ storageBytes: 2048 * 1024 * 1024, dailyBytes: 500 * 1024 * 1024, dailyUploads: 300 });
    process.env.MEDIA_USER_STORAGE_MB = "512";
    expect(mediaQuota().storageBytes).toBe(512 * 1024 * 1024);
    process.env = saved;
    expect(formatBytes(2048 * 1024 * 1024)).toBe("2 GB");
    expect(formatBytes(1536 * 1024 * 1024)).toBe("1.5 GB");
    expect(formatBytes(500 * 1024 * 1024)).toBe("500 MB");
  });
});
