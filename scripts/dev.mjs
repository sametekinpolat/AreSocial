/**
 * Starts everything needed to test the development branch on a phone (#289):
 * `dev.bat`, `pnpm dev:all`, or `node scripts/dev.mjs` from the repository
 * root.
 *
 * 1. Checks that apps/web/.env exists, that Postgres, Redis and the S3 store
 *    from it answer, and that ports 3000 (web) and 8081 (Expo) are free.
 * 2. Updates the checkout: switches to development and pulls it (stops
 *    first if you have uncommitted changes). Then installs the dependencies,
 *    applies new migrations and regenerates the Prisma client.
 * 3. Links the phone: over USB with `adb reverse` when one is plugged in
 *    (works without Wi-Fi), otherwise through this computer's address on the
 *    local network. apps/mobile/.env is never changed.
 * 4. Runs the web dev server and the media worker here, and Expo in a window
 *    of its own (its QR code and hotkeys work there). Ctrl+C here, or any of
 *    the three stopping, stops all of them.
 *
 *   --no-update     don't switch or pull: run the current checkout, on any
 *                   branch (dependencies and migrations are still updated)
 *   --build-client  build and install the dev client on the USB phone first
 *                   (needed once, and after adding a native package)
 */
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import net from "node:net";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { adb, listDevices } from "./lib/android.mjs";
import { readEnvFile } from "./lib/env.mjs";

const BRANCH = "development";
const WEB_PORT = 3000;
const METRO_PORT = 8081;
// The dev app (app.config.js): it installs next to the staging app.
const PACKAGE = "com.aresocial.app.dev";

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const webEnvFile = path.join(repoDir, "apps", "web", ".env");
const windows = process.platform === "win32";
const args = process.argv.slice(2);
const update = !args.includes("--no-update");
const buildClient = args.includes("--build-client");

const unknown = args.filter((a) => !["--no-update", "--build-client"].includes(a));
if (unknown.length) fail(`Unknown option ${unknown.join(" ")}. Options: --no-update, --build-client.`);

function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

function step(message) {
  console.log(`\n▸ ${message}`);
}

function git(...gitArgs) {
  return execFileSync("git", gitArgs, { cwd: repoDir, encoding: "utf8" }).trim();
}

function run(command, commandArgs, failMessage) {
  console.log(`> ${command} ${commandArgs.join(" ")}`);
  const result = spawnSync(command, commandArgs, { cwd: repoDir, stdio: "inherit", shell: windows });
  if (result.status !== 0) fail(failMessage ?? `${command} failed (exit code ${result.status}).`);
}

/** Resolves true when something accepts a TCP connection on host:port. */
function reachable(host, port, timeoutMs = 2000) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    const done = (ok) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs, () => done(false));
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });
}

/** "PID 1234 (node.exe)" for whatever listens on the port, or "" if unknown. */
function portOwner(port) {
  if (!windows) return "";
  const netstat = spawnSync("netstat", ["-ano", "-p", "tcp"], { encoding: "utf8" }).stdout ?? "";
  const line = netstat.split(/\r?\n/).find((l) => /LISTENING/.test(l) && new RegExp(`:${port}\\s`).test(l));
  const pid = line?.trim().split(/\s+/).at(-1);
  if (!pid) return "";
  const task = spawnSync("tasklist", ["/FI", `PID eq ${pid}`, "/FO", "CSV", "/NH"], { encoding: "utf8" }).stdout ?? "";
  const name = task.match(/^"([^"]+)"/)?.[1];
  return name ? `PID ${pid} (${name})` : `PID ${pid}`;
}

/** host and port of a URL, with the scheme's usual port when none is given. */
function hostPort(url, defaultPort) {
  const parsed = new URL(url);
  const fallback = { "http:": 80, "https:": 443 }[parsed.protocol] ?? defaultPort;
  return { host: parsed.hostname.replace(/^\[|\]$/g, ""), port: Number(parsed.port) || fallback };
}

/**
 * This computer's IPv4 address on the local network: a real adapter
 * (Wi-Fi first), not WSL, Hyper-V, VPN or virtual machine ones.
 */
function lanAddress() {
  const virtual = /vEthernet|WSL|Hyper-V|VirtualBox|VMware|Loopback|Bluetooth|docker|vbox|virbr|utun|tailscale|ZeroTier/i;
  const candidates = Object.entries(networkInterfaces())
    .filter(([name]) => !virtual.test(name))
    .flatMap(([name, addresses]) =>
      (addresses ?? [])
        .filter((a) => a.family === "IPv4" && !a.internal && !a.address.startsWith("169.254."))
        .map((a) => ({ name, address: a.address }))
    );
  const privateRange = (ip) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
  const rank = (c) => (privateRange(c.address) ? 0 : 2) + (/wi-?fi|wireless|wlan/i.test(c.name) ? 0 : 1);
  return candidates.sort((a, b) => rank(a) - rank(b))[0];
}

// ─── 1. Checks: nothing has changed yet ─────────────────────────────────────

if (!existsSync(webEnvFile)) {
  fail("apps/web/.env is missing. Copy apps/web/.env.example to it and fill it in (see docs/monorepo.md).");
}
const webEnv = readEnvFile(webEnvFile);

step("Checking the local services");
const services = [
  ["Postgres", "DATABASE_URL", 5432],
  ["Redis", "REDIS_URL", 6379],
  ["The S3 store", "S3_ENDPOINT", 443],
];
for (const [name, key, defaultPort] of services) {
  const value = webEnv[key];
  if (!value) {
    if (key === "S3_ENDPOINT") continue; // empty: AWS S3, nothing local to check
    fail(`${key} is missing from apps/web/.env.`);
  }
  let target;
  try {
    target = hostPort(value, defaultPort);
  } catch {
    fail(`${key} in apps/web/.env isn't a valid URL.`);
  }
  if (!(await reachable(target.host, target.port))) {
    fail(`${name} isn't answering at ${target.host}:${target.port} (${key}). Is its Docker container running in WSL?`);
  }
  console.log(`  ✔ ${name} at ${target.host}:${target.port}`);
}

for (const [port, what] of [
  [WEB_PORT, "the web dev server"],
  [METRO_PORT, "Expo"],
]) {
  if (await reachable("localhost", port, 1000)) {
    const owner = portOwner(port);
    fail(`Port ${port} (${what}) is already in use${owner ? ` by ${owner}` : ""}. Stop that first: an earlier run may still be open.`);
  }
}

// ─── 2. Update the checkout ─────────────────────────────────────────────────

if (update) {
  step(`Updating to the latest ${BRANCH}`);
  if (git("status", "--porcelain", "--untracked-files=no")) {
    fail("You have uncommitted changes. Commit or stash them first, or run with --no-update to use this checkout as it is.");
  }
  const branch = git("rev-parse", "--abbrev-ref", "HEAD");
  if (branch !== BRANCH) run("git", ["switch", BRANCH], `Couldn't switch from "${branch}" to ${BRANCH}.`);
  run("git", ["pull", "--ff-only", "origin", BRANCH], `Your ${BRANCH} has commits that origin/${BRANCH} doesn't. Push or reset them first.`);
} else {
  console.log(`\nRunning the checkout as it is (${git("rev-parse", "--abbrev-ref", "HEAD")}), without switching or pulling.`);
}

// Even without --no-update: otherwise pnpm checks the dependencies in web
// and worker at the same time, and both may install at once.
step("Installing dependencies and applying migrations");
run("pnpm", ["install", "--frozen-lockfile"]);
run("pnpm", ["prisma", "migrate", "deploy"], "The migrations didn't apply. See the Prisma error above.");
run("pnpm", ["prisma", "generate"]);

// ─── 3. Link the phone ──────────────────────────────────────────────────────

step("Linking the phone");
const { devices, error: adbError } = listDevices();
const phones = devices.filter((d) => d.state === "device");
const expoEnv = {};
const expoArgs = ["--dev-client"];
let link;

if (phones.length) {
  for (const phone of phones) {
    for (const port of [WEB_PORT, METRO_PORT]) {
      const result = adb("-s", phone.serial, "reverse", `tcp:${port}`, `tcp:${port}`);
      if (!result.ok) fail(`adb reverse failed on ${phone.model}:\n${result.out}`);
    }
  }
  expoEnv.EXPO_PUBLIC_API_URL = `http://localhost:${WEB_PORT}`;
  expoArgs.push("--localhost");
  link = `USB (${phones.map((p) => p.model).join(", ")}): works without Wi-Fi`;
} else {
  if (adbError) console.log(`  No USB check: ${adbError}`);
  else if (devices.some((d) => d.state === "unauthorized")) {
    console.log('  A phone is plugged in but hasn\'t allowed this computer: unlock it and tap "Allow" to use USB next time.');
  }
  const lan = lanAddress();
  if (!lan) fail("No phone on USB and no local network address. Plug the phone in over USB, or connect to Wi-Fi.");
  expoEnv.EXPO_PUBLIC_API_URL = `http://${lan.address}:${WEB_PORT}`;
  // Expo would otherwise pick its own address, which can be a WSL adapter.
  expoEnv.REACT_NATIVE_PACKAGER_HOSTNAME = lan.address;
  link = `Wi-Fi through ${lan.address} (${lan.name}): the phone must be on the same network`;
}
console.log(`  ${link}`);
console.log(`  The app uses the API at ${expoEnv.EXPO_PUBLIC_API_URL}`);

if (buildClient) {
  if (!phones.length) fail("--build-client needs the phone plugged in over USB with USB debugging on.");
  step("Building and installing the dev client (takes a few minutes)");
  run(
    "pnpm",
    ["--filter", "@aresocial/mobile", "exec", "expo", "run:android", "--no-bundler"],
    "The dev client didn't install. If adb says the signatures don't match, the phone has a dev app built on another computer:\n" +
      `  remove it with "adb uninstall ${PACKAGE}" (signs you out of the dev app), then run this again.`
  );
}

// ─── 4. Run web, worker and Expo ────────────────────────────────────────────

const env = { ...process.env, ...expoEnv, FORCE_COLOR: "1" };
const children = [];
let stopping = false;

function stopAll() {
  for (const child of children) {
    if (child.exitCode !== null || child.signalCode !== null || !child.pid) continue;
    if (windows) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    else {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {
        // already gone
      }
    }
  }
}

function shutdown(code, message) {
  if (stopping) return;
  stopping = true;
  if (message) console.log(`\n${message}`);
  stopAll();
  if (phones.length) {
    for (const phone of phones) adb("-s", phone.serial, "reverse", "--remove-all");
  }
  process.exit(code);
}

function watch(name, child) {
  children.push(child);
  child.on("exit", (code, signal) => {
    if (stopping) return;
    const how = signal ? `was stopped (${signal})` : `exited with code ${code}`;
    shutdown(code || 1, `✖ ${name} ${how}. Stopping the others.`);
  });
}

/** Runs a command here, each output line prefixed with [name]. */
function startPrefixed(name, color, command) {
  const child = spawn(command, { cwd: repoDir, env, shell: true, stdio: ["ignore", "pipe", "pipe"], detached: !windows });
  const prefix = `\x1b[${color}m[${name}]\x1b[0m `;
  for (const stream of [child.stdout, child.stderr]) {
    let rest = "";
    stream.setEncoding("utf8");
    stream.on("data", (chunk) => {
      const lines = (rest + chunk).split(/\r?\n/);
      rest = lines.pop();
      for (const line of lines) process.stdout.write(prefix + line + "\n");
    });
    stream.on("end", () => rest && process.stdout.write(prefix + rest + "\n"));
  }
  watch(name, child);
}

/** Runs Expo in a console window of its own, so its QR code and hotkeys work. */
function startExpoWindow(command) {
  if (!windows) {
    startPrefixed("expo", "35", command);
    return;
  }
  // start /wait: this process lives as long as the window, and killing its
  // tree closes the window. "|| pause" keeps a crash message readable.
  const child = spawn("cmd.exe", ["/d", "/s", "/c", `"start "AreSocial Expo" /wait cmd /d /c "${command} || pause""`], {
    cwd: repoDir,
    env,
    stdio: "ignore",
    windowsVerbatimArguments: true,
  });
  watch("expo", child);
}

process.on("SIGINT", () => shutdown(0, "Stopping web, worker and Expo…"));
process.on("SIGTERM", () => shutdown(0));
process.on("SIGHUP", () => shutdown(0)); // the launcher window was closed

step("Starting");
startPrefixed("web", "36", "pnpm dev");
startPrefixed("worker", "33", "pnpm worker:media");
startExpoWindow(`pnpm --filter @aresocial/mobile exec expo start ${expoArgs.join(" ")}`);

console.log(`
  Web     http://localhost:${WEB_PORT}
  Phone   ${link}
  Expo    ${windows ? 'in the "AreSocial Expo" window: open the app on the phone, r there reloads it' : "below, prefixed [expo]"}

  Ctrl+C here stops everything.
`);
