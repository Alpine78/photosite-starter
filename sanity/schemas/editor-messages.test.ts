import { readdirSync, readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { INTERNAL_REFERENCE } from "../../studio/editor-text-policy";

/** Every string a schema module can show, including validator messages built at run time. */
function schemaSourceStrings(): { file: string; text: string }[] {
  const directory = new URL("./", import.meta.url);
  return readdirSync(directory).filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts")).flatMap((file) => {
    const found: { file: string; text: string }[] = [];
    const visit = (node: ts.Node): void => {
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) found.push({ file, text: node.text });
      if (ts.isTemplateExpression(node)) found.push({ file, text: [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join("…") });
      ts.forEachChild(node, visit);
    };
    visit(ts.createSourceFile(file, readFileSync(new URL(file, directory), "utf8"), ts.ScriptTarget.Latest, true));
    return found;
  });
}

describe("editor-facing schema text", () => {
  it("keeps decision references and markup terms out of every schema string, validator messages included", () => {
    const strings = schemaSourceStrings();
    expect(strings.length).toBeGreaterThan(100);
    for (const { file, text } of strings) expect(text, file).not.toMatch(INTERNAL_REFERENCE);
  });
});
