import { builtinModules } from "node:module";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

/**
 * This package is imported by the web app and the mobile app, so its source
 * must run anywhere: no Next, no React DOM, no Prisma, no Node built-ins and
 * no web-app aliases. The rule below enforces that (#159).
 */
const nodeBuiltins = builtinModules.flatMap((name) => [name, `node:${name}`]);

export default defineConfig([
  ...tseslint.configs.recommended,
  globalIgnores(["coverage/**"]),
  {
    files: ["src/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: nodeBuiltins.map((name) => ({ name, message: "Shared code runs in React Native too: no Node built-ins." })),
          patterns: [
            { group: ["next", "next/*", "next-auth", "next-auth/*"], message: "Shared code can't depend on Next." },
            { group: ["react-dom", "react-dom/*"], message: "Shared code can't depend on the DOM." },
            { group: ["@prisma/*", "prisma", "**/generated/**"], message: "Shared code can't depend on Prisma; keep database code in apps/web." },
            { group: ["@/*"], message: "Use relative imports; `@/` is the web app's alias." },
            { group: ["@aresocial/web", "@aresocial/web/*"], message: "Shared code can't import from an app." },
          ],
        },
      ],
    },
  },
]);
