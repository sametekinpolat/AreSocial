import { defineConfig, devices } from "@playwright/test";
import { loadEnv } from "vite";
import { E2E, resolveTestEnv } from "./tests/integration/test-env";

/**
 * End-to-end tests: a production build of the app on its own port, its
 * own build folder and its own database (see tests/integration/test-env.ts).
 */
const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;
const { databaseUrl, redisUrl } = resolveTestEnv({ ...loadEnv("test", process.cwd(), ""), ...process.env }, E2E);

const AUTH_SECRET = process.env.E2E_AUTH_SECRET || "e2e-only-secret-not-used-anywhere-else-000000";

// Global setup and the seed script read these. The seed encrypts the
// admin's authenticator secret (#348) with a key derived from AUTH_SECRET,
// so it needs the server's.
process.env.DATABASE_URL = databaseUrl;
process.env.REDIS_URL = redisUrl;
process.env.AUTH_SECRET = AUTH_SECRET;

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // CI's job summary is made from the JSON report (scripts/e2e-summary.mjs).
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }], ["json", { outputFile: "test-results/results.json" }]] : [["list"], ["html", { open: "never" }]],
  timeout: 30_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /.*\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testMatch: /.*\.spec\.ts/,
      dependencies: ["setup"],
    },
  ],
  webServer: {
    command: `pnpm exec prisma migrate deploy && pnpm exec next build && pnpm exec next start -p ${PORT}`,
    url: BASE_URL,
    timeout: 300_000,
    reuseExistingServer: !process.env.CI,
    stdout: "pipe",
    env: {
      // Like the deployed server, so a time that depends on the server's zone shows up here (#360).
      TZ: "UTC",
      DATABASE_URL: databaseUrl,
      REDIS_URL: redisUrl,
      NEXT_DIST_DIR: ".next-e2e",
      AUTH_SECRET,
      AUTH_TRUST_HOST: "true",
      AUTH_URL: BASE_URL,
      NEXT_PUBLIC_APP_URL: BASE_URL,
      // Seeded photos need a public media address to render (#109). The files
      // don't exist; the cards and the viewer only need their URLs.
      MEDIA_PUBLIC_BASE_URL: "https://media.e2e.test",
      // Empty SMTP settings win over .env, so no real email is ever sent.
      SMTP_HOST: "",
      SMTP_PORT: "",
      SMTP_USER: "",
      SMTP_PASSWORD: "",
      // A closed-beta list in .env (#249) would refuse every test sign-up.
      BETA_ALLOWED_EMAILS: "",
      // Fake GitHub keys, so "Connect GitHub" is offered (#147). Tests stop
      // the browser at github.com; nothing is ever sent to GitHub.
      AUTH_GITHUB_ID: "e2e-github-client-id",
      AUTH_GITHUB_SECRET: "e2e-github-client-secret",
      // Staff verification (#138) checks addresses on this domain.
      UNIVERSITY_STAFF_EMAIL_DOMAINS: "staff.e2e.test",
      // University-only sign-up (#274): e2e addresses count as the university's.
      UNIVERSITY_EMAIL_DOMAINS: "e2e.test,staff.e2e.test",
    },
  },
});
