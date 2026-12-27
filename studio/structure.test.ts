import { describe, expect, it } from "vitest";
import { createSchema } from "sanity";
import { createStructureBuilder } from "sanity/_dangerously_use_private_internals_that_do_not_follow_semver/structure";
import { defineSchemaTypes } from "../sanity/schemas";
import { editorialStructureFor, LANGUAGE_LIST_FILTER, type EditorialStructureOptions } from "./structure";
import { withTypeIcon } from "./type-icons";

type Node = { id: string; type: string; icon?: unknown; schemaType?: { icon?: unknown }; title?: string; i18n?: { title: { key: string } }; schemaTypeName?: string;
  options?: { filter?: string; params?: Record<string, unknown> }; items?: Node[]; child?: Node | unknown; menuItems?: unknown[] };

// The real structure builder over the configured schema, so the test reads what the Studio renders.
function build(options: EditorialStructureOptions): Node[] {
  const types = defineSchemaTypes({ datasetVisibility: "public", storyRootPaths: ["/stories"] }).map(withTypeIcon);
  const schema = createSchema({ name: "structure-test", types: types as never });
  const workspace = { schema, templates: [], i18n: { t: (key: string) => key }, document: { resolveNewDocumentOptions: () => [] } };
  const S = createStructureBuilder({ workspace } as never);
  const root = editorialStructureFor(options)(S, { getClient: () => ({}) } as never) as { serialize(): Node };
  return root.serialize().items ?? [];
}
const item = (items: Node[], id: string) => items.find((entry) => entry.id === id) as Node;
const child = (node: Node) => node.child as Node;

describe("editorial structure", () => {
  it("opens page types by configured language, keeping every document reachable", () => {
    const items = build({ authoringLanguages: ["fi", "en", "fi"] });
    for (const type of ["article", "gallery", "service", "poll"]) {
      const list = child(item(items, type));
      expect(list.type).toBe("list");
      expect(list.items!.map((entry) => entry.id)).toEqual([`${type}-fi`, `${type}-en`, expect.stringMatching(/^__divider__/), `${type}-all`]);
      for (const language of ["fi", "en"]) {
        const entry = item(list.items!, `${type}-${language}`);
        expect(entry.i18n?.title.key).toBe(`structure.language.${language}.title`);
        expect(entry.icon).toBeTruthy();
        expect(child(entry)).toMatchObject({ type: "documentList", schemaTypeName: type, options: { filter: LANGUAGE_LIST_FILTER, params: { type, language } } });
        expect(child(entry).menuItems!.length).toBeGreaterThan(0);
      }
      const all = item(list.items!, `${type}-all`);
      expect(all.i18n?.title.key).toBe("structure.all-languages.title");
      expect(child(all)).toMatchObject({ type: "documentList", schemaTypeName: type, options: { filter: "_type == $type", params: { type } } });
    }
  });

  it("keeps single-type lists for types without a document language", () => {
    const items = build({ authoringLanguages: ["fi", "en"] });
    for (const type of ["clientDeliveryGallery", "galleryPlacement", "media", "category", "keyword"]) {
      expect(child(item(items, type))).toMatchObject({ type: "documentList", schemaTypeName: type });
    }
  });

  it("lists one language when only one is configured, and none without configuration", () => {
    expect(child(item(build({ authoringLanguages: ["fi"] }), "article")).items!.map((entry) => entry.id))
      .toEqual(["article-fi", expect.stringMatching(/^__divider__/), "article-all"]);
    expect(child(item(build({}), "article"))).toMatchObject({ type: "documentList", schemaTypeName: "article" });
  });

  // A list item without its own icon shows its schema type's icon (Sanity's PaneItem fallback).
  it("gives every entry an icon", () => {
    for (const entry of build({ authoringLanguages: ["fi", "en"], proofGalleries: true })) {
      if (entry.type !== "divider") expect(entry.icon ?? entry.schemaType?.icon, entry.id).toBeTruthy();
    }
  });
});
