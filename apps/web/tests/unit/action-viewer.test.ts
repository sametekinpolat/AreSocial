import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * Every server action and cookie route learns who is asking from
 * `requireViewer` or `optionalViewer` (#469). One that works for everyone,
 * whatever their account still has to do, is listed here.
 */
const OPEN_ACTIONS = [
  // Signing in and out, signing up, and links from an email.
  "account-deletion.ts signOutFromDeletionAction",
  "auth.ts checkUsernameAvailability",
  "auth.ts confirmNotMeAction",
  "auth.ts loginAction",
  "auth.ts loginTwoFactorAction",
  "auth.ts loginWithProvider",
  "auth.ts logoutAction",
  "auth.ts registerAction",
  "auth.ts requestPasswordResetAction",
  "auth.ts resendVerificationEmailAction",
  "auth.ts resetPasswordAction",
  "auth.ts sendTwoFactorEmailCodeAction",
  "email-links.ts refuseEmailChangeAction",
  "email-links.ts refuseStaffVerificationAction",
  "two-factor.ts cancelTwoFactorResetByLinkAction",
  "verify.ts continueAfterVerifyAction",
  "verify.ts refuseSignUpAction",
  "verify.ts verifyWithPasswordAction",
  // The same for everyone.
  "flairs.ts getComposerFlairsAction",
  "media.ts getUploadSwitchesAction",
];
/** Only says whether this browser is signed in. */
const OPEN_ROUTES = ["(auth)/verify/status/route.ts"];

const HELPERS = ["requireViewer", "optionalViewer"];
const src = fileURLToPath(new URL("../../src", import.meta.url));

/** The exported functions of a file, each with whether it reaches a helper, directly or through its own functions. */
function exportedFunctions(source: string): { name: string; checked: boolean }[] {
  const file = ts.createSourceFile("file.ts", source, ts.ScriptTarget.Latest, true);
  const functions = new Map<string, { exported: boolean; uses: Set<string> }>();
  const add = (name: string, node: ts.Node, statement: ts.HasModifiers) => {
    const uses = new Set<string>();
    const visit = (n: ts.Node) => {
      if (ts.isIdentifier(n)) uses.add(n.text);
      ts.forEachChild(n, visit);
    };
    ts.forEachChild(node, visit);
    functions.set(name, { exported: !!ts.getModifiers(statement)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword), uses });
  };
  for (const statement of file.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name) add(statement.name.text, statement, statement);
    if (ts.isVariableStatement(statement)) {
      for (const d of statement.declarationList.declarations) {
        if (ts.isIdentifier(d.name) && d.initializer) add(d.name.text, d.initializer, statement);
      }
    }
  }
  const reaches = (name: string, seen = new Set<string>()): boolean => {
    if (HELPERS.includes(name)) return true;
    if (seen.has(name)) return false;
    seen.add(name);
    return [...(functions.get(name)?.uses ?? [])].some((used) => reaches(used, seen));
  };
  return [...functions].filter(([, f]) => f.exported).map(([name]) => ({ name, checked: reaches(name) }));
}

/** Whether the file takes `auth` from "@/auth", under any name. */
function importsAuth(source: string): boolean {
  return ts.createSourceFile("file.ts", source, ts.ScriptTarget.Latest).statements.some(
    (s) =>
      ts.isImportDeclaration(s) &&
      (s.moduleSpecifier as ts.StringLiteral).text === "@/auth" &&
      !!s.importClause?.namedBindings &&
      (ts.isNamespaceImport(s.importClause.namedBindings) ||
        s.importClause.namedBindings.elements.some((e) => (e.propertyName ?? e.name).text === "auth"))
  );
}

describe("who is asking", () => {
  const actions = join(src, "actions");
  const files = readdirSync(actions).filter((f) => f.endsWith(".ts"));

  it("comes from a helper in every server action that isn't open to everyone", () => {
    const open = files.flatMap((file) =>
      exportedFunctions(readFileSync(join(actions, file), "utf8"))
        .filter((f) => !f.checked)
        .map((f) => `${file} ${f.name}`)
    );
    expect(open.sort()).toEqual([...OPEN_ACTIONS].sort());
  });

  it("is never read from auth() in an action or a cookie route", () => {
    const routes = readdirSync(join(src, "app"), { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith("route.ts"))
      .map((f) => join(src, "app", f));
    const direct = [...files.map((f) => join(actions, f)), ...routes]
      .filter((path) => importsAuth(readFileSync(path, "utf8")))
      .map((path) => relative(join(src, "app"), path).replaceAll("\\", "/"));
    expect(direct).toEqual(OPEN_ROUTES);
  });

  it("notices an action without a helper", () => {
    const found = exportedFunctions(`
      async function viewer() { return requireViewer("Please log in."); }
      async function bare() { return 1; }
      export async function direct() { return optionalViewer(); }
      export async function through() { return viewer(); }
      export async function without() { return bare(); }
      export const arrow = async () => bare();
    `);
    expect(found.filter((f) => !f.checked).map((f) => f.name)).toEqual(["without", "arrow"]);
    expect(importsAuth('import { auth as session, signIn } from "@/auth";')).toBe(true);
    expect(importsAuth('import { signIn } from "@/auth";')).toBe(false);
  });
});
