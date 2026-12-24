import { spawn, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { register } from "@/instrumentation";
import { checkDeployEnv, missingDeployEnv } from "@/lib/deploy-env";
import { isBetaAllowed } from "@/lib/beta-access";
import { buildInfo, buildLabel } from "@/lib/build-info";
import { securityHeaders } from "@/lib/security-headers";

const BOTH = [
  "DATABASE_URL", "REDIS_URL", "NEXT_PUBLIC_APP_URL",
  "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM_EMAIL",
  "S3_ENDPOINT", "S3_REGION", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY",
  "S3_UPLOAD_BUCKET", "S3_MEDIA_BUCKET", "S3_VAULT_BUCKET", "MEDIA_PUBLIC_BASE_URL",
];
const WEB_ONLY = ["AUTH_SECRET", "AUTH_URL", "MOBILE_JWT_KEYS", "TWO_FACTOR_ENCRYPTION_KEY", "APP_ORIGIN"];
const filled = (names: string[]): Record<string, string> => Object.fromEntries(names.map((name) => [name, "x"]));
const COMPLETE = { web: filled([...BOTH, ...WEB_ONLY]), worker: filled(BOTH) };
const ROLES = ["web", "worker"] as const;
const names = (missing: string[]) => missing.map((m) => m.split(" ")[0]).sort();

describe("required settings on a deployed server (#249, #449)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(ROLES)("%s: checks nothing without DEPLOY_ENV, so local runs and CI keep their fallbacks", (role) => {
    expect(() => checkDeployEnv(role, {})).not.toThrow();
  });

  it.each(ROLES)("%s: passes with only the settings it needs", (role) => {
    expect(() => checkDeployEnv(role, { ...COMPLETE[role], DEPLOY_ENV: "staging" })).not.toThrow();
  });

  it("asks each process for its own settings and no others", () => {
    expect(names(missingDeployEnv("web", {}))).toEqual([...BOTH, ...WEB_ONLY].sort());
    expect(names(missingDeployEnv("worker", {}))).toEqual([...BOTH].sort());
  });

  it.each([
    ["web", "web server"],
    ["worker", "media worker"],
  ] as const)("%s: names the process, and each missing or blank variable with what it is for", (role, process) => {
    const env = { ...COMPLETE[role], DEPLOY_ENV: "staging", SMTP_PASSWORD: " ", REDIS_URL: undefined };
    expect(() => checkDeployEnv(role, env)).toThrow(
      `Missing settings for the staging ${process}: REDIS_URL (redis), SMTP_PASSWORD (email).`
    );
  });

  it.each(ROLES)("%s: refuses an unknown DEPLOY_ENV", (role) => {
    expect(() => checkDeployEnv(role, { ...COMPLETE[role], DEPLOY_ENV: "prod" })).toThrow(/staging, production/);
  });

  it("stops the web server at startup when a setting only it needs is missing", async () => {
    for (const [name, value] of Object.entries(COMPLETE.web)) vi.stubEnv(name, value);
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("DEPLOY_ENV", "staging");
    vi.stubEnv("AUTH_SECRET", "");
    await expect(register()).rejects.toThrow("staging web server: AUTH_SECRET (web sign-in).");
  });
});

describe("closed beta sign-up (#249)", () => {
  it("lets everyone in when no list is set", () => {
    expect(isBetaAllowed("anyone@example.com", {})).toBe(true);
    expect(isBetaAllowed("anyone@example.com", { BETA_ALLOWED_EMAILS: " , " })).toBe(true);
  });

  it("matches listed addresses and whole domains, ignoring case and spaces", () => {
    const env = { BETA_ALLOWED_EMAILS: " Ada@Example.com , @Uni.edu.tr" };
    expect(isBetaAllowed("ada@example.com", env)).toBe(true);
    expect(isBetaAllowed("STUDENT@uni.edu.tr", env)).toBe(true);
    expect(isBetaAllowed("bob@example.com", env)).toBe(false);
    expect(isBetaAllowed("x@sub.uni.edu.tr", env)).toBe(false);
    expect(isBetaAllowed("ada@example.com.evil.io", env)).toBe(false);
    expect(isBetaAllowed(null, env)).toBe(false);
  });
});

describe("build info and noindex (#249)", () => {
  it("shows the baked-in build, or dev values locally", () => {
    expect(buildLabel(buildInfo({ APP_VERSION: "0.4.0", APP_BUILD: "812", APP_COMMIT: "abc1234" }))).toBe(
      "0.4.0 (812 · abc1234)"
    );
    expect(buildLabel(buildInfo({}))).toBe("dev (0 · local)");
  });

  it("sends X-Robots-Tag only when SITE_NOINDEX is 1", () => {
    const robots = (env: Record<string, string>) => securityHeaders(env).find((h) => h.key === "X-Robots-Tag");
    expect(robots({ SITE_NOINDEX: "1" })?.value).toBe("noindex, nofollow");
    expect(robots({})).toBeUndefined();
  });
});

describe("the staging .env template", () => {
  const deploy = join(__dirname, "../../../../deploy");
  const template = readFileSync(join(deploy, ".env.staging.example"), "utf8");
  const listed = new Set([...template.matchAll(/^#?\s*([A-Z][A-Z0-9_]+)=/gm)].map((m) => m[1]));

  it.each(ROLES)("lists every setting the %s process refuses to start without", (role) => {
    expect(names(missingDeployEnv(role, {})).filter((name) => !listed.has(name))).toEqual([]);
  });

  it("lists every value docker-compose.yml requires from it", () => {
    const compose = readFileSync(join(deploy, "docker-compose.yml"), "utf8");
    const required = [...compose.matchAll(/\$\{([A-Z_]+):\?set in \.env\}/g)].map((m) => m[1]);
    expect(required.length).toBeGreaterThan(0);
    expect([...new Set(required)].filter((name) => !listed.has(name))).toEqual([]);
    expect(listed.has("IMAGE_REPO")).toBe(true);
  });
});

describe("the staging storage service", () => {
  it("serves S3 on every network, so the tunnel reaches it too", () => {
    const compose = readFileSync(join(__dirname, "../../../../deploy/docker-compose.yml"), "utf8");
    const command = compose.match(/exec weed server .*/)?.[0] ?? "";
    expect(command).toContain("-s3.ip.bind=0.0.0.0");
    // -ip.bind would also open the unauthenticated internal ports.
    expect(command).not.toMatch(/ -ip\.bind/);
  });
});

// Runs the real backup.sh with stand-ins for the programs it calls. On Windows
// that needs a shell on the PATH (run the tests from Git Bash).
const noShell = process.platform === "win32" && spawnSync("sh", ["-c", ":"]).error !== undefined;

// Starting many small processes is slow on Windows, hence the longer timeout.
describe.skipIf(noShell)("the database backup script (#249)", { timeout: 60_000 }, () => {
  const NEW = "aresocial-20261223-030000.dump";
  const OLD = "aresocial-old.dump";
  const PING = "https://ping.example/secret-id";
  const dirs: string[] = [];
  afterEach(() => dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })));

  const STUBS: Record<string, string> = {
    // 08:09:05, so the script's own leading zeros are covered as well.
    date: `case "\${1:-}" in +%H) echo 08;; +%M) echo 09;; +%S) echo 05;; +*) echo 20261223-030000;; *) echo now;; esac`,
    // Fails after NIGHTS nights, which ends the loop.
    sleep: `[ "$(grep -c '^sleep' "$CALLS")" -le "\${NIGHTS:-1}" ]`,
    // Fails the first FAIL_DUMPS times, leaving part of a file like the real one.
    pg_dump: `for arg in "$@"; do case "$arg" in --file=*) out="\${arg#--file=}";; esac; done
echo start > "$out"
[ "$(grep -c '^pg_dump' "$CALLS")" -gt "\${FAIL_DUMPS:-0}" ] || exit 1
[ -n "\${TRUNCATE:-}" ] || echo end >> "$out"`,
    pg_restore: `for file in "$@"; do :; done
grep -q end "$file"`,
    rclone: `[ "$1" != "\${FAIL_RCLONE:-}" ]`,
    wget: `[ -z "\${FAIL_PING:-}" ] || { echo "can't reach $*" >&2; exit 1; }`,
  };

  function setup() {
    const dir = mkdtempSync(join(tmpdir(), "backup-test-")).replaceAll("\\", "/");
    dirs.push(dir);
    mkdirSync(join(dir, "bin"));
    mkdirSync(join(dir, "backups"));
    writeFileSync(join(dir, "calls"), "");
    const executable = (path: string, text: string) => {
      writeFileSync(path, text);
      chmodSync(path, 0o755);
    };
    for (const [name, body] of Object.entries(STUBS)) {
      executable(join(dir, "bin", name), `#!/bin/sh\necho "${name} $*" >> "$CALLS"\n${body}\n`);
    }
    const script = readFileSync(join(__dirname, "../../../../deploy/backup/backup.sh"), "utf8");
    executable(join(dir, "backup.sh"), script.replaceAll("\r\n", "\n").replaceAll("/backups", `${dir}/backups`));

    const addFile = (name: string, ageDays: number) => {
      const path = join(dir, "backups", name);
      writeFileSync(path, "start\nend\n");
      const time = Date.now() / 1000 - ageDays * 86400;
      utimesSync(path, time, time);
    };
    addFile(OLD, 10);

    const run = (mode: "once" | "loop", env: Record<string, string> = {}) =>
      new Promise<{ code: number | null; log: string }>((resolve, reject) => {
        const child = spawn("sh", [`${dir}/backup.sh`, mode], {
          env: {
            ...process.env,
            PATH: `${join(dir, "bin")}${delimiter}${process.env.PATH}`,
            CALLS: `${dir}/calls`,
            BACKUP_HOUR: "3",
            BACKUP_KEEP_DAYS: "7",
            BACKUP_REMOTE: "offsite:bucket",
            BACKUP_PING_URL: PING,
            ...env,
          },
        });
        let log = "";
        child.stdout.on("data", (data) => (log += data));
        child.stderr.on("data", (data) => (log += data));
        child.on("error", reject);
        child.on("close", (code) => resolve({ code, log }));
      });
    const calls = (name: string) =>
      readFileSync(join(dir, "calls"), "utf8").split("\n").filter((line) => line.startsWith(`${name} `));
    return { run, calls, addFile, files: () => readdirSync(join(dir, "backups")).sort(), has: (name: string) => existsSync(join(dir, "backups", name)) };
  }

  it.each(["once", "loop"] as const)("%s: a good backup is checked, saved, copied and cleaned up after", async (mode) => {
    const t = setup();
    t.addFile("aresocial-recent.dump", 6);
    const { code, log } = await t.run(mode);
    if (mode === "once") expect(code).toBe(0);
    expect(log).toContain("done");
    expect(log).not.toContain("FAILED");
    expect(t.files()).toEqual([NEW, "aresocial-recent.dump"]);
    expect(t.calls("pg_restore")[0]).toMatch(/--file=\/dev\/null .*\.partial$/);
    expect(t.calls("rclone")).toEqual([
      expect.stringMatching(/^rclone copy .*\.dump offsite:bucket$/),
      "rclone delete offsite:bucket --min-age 7d --include aresocial-*.dump",
    ]);
    expect(t.calls("wget")).toHaveLength(1);
    expect(log).not.toContain(PING);
  });

  it.each([
    ["once", "a failed dump", { FAIL_DUMPS: "99" }],
    ["loop", "a failed dump", { FAIL_DUMPS: "99" }],
    ["once", "a truncated dump", { TRUNCATE: "1" }],
    ["loop", "a truncated dump", { TRUNCATE: "1" }],
  ] as const)("%s: %s is reported, and nothing is saved, deleted or copied", async (mode, _name, env) => {
    const t = setup();
    const { code, log } = await t.run(mode, env);
    if (mode === "once") expect(code).toBe(1);
    expect(log).toContain("backup FAILED");
    expect(log).not.toContain("done");
    expect(t.files()).toEqual([OLD]);
    expect(t.calls("rclone")).toEqual([]);
    expect(t.calls("wget")).toEqual([]);
  });

  it.each(["once", "loop"] as const)("%s: a failed copy is reported, keeps the dump and leaves the remote alone", async (mode) => {
    const t = setup();
    const { code, log } = await t.run(mode, { FAIL_RCLONE: "copy" });
    if (mode === "once") expect(code).toBe(1);
    expect(log).toContain("backup FAILED");
    expect(log).not.toContain("done");
    expect(t.has(NEW)).toBe(true);
    expect(t.calls("rclone")).toHaveLength(1);
    expect(t.calls("wget")).toEqual([]);
  });

  it("tries again the night after a failure", async () => {
    const t = setup();
    const { log } = await t.run("loop", { FAIL_DUMPS: "1", NIGHTS: "2" });
    expect(log).toMatch(/FAILED[\s\S]*done/);
    expect(t.files()).toEqual([NEW]);
  });

  it("only warns when the remote clean-up or the ping fails, without logging the ping's address", async () => {
    const t = setup();
    const { code, log } = await t.run("once", { FAIL_RCLONE: "delete", FAIL_PING: "1" });
    expect(code).toBe(0);
    expect(log).toMatch(/warning: old copies[\s\S]*warning: the success ping failed[\s\S]*done/);
    expect(log).not.toContain(PING);
  });

  it("needs neither a remote nor a ping address", async () => {
    const t = setup();
    expect((await t.run("once", { BACKUP_REMOTE: "", BACKUP_PING_URL: "" })).code).toBe(0);
    expect([...t.calls("rclone"), ...t.calls("wget")]).toEqual([]);
  });

  it("removes what an interrupted run left, but not a backup that may still be running", async () => {
    const t = setup();
    t.addFile("aresocial-stale.dump.partial", 2);
    t.addFile("aresocial-running.dump.partial", 0.5);
    await t.run("once");
    expect(t.files()).toEqual([NEW, "aresocial-running.dump.partial"]);
  });

  it("waits for every BACKUP_HOUR, with or without a leading zero", async () => {
    const now = 8 * 3600 + 9 * 60 + 5;
    const hours = Array.from({ length: 24 }, (_, hour) => [...new Set([`${hour}`, `${hour}`.padStart(2, "0")])]).flat();
    // A few at a time: each one starts several processes.
    for (let i = 0; i < hours.length; i += 6) {
      await Promise.all(
        hours.slice(i, i + 6).map(async (hour) => {
          const t = setup();
          await t.run("loop", { BACKUP_HOUR: hour, NIGHTS: "0" });
          const wait = Number(hour) * 3600 - now;
          expect(t.calls("sleep"), `BACKUP_HOUR=${hour}`).toEqual([`sleep ${wait > 0 ? wait : wait + 86400}`]);
        })
      );
    }
  });
});
