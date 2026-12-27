import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { set, type StringInputProps } from "sanity";
import type { PathSegmentGenerateProps } from "./path-segment-button";

const native = vi.hoisted(() => ({
  form: {} as Record<string, unknown>,
  edit: { ready: true, published: null as object | null },
  useEditState: vi.fn(),
  buttons: [] as PathSegmentGenerateProps[],
}));
vi.mock("sanity", async (importOriginal) => {
  const actual = await importOriginal<typeof import("sanity")>();
  return {
    ...actual,
    useFormValue: (path: readonly string[]) => native.form[path[0]],
  };
});
vi.mock("sanity/_dangerously_use_private_internals_that_do_not_follow_semver/lazy", () => ({
  useEditState: (id: string, type: string) => { native.useEditState(id, type); return native.edit; },
}));
// The presentational button is replaced so its props, including the press handler, can be inspected.
vi.mock("./path-segment-button", () => ({
  PathSegmentGenerate: (props: PathSegmentGenerateProps) => {
    native.buttons.push(props);
    return createElement("div", { "data-button": props.label, "data-disabled": String(props.disabled) }, props.children);
  },
}));
import { PathSegmentField } from "./path-segment-input";

function render(overrides: Partial<StringInputProps> = {}, locale = "fi-FI") {
  const input = { value: undefined, readOnly: false, onChange: vi.fn(), ...overrides } as unknown as StringInputProps;
  const html = renderToStaticMarkup(createElement(PathSegmentField, { input, locale }, createElement("input", { "data-native": "" })));
  return { html, input, button: native.buttons.at(-1) };
}

beforeEach(() => {
  vi.clearAllMocks();
  native.buttons = [];
  native.edit = { ready: true, published: null };
  native.form = { _type: "article", _id: "drafts.story-1", title: "Syysvärit" };
});

describe("articles and galleries", () => {
  it("offers the button on an unpublished document and patches only when pressed", () => {
    const { html, input, button } = render();
    expect(html).toContain('data-native=""');
    expect(button).toMatchObject({ label: "Luo otsikosta", disabled: false });
    expect(input.onChange).not.toHaveBeenCalled();
    button!.onGenerate();
    expect(input.onChange).toHaveBeenCalledTimes(1);
    expect(input.onChange).toHaveBeenCalledWith(set("syysvarit"));
  });

  it("looks up the published counterpart of a draft or release version", () => {
    for (const id of ["drafts.story-1", "versions.rABC.story-1", "story-1"]) {
      native.form._id = id;
      render();
      expect(native.useEditState).toHaveBeenLastCalledWith("story-1", "article");
    }
  });

  it("shows no button until publication is known, and none once published", () => {
    native.edit = { ready: false, published: null };
    expect(render().button).toBeUndefined();
    native.edit = { ready: true, published: { _id: "story-1" } };
    const { html, button } = render();
    expect(button).toBeUndefined();
    expect(html).toContain('data-native=""');
  });

  it("generates a gallery's segment from its title, labelled in English", () => {
    native.form = { _type: "gallery", _id: "drafts.g", title: "Coastal Light" };
    const { button, input } = render({ value: "old" }, "en-US");
    expect(button).toMatchObject({ label: "Generate from title", disabled: false });
    button!.onGenerate();
    expect(input.onChange).toHaveBeenCalledWith(set("coastal-light"));
  });

  it("disables the button when the value already matches, the title is empty or the field is read-only", () => {
    expect(render({ value: "syysvarit" }).button?.disabled).toBe(true);
    expect(render({ readOnly: true }).button?.disabled).toBe(true);
    native.form.title = undefined;
    expect(render().button?.disabled).toBe(true);
  });

  it("renders the default input alone without a document id", () => {
    native.form._id = undefined;
    const { html, button } = render();
    expect(button).toBeUndefined();
    expect(html).toContain('data-native=""');
    expect(native.useEditState).not.toHaveBeenCalled();
  });
});

describe("services and other types", () => {
  it("keeps the button on a published service, from its name, without a publication lookup", () => {
    native.form = { _type: "service", _id: "service-1", name: "Hääkuvaus" };
    native.edit = { ready: true, published: { _id: "service-1" } };
    const { button, input } = render();
    expect(native.useEditState).not.toHaveBeenCalled();
    expect(button).toMatchObject({ label: "Luo nimestä", disabled: false });
    button!.onGenerate();
    expect(input.onChange).toHaveBeenCalledWith(set("haakuvaus"));
  });

  it("leaves a slug field of any other document type untouched", () => {
    native.form = { _type: "keyword", _id: "k", title: "Anything" };
    const { html, button } = render();
    expect(button).toBeUndefined();
    expect(html).toContain('data-native=""');
  });
});
