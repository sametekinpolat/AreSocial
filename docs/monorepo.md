# Repository layout

AreSocial is a pnpm workspace (#159), so the web app and the mobile app can share code.

```
apps/
  web/          Next.js app: pages, server actions, services, Prisma, media worker, scripts
  mobile/       Expo app (#162): screens, native UI kit, secure session storage
packages/
  shared/       Code both apps use: Zod schemas and limits, rich text, report categories, result types,
                design tokens, the API client, password strength
```

## Commands

Run everything from the repo root:

| Command | What it does |
|---|---|
| `pnpm install` | Install all workspaces |
| `pnpm dev` | Web dev server |
| `pnpm build` / `pnpm start` | Production build and server for the web app |
| `pnpm worker:media` | Media worker |
| `pnpm media:setup`, `pnpm media:health` | Media bucket setup and health check |
| `pnpm media:expiry` | Which photos the daily job would erase; changes nothing |
| `pnpm prisma <command>` | Prisma CLI for the web app, for example `pnpm prisma migrate dev` |
| `pnpm lint`, `pnpm typecheck` | Lint and type check every workspace |
| `pnpm test`, `pnpm test:coverage` | Unit tests in every workspace |
| `pnpm test:integration`, `pnpm test:e2e` | Web integration and end-to-end tests |
| `pnpm --filter @aresocial/mobile start` | Expo dev server for the app (see `apps/mobile/README.md`) |
| `pnpm dev:all` (`scripts\dev.bat`) | Web, worker and Expo together, to test `development` on a phone (see below) |
| `pnpm apk:build`, `pnpm apk:install` (`scripts\*-apk.bat`) | Build a staging APK and install it over USB (see `docs/deployment.md`) |

To run a command in one workspace: `pnpm --filter @aresocial/web <script>`, `pnpm --filter @aresocial/mobile <script>` or `pnpm --filter @aresocial/shared <script>`.

The web app's environment file is `apps/web/.env` (see `apps/web/.env.example`). The mobile app's is `apps/mobile/.env` (see `apps/mobile/.env.example`).

## Develop against a phone

`scripts\dev.bat` (or `pnpm dev:all`) starts everything needed to try the `development` branch on a phone with the dev client installed. It:

1. checks that `apps/web/.env` exists, that Postgres, Redis and the S3 store in it answer, and that ports 3000 and 8081 are free. If not, it says which and starts nothing;
2. switches to `development` and pulls it; with uncommitted changes it stops before touching git. Then it runs `pnpm install --frozen-lockfile`, applies new migrations (`prisma migrate deploy`) and regenerates the Prisma client;
3. links the phone. With one plugged in over USB (USB debugging on, this computer allowed) it runs `adb reverse` for both ports, so the app reaches the API at `localhost` even without Wi-Fi. Otherwise it uses this computer's current address on the local network and prints it. Either way the address is passed to Expo directly: `apps/mobile/.env` is not changed, and a stale address there doesn't matter;
4. runs the web dev server (`[web]`) and the media worker (`[worker]`) in its window, and Expo in a window of its own where its hotkeys work (`r` reloads the app). Ctrl+C in the first window, or any of the three stopping, stops all of them.

Options:

- `--no-update`: don't switch or pull: run the checkout as it is, on any branch. Dependencies and migrations are still brought up to date.
- `--build-client`: first build the dev client and install it on the USB phone (`expo run:android`). Needed once, and again after a native package is added or updated. To build it as an APK file instead (to keep, or to install on a phone that isn't plugged in), use `scripts\build-dev-apk.bat`; see [Android builds](deployment.md#dev-app).

The dev client is a separate app, **AreSocial Dev** (`org.aresocial.app.dev`, scheme `aresocial-dev://`), so it installs next to the staging AreSocial app and neither replaces the other. Website links keep opening the staging app. A dev client from before this split was installed as `org.aresocial.app`; uninstall that once (`adb uninstall org.aresocial.app`, which signs you out of it) and install the staging APK again.

If something goes wrong:

- *Isn't answering at …*: start the service's Docker container in WSL.
- *Port … is already in use*: an earlier run, or a `pnpm dev` in another terminal, is still open. The message names the process.
- The app can't reach the API over Wi-Fi: the phone must be on the same network, and Windows Firewall must allow Node on private networks. Some networks (guest, university) block devices from reaching each other; use USB instead.

## Shared code

`packages/shared` must run in the browser, on the server and in React Native. Its lint rule refuses imports of Next, React DOM, Prisma, Node built-ins and the web app's `@/` alias, and its `tsconfig.json` leaves out the DOM and Node types.

Import it by path, for example:

```ts
import { CreatePostSchema } from "@aresocial/shared/validations/post";
import type { ServiceResult } from "@aresocial/shared/result";
```

It ships as TypeScript source; the web app compiles it through `transpilePackages` in `next.config.ts`.

## Dependencies

- Versions used by more than one workspace live in the `catalog` in `pnpm-workspace.yaml`. Reference them with `"catalog:"` in a `package.json`.
- Install scripts are blocked unless the package is listed under `allowBuilds` in `pnpm-workspace.yaml`. Review a package before adding it.
- In the Expo app, update Expo-managed packages with `pnpm exec expo install --fix`, never by bumping versions by hand.
