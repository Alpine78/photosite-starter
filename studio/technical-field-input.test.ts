import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FieldProps } from "sanity";
import type { TechnicalFieldDisclosureProps } from "./technical-field-disclosure";
import { TECHNICAL_OPTION } from "./technical-field";

const native = vi.hoisted(() => ({
  form: {} as Record<string, unknown>,
  edit: { ready: true, published: null as Record<string, unknown> | null },
  locale: "fi-FI",
  useEditState: vi.fn(),
  rows: [] as TechnicalFieldDisclosureProps[],
}));
vi.mock("sanity", async (importOriginal) => {
  const actual = await importOriginal<typeof import("sanity")>();
  return {
    ...actual,
    useFormValue: (path: readonly string[]) => native.form[path[0]],
  };
});
vi.mock("sanity/i18n", async (importOriginal) => ({
  ...await importOriginal<typeof import("sanity/i18n")>(), useCurrentLocale: () => ({ id: native.locale }),
}));
vi.mock("sanity/_dangerously_use_private_internals_that_do_not_follow_semver/lazy", () => ({
  useEditState: (id: string, type: string) => { native.useEditState(id, type); return native.edit; },
}));
// The presentational row is replaced so its props can be inspected.
vi.mock("./technical-field-disclosure", () => ({
  TechnicalFieldDisclosure: (props: TechnicalFieldDisclosureProps) => {
    native.rows.push(props);
    return createElement("div", { "data-row": props.title });
  },
}));
import { LocalizedField } from "./localized-form";

type Overrides = Partial<{ name: string; value: unknown; validation: unknown[]; focused: boolean; kind: string; title: string; path: unknown[] }>;
function render(overrides: Overrides = {}) {
  const renderDefault = vi.fn((props: FieldProps) => createElement("p", { "data-title": props.title }, "native"));
  const { name = "contentId", value = "story-1", validation = [], focused = false, kind = "identifier", title = "Content identifier", path } = overrides;
  const props = {
    name, value, validation, title, description: undefined, path: path ?? [name],
    schemaType: { name: "string", jsonType: "string", options: { [TECHNICAL_OPTION]: kind } },
    inputProps: { focused }, renderDefault,
  } as unknown as FieldProps;
  const html = renderToStaticMarkup(createElement(LocalizedField, props));
  return { html, renderDefault, row: native.rows.at(-1) };
}

beforeEach(() => {
  vi.clearAllMocks();
  native.rows = [];
  native.locale = "fi-FI";
  native.form = { _type: "article", _id: "drafts.story-doc" };
  native.edit = { ready: true, published: { contentId: "story-1" } };
});

describe("identifiers through the localized field wrapper", () => {
  it("shows a published, unchanged identifier as a compact row with the translated title", () => {
    const { row, renderDefault } = render();
    expect(native.useEditState).toHaveBeenLastCalledWith("story-doc", "article");
    expect(row).toMatchObject({ title: "Sisällön pysyvä tunniste", showLabel: "Näytä", hideLabel: "Piilota", open: false });
    expect(row!.note).toContain("julkaistussa versiossa");
    // Closed: Sanity's own field is not rendered.
    expect(renderDefault).not.toHaveBeenCalled();
  });

  it("names the row in English for an English interface", () => {
    native.locale = "en-US";
    expect(render().row).toMatchObject({ title: "Content identifier", showLabel: "Show" });
  });

  it("keeps the ordinary translated field when the document is new or publication is pending", () => {
    for (const edit of [{ ready: true, published: null }, { ready: false, published: null }]) {
      native.edit = edit;
      const { html, row } = render();
      expect(row).toBeUndefined();
      expect(html).toContain('data-title="Sisällön pysyvä tunniste"');
    }
  });

  it("keeps the ordinary field for a changed value, a validation message, focus or no document id", () => {
    expect(render({ value: "story-2" }).row).toBeUndefined();
    expect(render({ validation: [{ level: "error" }] }).row).toBeUndefined();
    expect(render({ focused: true }).row).toBeUndefined();
    native.form._id = undefined;
    expect(render().row).toBeUndefined();
  });

  it("leaves nested fields and unmarked fields alone", () => {
    expect(render({ path: ["navigation", 3, "categoryId"] }).row).toBeUndefined();
    expect(render({ kind: "other" }).row).toBeUndefined();
    expect(native.useEditState).not.toHaveBeenCalled();
  });
});

describe("generated ordering keys", () => {
  it("are compact when populated and valid, without a publication lookup", () => {
    native.form = { _type: "galleryPlacement", _id: "drafts.p" };
    const { row } = render({ name: "shuffledOrder", kind: "generated", title: "Shuffled order key (generated)", value: "a".repeat(64) });
    expect(row).toMatchObject({ title: "Sekoitusjärjestyksen avain (generoitu)" });
    expect(row!.note).toContain("Generoitu automaattisesti");
    expect(native.useEditState).not.toHaveBeenCalled();
  });

  it("show the ordinary field with its validation message when malformed", () => {
    const { row, html } = render({ name: "shuffledOrder", kind: "generated", value: "bad", validation: [{ level: "error" }] });
    expect(row).toBeUndefined();
    expect(html).toContain("native");
  });
});
