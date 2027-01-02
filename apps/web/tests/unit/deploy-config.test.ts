import { spawn, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { register } from "@/instrumentation";
import { checkDeployEnv, missingDeployEnv } from "@/lib/deploy-env";
import { isBetaAllowed } from "@/lib/beta-access";
import { buildInfo, buildLabel } from "@/lib/build-info";
import { securityHeaders } from "@/lib/security-headers";

const APP = [
  "DATABASE_URL", "REDIS_URL",
  "S3_ENDPOINT", "S3_REGION", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY",
  "S3_UPLOAD_BUCKET", "S3_MEDIA_BUCKET", "S3_VAULT_BUCKET", "MEDIA_PUBLIC_BASE_URL",
];
const SERVER = [...APP, "NEXT_PUBLIC_APP_URL", "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM_EMAIL"];
const REQUIRED = {
  web: [...SERVER, "AUTH_SECRET", "AUTH_URL", "MOBILE_JWT_KEYS", "TWO_FACTOR_ENCRYPTION_KEY"],
  worker: SERVER,
  jobs: [...APP, "APP_ORIGIN"],
};
const filled = (names: string[]): Record<string, string> => Object.fromEntries(names.map((name) => [name, "x"]));
const COMPLETE = { web: filled(REQUIRED.web), worker: filled(REQUIRED.worker), jobs: filled(REQUIRED.jobs) };
const ROLES = ["web", "worker", "jobs"] as const;
const names = (missing: string[]) => missing.map((m) => m.split(" ")[0]).sort();

describe("required settings on a deployed server (#249, #449)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(ROLES)("%s: checks nothing without DEPLOY_ENV, so local runs and CI keep their fallbacks", (role) => {
    expect(() => checkDeployEnv(role, {})).not.toThrow();
  });

  it.each(ROLES)("%s: passes with only the settings it needs", (role) => {
    expect(() => checkDeployEnv(role, { ...COMPLETE[role], DEPLOY_ENV: "staging" })).not.toThrow();
  });

  it.each(ROLES)("%s: asks for its own settings and no others", (role) => {
    expect(names(missingDeployEnv(role, {}))).toEqual([...REQUIRED[role]].sort());
  });

  it.each([
    ["web", "web server"],
    ["worker", "media worker"],
    ["jobs", "setup jobs"],
  ] as const)("%s: names the process, and each missing or blank variable with what it is for", (role, process) => {
    const env = { ...COMPLETE[role], DEPLOY_ENV: "staging", S3_REGION: " ", REDIS_URL: undefined };
    expect(() => checkDeployEnv(role, env)).toThrow(
      `Missing settings for the staging ${process}: REDIS_URL (redis), S3_REGION (media storage).`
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

describe("the settings each container gets (#449)", () => {
  const root = join(__dirname, "../../../..");
  const read = (path: string) => readFileSync(join(root, path), "utf8").replaceAll("\r\n", "\n");
  const compose = read("deploy/docker-compose.yml");
  /** The lines nested under the first line that matches. */
  const block = (text: string, header: RegExp) => {
    const lines = text.split("\n");
    const start = lines.findIndex((line) => header.test(line));
    if (start < 0) throw new Error(`${header} isn't in docker-compose.yml`);
    const indent = (line: string) => line.search(/\S/);
    const end = lines.findIndex((line, i) => i > start && line.trim() !== "" && indent(line) <= indent(lines[start]));
    return lines.slice(start + 1, end < 0 ? undefined : end).join("\n");
  };
  const keys = (text: string) => [...text.matchAll(/^\s+([A-Z][A-Z0-9_]*):/gm)].map((m) => m[1]);
  const keysOf = (text: string) => [...text.matchAll(/^\s+([\w-]+):/gm)].map((m) => m[1]);
  const settingsOf = (service: string) => {
    const env = block(block(compose, new RegExp(`^  ${service}:$`)), /^\s+environment:$/);
    const merged = [...(env.match(/<<: (.*)/)?.[1] ?? "").matchAll(/\*([\w-]+)/g)].map((m) => m[1]);
    return new Set([...merged.flatMap((anchor) => keys(block(compose, new RegExp(`: &${anchor}$`)))), ...keys(env)]);
  };

  it.each(ROLES)("%s gets every setting it refuses to start without", (role) => {
    const given = settingsOf(role);
    expect(REQUIRED[role].filter((name) => !given.has(name))).toEqual([]);
    expect(given.has("DEPLOY_ENV")).toBe(true);
  });

  it("never gives a container the whole .env", () => {
    expect(compose).not.toMatch(/env_file:\s*(\[\s*)?["']?(\.\/)?\.env\b/);
    expect(compose).not.toMatch(/^\s+-\s+(path:\s*)?["']?(\.\/)?\.env["']?\s*$/m);
  });

  it.each(["worker", "jobs"])("%s gets none of the settings only the web server or the tunnel uses", (service) => {
    const own = /^(AUTH_|MOBILE_JWT_|TWO_FACTOR_|MEDIA_HEALTH_TOKEN|CLOUDFLARE_TUNNEL|POSTGRES_)/;
    expect([...settingsOf(service)].filter((name) => own.test(name))).toEqual([]);
  });

  it("web gets none of the settings only the worker, the tunnel or the database uses", () => {
    expect([...settingsOf("web")].filter((name) => /^(CLOUDFLARE_|MAXMIND_|EXPO_|POSTGRES_)/.test(name))).toEqual([]);
  });

  it("passes on every setting in the templates, so none is forgotten", () => {
    const given = new Set(ROLES.flatMap((role) => [...settingsOf(role)]));
    const template = read("deploy/.env.staging.example") + "\n" + read("apps/web/.env.example");
    const listed = [...template.matchAll(/^#?\s*([A-Z][A-Z0-9_]+)=/gm)].map((m) => m[1]);
    const forgotten = listed.filter((name) => !given.has(name) && !compose.includes(`\${${name}`));
    // Set in the image: deploy/Dockerfile.
    expect([...new Set(forgotten)]).toEqual(["GEOIP_DIR", "DATA_EXPORT_DIR"]);
  });

  it("builds data exports on a disk volume, and limits the temp folder in memory (#390)", () => {
    const worker = block(compose, /^  worker:$/);
    const dir = read("deploy/Dockerfile").match(/^ENV DATA_EXPORT_DIR=(\S+)$/m)?.[1];
    expect(worker.match(/volumes: \[(.*)\]/)?.[1].split(", ")).toContain(`exports:${dir}`);
    expect(keysOf(block(compose, /^volumes:$/))).toContain("exports");
    expect(worker).toMatch(/tmpfs: \["\/tmp:size=\d+m"\]/);
  });
});

describe("the key that keeps server action ids the same between builds (#460)", () => {
  const read = (path: string) => readFileSync(join(__dirname, "../../../..", path), "utf8").replaceAll("\r\n", "\n");
  const NAME = "NEXT_SERVER_ACTIONS_ENCRYPTION_KEY";
  const workflow = read(".github/workflows/deploy.yaml");
  const dockerfile = read("deploy/Dockerfile");
  const steps = workflow.split(/\n(?= {6}- )/);
  const step = (name: string) => steps.find((text) => text.includes(`- name: ${name}\n`)) ?? "";

  it("reaches the web build as a build secret, and never a pull request", () => {
    const build = step("Build web image");
    expect(build).toMatch(
      new RegExp(`^ {10}secrets: \\$\\{\\{ github\\.event_name != 'pull_request' && format\\('server_actions_key=\\{0\\}', secrets\\.${NAME}\\) \\|\\| '' \\}\\}$`, "m")
    );
    expect(dockerfile).toMatch(/^RUN --mount=type=secret,id=server_actions_key \\\n(.*\\\n)+ +pnpm --filter @aresocial\/web build$/m);
    expect(dockerfile).toContain(`export ${NAME}="$(cat /run/secrets/server_actions_key)"`);
  });

  it("is never a build argument or an image setting", () => {
    expect(step("Build web image").match(/build-args: \|\n((?: {12}.*\n)+)/)?.[1]).not.toContain(NAME);
    expect(dockerfile).not.toMatch(new RegExp(`(ARG|ENV)[^\\n]*${NAME}`));
    expect(step("Build worker image")).not.toContain(NAME);
  });

  it("is checked before anything is built, except for pull requests", () => {
    const order = ["Check the server actions key", "Build web image"].map((name) => steps.indexOf(step(name)));
    expect(order[0]).toBeGreaterThan(-1);
    expect(order[0]).toBeLessThan(order[1]);
    expect(step("Check the server actions key")).toContain("if: github.event_name != 'pull_request'");
  });

  it.skipIf(process.platform === "win32" && spawnSync("sh", ["-c", ":"]).error !== undefined)(
    "must be standard base64 of 32 bytes, and is never printed",
    () => {
      const script = step("Check the server actions key").split("run: |\n")[1].replace(/^ {10}/gm, "");
      const check = (key: string) => {
        const run = spawnSync("sh", ["-c", 'exec bash -e -c "$SCRIPT"'], { env: { ...process.env, SCRIPT: script, KEY: key }, encoding: "utf8" });
        const output = run.stdout + run.stderr;
        if (key) expect(output).not.toContain(key);
        return { ok: run.status === 0, output };
      };
      const bytes = Buffer.alloc(32, 0xfb);
      expect(check(bytes.toString("base64"))).toEqual({ ok: true, output: "" });
      for (const wrong of ["", bytes.toString("base64url"), Buffer.alloc(16, 1).toString("base64"), `${bytes.toString("base64")} x`]) {
        const { ok, output } = check(wrong);
        expect(ok, wrong).toBe(false);
        expect(output).toContain(`::error::The repository secret ${NAME}`);
      }
    }
  );
});

describe("the staging database (#388)", () => {
  const read = (path: string) => readFileSync(join(__dirname, "../../../..", path), "utf8").replaceAll("\r\n", "\n");
  const postgres = read("deploy/docker-compose.yml").match(/^  postgres:\n(?: {4}.*\n|\n)+/m)![0];
  const settings = [...postgres.matchAll(/^ +- -c\n +- (\w+)=(\S+)$/gm)].map((m) => [m[1], m[2]]);

  it("logs slow and failed queries without the values people typed", () => {
    expect(settings).toContainEqual(["log_min_duration_statement", "1s"]);
    expect(settings).toContainEqual(["log_parameter_max_length", "0"]);
    expect(settings).toContainEqual(["log_error_verbosity", "terse"]);
  });

  it("has every setting explained in the docs", () => {
    const docs = read("docs/deployment.md");
    expect(settings.map(([name]) => name).filter((name) => !docs.includes(`| \`${name}\` |`))).toEqual([]);
  });
});

describe("the staging storage service (#450)", () => {
  const compose = readFileSync(join(__dirname, "../../../../deploy/docker-compose.yml"), "utf8");
  const flags = (compose.match(/exec weed server .*/)?.[0] ?? "").trim().split(" ");

  it("serves S3 on every network and keeps everything else inside the container", () => {
    expect(flags).toEqual(expect.arrayContaining(["-s3.ip.bind=0.0.0.0", "-ip=127.0.0.1", "-ip.bind=127.0.0.1"]));
    expect(flags).toEqual(expect.arrayContaining(["-s3.port.iceberg=0", "-s3.port.lance=0"]));
  });

  it("publishes no port on the server", () => {
    expect(compose).not.toMatch(/^\s+ports:/m);
  });
});

// The scripts below run for real, with stand-ins for the programs they call. On
// Windows that needs a shell on the PATH (run the tests from Git Bash).
const noShell = process.platform === "win32" && spawnSync("sh", ["-c", ":"]).error !== undefined;

describe("pinned images and Actions (#498)", () => {
  const root = join(__dirname, "../../../..");
  const read = (path: string) => readFileSync(join(root, path), "utf8").replaceAll("\r\n", "\n");
  const all = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map((m) => m[1]);
  const workflows = readdirSync(join(root, ".github/workflows")).map((name) => read(`.github/workflows/${name}`)).join("\n");
  const compose = read("deploy/docker-compose.yml");
  const dockerfiles = ["deploy/Dockerfile", "deploy/backup/Dockerfile"].map(read);
  // A version number, so a word such as "latest" or a bare major version doesn't pass.
  const PINNED = /^[\w./-]+:v?\d+\.\d+[\w.-]*@sha256:[0-9a-f]{64}$/;
  /** The images in docker-compose.yml that aren't our own, by service. */
  const outside = [...compose.matchAll(/^  ([\w-]+):\n(?:(?: {4}.*)?\n)*? {4}image: (.+)$/gm)]
    .map((m) => ({ service: m[1], image: m[2] }))
    .filter(({ image }) => !image.startsWith("${IMAGE_REPO}/") && image !== "aresocial-backup:local");

  it("gives every image on the server an exact version and digest", () => {
    expect(outside.map(({ service }) => service)).toEqual(["postgres", "redis", "seaweedfs", "clamav", "cloudflared"]);
    // web, worker, jobs and backup use our own images; nothing was missed above.
    expect(all(compose, /^\s*image: (.+)$/gm)).toHaveLength(outside.length + 4);
    expect(outside.filter(({ image }) => !PINNED.test(image))).toEqual([]);
  });

  it("gives every image our builds use an exact version and digest", () => {
    for (const dockerfile of dockerfiles) {
      const stages = all(dockerfile, /^FROM .* AS (\S+)$/gm);
      const images = [...all(dockerfile, /^# syntax=(.+)$/gm), ...all(dockerfile, /^FROM (?:--\S+ )*(\S+)/gm)].filter((image) => !stages.includes(image));
      expect(images.length).toBeGreaterThan(0);
      expect(images.filter((image) => !PINNED.test(image))).toEqual([]);
    }
    const builders = all(workflows, /driver-opts: image=(.+)$/gm);
    expect(builders).toHaveLength(all(workflows, /uses: (docker\/setup-buildx-action)/g).length);
    expect(builders.filter((image) => !PINNED.test(image))).toEqual([]);
  });

  it("gives every Action a full commit, with its version beside it", () => {
    const actions = all(workflows, /^\s*(?:- )?uses: (.+)$/gm).filter((action) => !action.startsWith("./"));
    expect(actions.length).toBeGreaterThan(0);
    expect(actions.filter((action) => !/^[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/.test(action))).toEqual([]);
  });

  it("backs up with the same major version of Postgres as the server", () => {
    const major = (text: string) => text.match(/postgres:(\d+)\./)?.[1];
    expect(major(compose)).toBeDefined();
    expect(major(dockerfiles[1])).toBe(major(compose));
  });

  it("downloads every image in the first step of a deploy", () => {
    const first = read("deploy/deploy.sh").match(/compose --profile jobs pull --policy missing (.*) \\$/m)?.[1].split(" ");
    expect(first).toEqual(["web", "worker", "jobs", ...outside.map(({ service }) => service)]);
  });

  it.skipIf(noShell)("runs the CI tests on the server's Postgres and Redis", () => {
    const ci = read(".github/workflows/ci.yaml");
    expect(all(ci, /^\s+image: (.+)$/gm)).toEqual(
      ["postgres", "redis", "postgres", "redis"].map((name) => `\${{ needs.changes.outputs.${name}_image }}`)
    );
    const script = ci.match(/id: images\n {8}run: \|\n((?: {10}.*\n)+)/)![1].replace(/^ {10}/gm, "");
    const dir = mkdtempSync(join(tmpdir(), "ci-images-")).replaceAll("\\", "/");
    try {
      mkdirSync(join(dir, "deploy"));
      writeFileSync(join(dir, "deploy/docker-compose.yml"), compose);
      const run = spawnSync("sh", ["-c", 'exec bash -e -c "$SCRIPT"'], {
        cwd: dir, encoding: "utf8", env: { ...process.env, SCRIPT: script, GITHUB_OUTPUT: `${dir}/output` },
      });
      expect(run.status, run.stderr).toBe(0);
      const image = (name: string) => outside.find(({ service }) => service === name)?.image;
      expect(readFileSync(join(dir, "output"), "utf8")).toBe(`postgres_image=${image("postgres")}\nredis_image=${image("redis")}\n`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe.skipIf(noShell)("the deploy script (#450)", { timeout: 60_000 }, () => {
  let dir = "";
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  /** Runs deploy.sh; docker commands containing `failing` fail. */
  function deploy(failing: string) {
    dir = mkdtempSync(join(tmpdir(), "deploy-test-")).replaceAll("\\", "/");
    mkdirSync(join(dir, "bin"));
    const executable = (name: string, text: string) => {
      writeFileSync(join(dir, name), text.replaceAll("\r\n", "\n"));
      chmodSync(join(dir, name), 0o755);
    };
    executable("deploy.sh", readFileSync(join(__dirname, "../../../../deploy/deploy.sh"), "utf8"));
    executable("bin/docker", `#!/bin/sh\necho "$IMAGE_TAG $*" >> "$CALLS"\ncase "$*" in *"$FAILING"*) exit 1;; "compose logs"*) echo app-log; echo app-error >&2;; images*) echo x/aresocial-web:new;; esac\n`);
    executable("bin/sleep", "#!/bin/sh\n");
    writeFileSync(join(dir, ".deployed-tag"), "old\n");
    writeFileSync(join(dir, "failed-deploy.log"), "from an earlier deploy\n");
    const { status, stdout, stderr } = spawnSync("sh", ["-c", 'exec bash "$0" new', `${dir}/deploy.sh`], {
      encoding: "utf8",
      env: { ...process.env, PATH: `${join(dir, "bin")}${delimiter}${process.env.PATH}`, CALLS: `${dir}/calls`, FAILING: failing },
    });
    const calls = readFileSync(join(dir, "calls"), "utf8").trim().split("\n").map((line) => line.replace(" compose", ""));
    const log = join(dir, "failed-deploy.log");
    return {
      status,
      calls,
      output: stdout + stderr,
      failedLog: existsSync(log) ? { text: readFileSync(log, "utf8"), mode: statSync(log).mode & 0o777 } : null,
      deployed: readFileSync(join(dir, ".deployed-tag"), "utf8").trim(),
    };
  }
  const START_APP = "up -d web worker";

  it.each([
    ["storage doesn't get ready", "180 seaweedfs", "run --rm jobs"],
    ["the storage setup fails", "run --rm jobs", START_APP],
  ])("stops before the app changes when %s", (_name, failing, never) => {
    const { status, calls, deployed } = deploy(failing);
    expect(status).toBe(1);
    expect(calls.at(-1)).toContain(failing);
    expect(calls.join("\n")).not.toContain(never);
    expect(calls.join("\n")).not.toContain(START_APP);
    expect(deployed).toBe("old");
  });

  it.each([
    ["an image can't be downloaded", " pull "],
    ["the backup image can't be built", "build backup"],
  ])("changes no container when %s (#498)", (_name, failing) => {
    const { status, calls, output, deployed } = deploy(failing);
    expect(status).toBe(1);
    expect(calls.at(-1)).toContain(failing);
    expect(calls.filter((call) => / (up|run) /.test(call))).toEqual([]);
    expect(output).toContain("nothing changed, old is running");
    expect(deployed).toBe("old");
  });

  it("starts the app only after storage is ready and set up", () => {
    const { status, calls, deployed } = deploy("nothing fails");
    expect(status).toBe(0);
    const order = ["--wait --wait-timeout 180 seaweedfs", "run --rm jobs", START_APP].map((part) => calls.findIndex((c) => c.includes(part)));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((x, y) => x - y));
    expect(deployed).toBe("new");
  });

  it("still puts the previous version back when the new one isn't healthy", () => {
    const { status, calls, deployed } = deploy("exec -T web");
    expect(status).toBe(1);
    expect(calls).toContain(`old ${START_APP}`);
    expect(deployed).toBe("old");
  });

  it("keeps the app's logs on the server when the new version isn't healthy", () => {
    const { calls, output, failedLog } = deploy("exec -T web");
    expect(output).toContain("health check FAILED");
    expect(output).not.toMatch(/app-log|app-error/);
    expect(failedLog?.text).toBe("app-log\napp-error\n");
    if (process.platform !== "win32") expect(failedLog?.mode).toBe(0o600);
    // The rollback replaces the containers, and their logs go with them.
    expect(calls.findIndex((c) => c.includes(" logs "))).toBeLessThan(calls.indexOf(`old ${START_APP}`));
  });

  it("removes the logs of an earlier failed deploy after a good one", () => {
    expect(deploy("nothing fails").failedLog).toBeNull();
  });
});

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
