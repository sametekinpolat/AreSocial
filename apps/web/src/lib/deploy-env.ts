/**
 * Settings a deployed server can't run without (#249). Checked once at
 * startup by the web server (instrumentation.ts) and the media worker, but
 * only where DEPLOY_ENV is set (staging or production). Local development,
 * CI and the e2e build leave it unset and keep their fallbacks.
 */

type Env = Record<string, string | undefined>;

/** Grouped so the error says what each missing variable is for. */
const REQUIRED: Record<string, string[]> = {
  database: ["DATABASE_URL"],
  redis: ["REDIS_URL"],
  "web sign-in": ["AUTH_SECRET", "AUTH_URL", "NEXT_PUBLIC_APP_URL"],
  "mobile sign-in": ["MOBILE_JWT_KEYS"],
  "two-factor secrets": ["TWO_FACTOR_ENCRYPTION_KEY"],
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
    "APP_ORIGIN",
  ],
};

const DEPLOY_ENVS = ["staging", "production"];

/** Missing variables as "NAME (purpose)", empty when everything is set. */
export function missingDeployEnv(env: Env = process.env): string[] {
  return Object.entries(REQUIRED).flatMap(([purpose, names]) =>
    names.filter((name) => !env[name]?.trim()).map((name) => `${name} (${purpose})`)
  );
}

/** Throws when DEPLOY_ENV is set and the server is missing a required setting. */
export function checkDeployEnv(env: Env = process.env): void {
  const deployEnv = env.DEPLOY_ENV?.trim();
  if (!deployEnv) return;
  if (!DEPLOY_ENVS.includes(deployEnv)) {
    throw new Error(`DEPLOY_ENV must be one of ${DEPLOY_ENVS.join(", ")}, not "${deployEnv}".`);
  }
  const missing = missingDeployEnv(env);
  if (missing.length) {
    throw new Error(`Missing settings for ${deployEnv}: ${missing.join(", ")}. See docs/deployment.md.`);
  }
}
