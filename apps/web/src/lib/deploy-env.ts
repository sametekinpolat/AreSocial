/**
 * Settings a deployed server can't run without (#249). Checked once at
 * startup by the web server (instrumentation.ts), the media worker and the
 * storage setup (scripts/media-setup.ts, in the "jobs" container), but only
 * where DEPLOY_ENV is set (staging or production). Local development, CI and
 * the e2e build leave it unset and keep their fallbacks.
 *
 * Each process has its own list (#449): it stops for a setting it needs, and
 * never for one that only another process uses. deploy/docker-compose.yml
 * gives each container its settings, so a new one goes there as well.
 */

type Env = Record<string, string | undefined>;

export type DeployRole = "web" | "worker" | "jobs";

const PROCESS: Record<DeployRole, string> = { web: "web server", worker: "media worker", jobs: "setup jobs" };

/** Needed by all. Grouped so the error says what each missing variable is for. */
const APP: Record<string, string[]> = {
  database: ["DATABASE_URL"],
  redis: ["REDIS_URL"],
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

/** Needed by the web server and the worker. */
const SERVER: Record<string, string[]> = {
  ...APP,
  "app links": ["NEXT_PUBLIC_APP_URL"],
  email: ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM_EMAIL"],
};

const REQUIRED: Record<DeployRole, Record<string, string[]>> = {
  web: {
    ...SERVER,
    "web sign-in": ["AUTH_SECRET", "AUTH_URL"],
    "mobile sign-in": ["MOBILE_JWT_KEYS"],
    "two-factor secrets": ["TWO_FACTOR_ENCRYPTION_KEY"],
  },
  worker: SERVER,
  jobs: { ...APP, "storage setup": ["APP_ORIGIN"] },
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
