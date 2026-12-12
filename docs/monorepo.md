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
| `pnpm prisma <command>` | Prisma CLI for the web app, for example `pnpm prisma migrate dev` |
| `pnpm lint`, `pnpm typecheck` | Lint and type check every workspace |
| `pnpm test`, `pnpm test:coverage` | Unit tests in every workspace |
| `pnpm test:integration`, `pnpm test:e2e` | Web integration and end-to-end tests |
| `pnpm --filter @aresocial/mobile start` | Expo dev server for the app (see `apps/mobile/README.md`) |

To run a command in one workspace: `pnpm --filter @aresocial/web <script>`, `pnpm --filter @aresocial/mobile <script>` or `pnpm --filter @aresocial/shared <script>`.

The web app's environment file is `apps/web/.env` (see `apps/web/.env.example`). The mobile app's is `apps/mobile/.env` (see `apps/mobile/.env.example`).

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
