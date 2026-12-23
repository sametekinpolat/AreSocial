import ts from "typescript";
import { appSources, buildAppCss } from "./styled";

/**
 * Tailwind skips a class it doesn't know without a word, and some of the web's
 * (Tailwind 4) classes don't exist in the app (Tailwind 3, own palette) (#433).
 */

/** Class names that have a rule in the app's stylesheet. */
const known = new Set([...buildAppCss().matchAll(/\.((?:\\.|[\w-])+)/g)].map((m) => m[1].replace(/\\(.)/g, "$1")));

/** What a class looks like outside `className`, for the class maps in the kit such as `SIZES` in button.tsx. */
const LOOKS_LIKE_CLASS =
  /^(?:[a-z]+:)*-?(?:bg|text|border|rounded|font|leading|tracking|gap|size|min-w|min-h|max-w|max-h|[wh]|[pm][xytrbl]?|inset|top|bottom|left|right|z|opacity|flex|items|justify|self)-[\w./[\]#%-]+$/;

/** Every class in a file, with its line. */
function classesIn(source: string) {
  const file = ts.createSourceFile("file.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: { name: string; line: number }[] = [];
  const visit = (node: ts.Node, inClassName: boolean) => {
    // Names of modules, and text compared against, are not classes.
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    if (ts.isJsxAttribute(node)) inClassName = /className$/i.test(node.name.getText());
    else if (ts.isCallExpression(node)) inClassName = node.expression.getText() === "cx";
    else if (ts.isBinaryExpression(node) && /^[!=]==?$/.test(node.operatorToken.getText())) inClassName = false;
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      const line = file.getLineAndCharacterOfPosition(node.getStart()).line + 1;
      const names = node.text.split(/\s+/).filter(Boolean);
      // Outside `className`, one ordinary word makes it a sentence.
      if (inClassName || names.every((name) => known.has(name) || LOOKS_LIKE_CLASS.test(name))) {
        found.push(...names.map((name) => ({ name, line })));
      }
    }
    ts.forEachChild(node, (child) => visit(child, inClassName));
  };
  visit(file, false);
  return found;
}

const missing = (source: string) => classesIn(source).filter(({ name }) => !known.has(name));

describe("classes in the app (#433)", () => {
  it("all have a style", () => {
    const files = appSources();
    expect(files.length).toBeGreaterThan(100);
    expect(files.flatMap(({ path, source }) => missing(source).map(({ name, line }) => `${path}:${line} ${name}`))).toEqual([]);
  });

  it("leaves sentences alone", () => {
    expect(missing(`const hint = "Report self-harm or text-only posts";`)).toEqual([]);
  });

  it("finds a missing class in className, cx and class maps", () => {
    const source = [
      `const SIZES = { lg: { box: "h-999 px-6" } };`,
      `const a = <View className="flex-1 nonsense" />;`,
      `const b = <View className={cx("gap-2", on && "bg-nothing")} />;`,
    ].join("\n");
    expect(missing(source)).toEqual([
      { name: "h-999", line: 1 },
      { name: "nonsense", line: 2 },
      { name: "bg-nothing", line: 3 },
    ]);
  });
});
