import { describe, expect, it } from "vitest";
import { TECHNICAL_OPTION, disclosureView, isPopulated, showsCompact, technicalFieldCopy, technicalKindOf } from "./technical-field";

describe("technicalKindOf", () => {
  it("reads only the Studio's own marker", () => {
    expect(technicalKindOf({ options: { [TECHNICAL_OPTION]: "identifier" } })).toBe("identifier");
    expect(technicalKindOf({ options: { [TECHNICAL_OPTION]: "generated" } })).toBe("generated");
    for (const options of [undefined, null, {}, { list: [] }, { [TECHNICAL_OPTION]: "other" }]) {
      expect(technicalKindOf({ options })).toBeUndefined();
    }
  });
});

describe("showsCompact", () => {
  const identifier = { kind: "identifier", value: "story-1", published: { contentId: "story-1" }, fieldName: "contentId", validationCount: 0, engaged: false } as const;

  it("compacts an identifier equal to the published value", () => {
    expect(showsCompact(identifier)).toBe(true);
  });

  it("keeps the ordinary field while publication is unknown, unpublished or different", () => {
    expect(showsCompact({ ...identifier, published: undefined })).toBe(false);
    expect(showsCompact({ ...identifier, published: null })).toBe(false);
    expect(showsCompact({ ...identifier, published: { contentId: "story-0" } })).toBe(false);
    // A published article without an end gallery: a newly typed value is not the published one.
    expect(showsCompact({ ...identifier, fieldName: "endGalleryId", published: { contentId: "story-1" } })).toBe(false);
  });

  it("keeps the ordinary field when it needs attention", () => {
    expect(showsCompact({ ...identifier, validationCount: 1 })).toBe(false);
    expect(showsCompact({ ...identifier, engaged: true })).toBe(false);
    expect(showsCompact({ ...identifier, value: "" })).toBe(false);
    expect(showsCompact({ ...identifier, value: undefined })).toBe(false);
  });

  it("compacts a populated, valid generated key regardless of publication", () => {
    const generated = { ...identifier, kind: "generated", fieldName: "shuffledOrder", published: undefined } as const;
    expect(showsCompact(generated)).toBe(true);
    expect(showsCompact({ ...generated, validationCount: 1 })).toBe(false);
    expect(showsCompact({ ...generated, value: "" })).toBe(false);
  });
});

it("treats only a non-empty string as populated", () => {
  expect([undefined, null, "", 0, {}].some(isPopulated)).toBe(false);
  expect(isPopulated("x")).toBe(true);
});

it("words the row for identifiers and generated keys in the interface language", () => {
  expect(technicalFieldCopy("fi-FI", "identifier")).toEqual({ note: "Sama kuin julkaistussa versiossa. Pysyvää tunnistetta ei vaihdeta.", show: "Näytä", hide: "Piilota" });
  expect(technicalFieldCopy("en-US", "generated").note).toBe("Generated automatically; not editable.");
});

describe("disclosureView", () => {
  it("collapses only a field that needs nothing until the editor opens it", () => {
    expect(disclosureView({ revealed: "never", compact: true, focused: false })).toEqual({ open: false, canHide: true });
    expect(disclosureView({ revealed: "never", compact: false, focused: false })).toBe("default");
  });

  it("keeps the disclosure structure once opened, so a focused input is not remounted", () => {
    expect(disclosureView({ revealed: "open", compact: true, focused: false })).toEqual({ open: true, canHide: true });
    expect(disclosureView({ revealed: "open", compact: true, focused: true })).toEqual({ open: true, canHide: false });
    // Editing changed the value or raised a validation message: open, and it cannot be hidden.
    expect(disclosureView({ revealed: "open", compact: false, focused: false })).toEqual({ open: true, canHide: false });
    expect(disclosureView({ revealed: "closed", compact: false, focused: false })).toEqual({ open: true, canHide: false });
    expect(disclosureView({ revealed: "closed", compact: true, focused: false })).toEqual({ open: false, canHide: true });
  });
});
