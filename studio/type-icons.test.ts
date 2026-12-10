import { describe, expect, it } from "vitest";
import { defineSchemaTypes } from "../sanity/schemas";
import { DOCUMENT_TYPE_ICONS, withTypeIcon } from "./type-icons";

describe("document type icons", () => {
  it.each(["public", "private"] as const)("gives every %s document type its own icon", (datasetVisibility) => {
    const documents = defineSchemaTypes({ datasetVisibility, storyRootPaths: ["/stories"] }).filter((type) => type.type === "document");
    for (const type of documents) expect((withTypeIcon(type) as { icon?: unknown }).icon, type.name).toBeTruthy();
  });
  it("uses a different icon for each document type", () => {
    const icons = Object.values(DOCUMENT_TYPE_ICONS);
    expect(new Set(icons).size).toBe(icons.length);
  });
  it("keeps a declared icon and leaves object types alone", () => {
    const declared = () => null;
    const document = { name: "article", title: "Article", type: "document" as const, fields: [], icon: declared };
    expect(withTypeIcon(document).icon).toBe(declared);
    const object = { name: "article", title: "Inline", type: "object" as const, fields: [] };
    expect(withTypeIcon(object)).toBe(object);
  });
});
