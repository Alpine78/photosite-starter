import { describe, expect, it } from "vitest";
import { Schema } from "@sanity/schema";
import { defineSchemaTypes } from "../sanity/schemas";
import { withTechnicalIdentifiers } from "./technical-identifiers";
import { studioInterfaceText } from "./interface-locales";
import { TECHNICAL_OPTION, technicalKindOf } from "./technical-field";

type Field = { name: string; title?: string; options?: Record<string, unknown>; hidden?: (context: { value?: unknown }) => boolean; validation?: unknown; to?: unknown };
const fieldsOf = (type: { fields: readonly unknown[] }) => type.fields as Field[];

describe("Studio technical identity presentation", () => {
  it.each(["public", "private"] as const)("preserves every %s value/validation/reference contract", (datasetVisibility) => {
    const types = defineSchemaTypes({ datasetVisibility, storyRootPaths: ["/stories"] });
    const adapted = types.map(withTechnicalIdentifiers);
    for (let index = 0; index < types.length; index++) {
      const original = types[index], view = adapted[index];
      expect(view.validation).toBe(original.validation);
      expect(view.preview).toBe(original.preview);
      expect(view).not.toHaveProperty("fieldsets");
      expect(view.fields).toHaveLength(original.fields.length);
      for (const field of fieldsOf(original)) {
        const rendered = fieldsOf(view).find(({ name }) => name === field.name)!;
        expect(rendered.validation).toBe(field.validation);
        expect(rendered.to).toBe(field.to);
        if (rendered === field) continue;
        // Only the title, a presentation marker and (for generated keys) visibility change.
        const presentation = ["title", "options", "hidden"];
        const rest = (value: Field) => Object.fromEntries(Object.entries(value).filter(([key]) => !presentation.includes(key)));
        expect(rest(rendered)).toEqual(rest(field));
        expect(rendered.options).toEqual({ ...field.options, [TECHNICAL_OPTION]: technicalKindOf(rendered) });
        expect(studioInterfaceText(rendered.title, "fi-FI")).not.toBe(rendered.title);
        expect(rendered.hidden === undefined).toBe(technicalKindOf(rendered) === "identifier");
      }
      const marked = fieldsOf(view).filter((field) => technicalKindOf(field));
      if (marked.length) {
        // Technical fields sit at the end, after every authored field.
        expect(fieldsOf(view).slice(-marked.length)).toEqual(marked);
        expect(withTechnicalIdentifiers(view)).toBe(view);
      } else expect(view).toBe(original);
    }
    const compiled = Schema.compile({ name: "technical", types: adapted });
    expect(compiled.get("category")?.fields.at(-1)?.name).toBe("categoryId");
    // Reordering the Studio form never changes the dependency-free definitions.
    expect(types.find(({ name }) => name === "category")?.fields[0].name).toBe("categoryId");
  });

  it("marks identifiers and hides an empty generated ordering key", () => {
    const placement = defineSchemaTypes({ datasetVisibility: "public", storyRootPaths: ["/stories"] })
      .map(withTechnicalIdentifiers).find(({ name }) => name === "galleryPlacement")!;
    const kinds = Object.fromEntries(fieldsOf(placement).filter((field) => technicalKindOf(field)).map((field) => [field.name, technicalKindOf(field)]));
    expect(kinds).toEqual({ placementId: "identifier", shuffledOrder: "generated", shuffledOrderSeed: "generated" });
    const seed = fieldsOf(placement).find(({ name }) => name === "shuffledOrderSeed")!;
    for (const value of [undefined, null, ""]) expect(seed.hidden!({ value })).toBe(true);
    expect(seed.hidden!({ value: "seed-2024" })).toBe(false);
    // A malformed populated key stays visible, so its validation message can be read.
    expect(seed.hidden!({ value: "not-hex" })).toBe(false);
  });
});
