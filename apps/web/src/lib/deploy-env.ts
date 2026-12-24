/**
 * Settings a deployed server can't run without (#249). Checked once at
 * startup by the web server (instrumentation.ts) and the media worker, but
 * only where DEPLOY_ENV is set (staging or production). Local development,
 * CI and the e2e build leave it unset and keep their fallbacks.
 *
 * Each process has its own list (#449): it stops for a setting it needs, and
 * never for one that only the other process uses.
 */

type Env = Record<string, string | undefined>;

export type DeployRole = "web" | "worker";

const PROCESS: Record<DeployRole, string> = { web: "web server", worker: "media worker" };

/** Needed by both. Grouped so the error says what each missing variable is for. */
const SHARED: Record<string, string[]> = {
  database: ["DATABASE_URL"],
  redis: ["REDIS_URL"],
  "app links": ["NEXT_PUBLIC_APP_URL"],
  email: ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM_EMAIL"],
  "media storage": [
    "S3_ENDPOINT",
    "S3_REGION",
    "S3_ACCESS_KEY_ID",
    "S3_SECRET_ACCESS_KEY",
    "S3_UPLOAD_BUCKET",
    "S3_MEDIA_BUCKET",
    "S3_VAULT_BUCKET",
    "MEDIA_PUBLIC_BASE_URL",
  ],
};

const REQUIRED: Record<DeployRole, Record<string, string[]>> = {
  web: {
    ...SHARED,
    "web sign-in": ["AUTH_SECRET", "AUTH_URL"],
    "mobile sign-in": ["MOBILE_JWT_KEYS"],
    "two-factor secrets": ["TWO_FACTOR_ENCRYPTION_KEY"],
    // Read by scripts/media-setup.ts, which only warns; checked here so a
    // deploy without it still fails.
    "storage setup": ["APP_ORIGIN"],
  },
  worker: SHARED,
};

const DEPLOY_ENVS = ["staging", "production"];

/** Missing variables as "NAME (purpose)", empty when everything is set. */
export function missingDeployEnv(role: DeployRole, env: Env = process.env): string[] {
  return Object.entries(REQUIRED[role]).flatMap(([purpose, names]) =>
    names.filter((name) => !env[name]?.trim()).map((name) => `${name} (${purpose})`)
  );
}

/** Throws when DEPLOY_ENV is set and this process is missing a setting it needs. */
export function checkDeployEnv(role: DeployRole, env: Env = process.env): void {
  const deployEnv = env.DEPLOY_ENV?.trim();
  if (!deployEnv) return;
  if (!DEPLOY_ENVS.includes(deployEnv)) {
    throw new Error(`DEPLOY_ENV must be one of ${DEPLOY_ENVS.join(", ")}, not "${deployEnv}".`);
  }
  const missing = missingDeployEnv(role, env);
  if (missing.length) {
    throw new Error(`Missing settings for the ${deployEnv} ${PROCESS[role]}: ${missing.join(", ")}. See docs/deployment.md.`);
  }
}
