import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";
import { resolveTestEnv } from "./tests/integration/test-env";

/**
 * Integration tests: services against a real Postgres (and Redis when
 * available). See tests/integration/test-env.ts for which database they use.
 */
const { databaseUrl, redisUrl } = resolveTestEnv({ ...loadEnv("test", process.cwd(), ""), ...process.env });

// Set here as well so global setup (which runs in this process) sees them.
process.env.DATABASE_URL = databaseUrl;
process.env.REDIS_URL = redisUrl;

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/integration/**/*.test.ts"],
    environment: "node",
    env: {
      DATABASE_URL: databaseUrl,
      REDIS_URL: redisUrl,
      // No real email, whatever .env says. Without a mail server, emails are sent at once instead of queued (#452).
      SMTP_HOST: "",
      // Signs the session-version proofs; any value works in tests.
      AUTH_SECRET: process.env.AUTH_SECRET || "integration-test-secret",
      // Mobile token keys (#160); test-only values.
      // Session locations (#266) come from MaxMind's test databases.
      GEOIP_DIR: fileURLToPath(new URL("./tests/fixtures/geoip", import.meta.url)),
      // University-only sign-up (#274): the test addresses count as the
      // university's; tests about the rule set the real domains themselves.
      UNIVERSITY_EMAIL_DOMAINS: "example.test,istanbularel.edu.tr,arel.edu.tr",
      MOBILE_JWT_KEYS: "test-current:integration-current-key-0123456789abcdef,test-old:integration-old-key-0123456789abcdef0",
    },
    globalSetup: ["tests/integration/global-setup.ts"],
    setupFiles: ["tests/integration/setup.ts"],
    // It imports "next/server" without an extension, which only Vite resolves (#392).
    server: { deps: { inline: ["next-auth"] } },
    // One shared database: files run one after another.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
