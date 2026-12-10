import { describe, expect, it } from "vitest";
import { defineSchemaTypes } from "../sanity/schemas";
import { LOCALIZED_SLUG_PATTERN } from "../sanity/schemas/localized-slug";
import {
  MAX_GENERATED_PATH_SEGMENT_LENGTH as MAX,
  PATH_SEGMENT_SOURCES,
  generateState,
  isPathSegmentField,
  pathSegmentCopy,
  pathSegmentFromTitle,
  pathSegmentSourceFor,
} from "./path-segment";

describe("pathSegmentFromTitle", () => {
  it.each([
    ["Äänekosken syysvärit", "aanekosken-syysvarit"],
    ["Åland & Öland — kesä 2024", "aland-oland-kesa-2024"],
    ["  Hääkuvaus: ”Kirkko”, juhla…  ", "haakuvaus-kirkko-juhla"],
    ["Straße, Ærø, Łódź, Þórsmörk, İstanbul, Dağ", "strasse-aero-lodz-thorsmork-istanbul-dag"],
    ["Crème brûlée 🍮 recipe", "creme-brulee-recipe"],
    ["already-a-slug", "already-a-slug"],
    ["Snake_case and CamelCase", "snake-case-and-camelcase"],
    ["日本の秋", ""],
    ["— 🎉 —", ""],
    ["", ""],
  ])("%j → %j", (title, expected) => {
    expect(pathSegmentFromTitle(title)).toBe(expected);
  });

  it("always produces a value every path-segment validator accepts, or nothing", () => {
    for (const title of ["Ääö", "a--b", "-x-", "1 2 3", "Ω mega", "x".repeat(200), "ab ".repeat(60)]) {
      const segment = pathSegmentFromTitle(title);
      expect(segment === "" || LOCALIZED_SLUG_PATTERN.test(segment)).toBe(true);
      expect(segment.length).toBeLessThanOrEqual(MAX);
    }
  });

  it("keeps whole words when cutting a long value", () => {
    const words = (lengths: number[]) => lengths.map((length) => "a".repeat(length)).join(" ");
    expect(pathSegmentFromTitle(words([95]))).toHaveLength(95);
    expect(pathSegmentFromTitle(words([96]))).toHaveLength(96);
    // A separator exactly at the limit keeps the full 96 characters.
    expect(pathSegmentFromTitle(words([96, 3]))).toBe("a".repeat(96));
    expect(pathSegmentFromTitle(words([47, 48]))).toHaveLength(96);
    expect(pathSegmentFromTitle(words([47, 49]))).toBe("a".repeat(47));
    expect(pathSegmentFromTitle(words([10, 90]))).toBe("a".repeat(10));
  });

  it("cuts a single word longer than the limit at the limit", () => {
    expect(pathSegmentFromTitle("a".repeat(97))).toBe("a".repeat(96));
    expect(pathSegmentFromTitle(`${"a".repeat(120)} tail`)).toBe("a".repeat(96));
  });
});

describe("which fields generate", () => {
  const types = defineSchemaTypes({ datasetVisibility: "public", storyRootPaths: ["/stories"] });
  const fieldsOf = (name: string) => (types.find((type) => type.name === name) as { fields: { name: string; type: string }[] }).fields;

  it("offers generation for articles, galleries and services from a field they declare", () => {
    for (const [type, source] of Object.entries(PATH_SEGMENT_SOURCES)) {
      const fields = fieldsOf(type);
      expect(fields.find((field) => field.name === "slug")?.type).toBe("string");
      expect(fields.find((field) => field.name === source.field)?.type).toBe("string");
    }
    expect(pathSegmentSourceFor("article")).toEqual({ field: "title", fixedOncePublished: true });
    expect(pathSegmentSourceFor("gallery")).toEqual({ field: "title", fixedOncePublished: true });
    expect(pathSegmentSourceFor("service")).toEqual({ field: "name", fixedOncePublished: false });
  });

  it("leaves categories, other types and inherited keys alone", () => {
    expect(fieldsOf("category").find((field) => field.name === "slug")?.type).toBe("array");
    for (const type of ["category", "poll", "media", "toString", "constructor", undefined, 1]) {
      expect(pathSegmentSourceFor(type)).toBeUndefined();
    }
  });

  it("matches only a document's own top-level slug string", () => {
    expect(isPathSegmentField(["slug"], { jsonType: "string" })).toBe(true);
    expect(isPathSegmentField(["sections", { _key: "a" }, "slug"], { jsonType: "string" })).toBe(false);
    expect(isPathSegmentField(["slug", { _key: "a" }, "value"], { jsonType: "string" })).toBe(false);
    expect(isPathSegmentField(["slug"], { jsonType: "array" })).toBe(false);
    expect(isPathSegmentField(["title"], { jsonType: "string" })).toBe(false);
  });
});

describe("generateState", () => {
  const base = { value: undefined, sourceText: "Syysvärit", readOnly: false, fixedOncePublished: true, publication: "unpublished" } as const;

  it("offers the generated value for an unpublished document", () => {
    expect(generateState(base)).toEqual({ hidden: false, disabled: false, generated: "syysvarit" });
  });

  it("hides the button on a published article or gallery and while publication is unknown", () => {
    expect(generateState({ ...base, publication: "published" }).hidden).toBe(true);
    expect(generateState({ ...base, publication: "pending" }).hidden).toBe(true);
  });

  it("keeps the button on a published service", () => {
    expect(generateState({ ...base, fixedOncePublished: false, publication: "published" }).hidden).toBe(false);
  });

  it("disables the button when there is nothing to do or the field is read-only", () => {
    expect(generateState({ ...base, sourceText: undefined }).disabled).toBe(true);
    expect(generateState({ ...base, sourceText: "  " }).disabled).toBe(true);
    expect(generateState({ ...base, sourceText: 42 }).disabled).toBe(true);
    expect(generateState({ ...base, value: "syysvarit" }).disabled).toBe(true);
    expect(generateState({ ...base, readOnly: true }).disabled).toBe(true);
    expect(generateState({ ...base, value: "vanha" }).disabled).toBe(false);
  });
});

it("labels the button in the interface language", () => {
  expect(pathSegmentCopy("fi-FI", "title")).toBe("Luo otsikosta");
  expect(pathSegmentCopy("fi-FI", "name")).toBe("Luo nimestä");
  expect(pathSegmentCopy("en-US", "title")).toBe("Generate from title");
  expect(pathSegmentCopy("en-US", "name")).toBe("Generate from name");
});
