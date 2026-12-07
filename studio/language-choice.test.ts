import { describe, expect, it } from "vitest";
import { languageChoiceName, languageChoiceOptions, offersLanguageChoice } from "./language-choice";
import { interfaceLanguageNames, localeMenuCopy } from "./locale-menu";

describe("document language choice", () => {
  const string = { jsonType: "string" };
  it("applies to string language fields at any depth that offer no list of their own", () => {
    expect(offersLanguageChoice(["language"], string, ["fi", "en"])).toBe(true);
    expect(offersLanguageChoice(["slugs", { _key: "a" }, "language"], string, ["fi", "en"])).toBe(true);
    expect(offersLanguageChoice(["title"], string, ["fi", "en"])).toBe(false);
    expect(offersLanguageChoice(["language"], { jsonType: "object" }, ["fi", "en"])).toBe(false);
    expect(offersLanguageChoice(["language"], { ...string, options: { list: ["fi"] } }, ["fi", "en"])).toBe(false);
    expect(offersLanguageChoice(["language"], string, [])).toBe(false);
  });
  it("keeps a stored language the configuration no longer lists", () => {
    expect(languageChoiceOptions(["fi", "en"], "fi")).toEqual(["fi", "en"]);
    expect(languageChoiceOptions(["fi", "en"], undefined)).toEqual(["fi", "en"]);
    expect(languageChoiceOptions(["fi", "en"], "sv")).toEqual(["fi", "en", "sv"]);
  });
  it("names languages in the interface language and shows an invalid code as written", () => {
    expect(languageChoiceName("fi", "fi-FI")).toBe("Suomi");
    expect(languageChoiceName("en", "fi-FI")).toBe("Englanti");
    expect(languageChoiceName("fi", "en-US")).toBe("Finnish");
    expect(languageChoiceName("not a tag", "en-US")).toBe("not a tag");
  });
});

describe("interface language menu text", () => {
  it("names each interface language in its own words, keeping regions apart only when needed", () => {
    expect([...interfaceLanguageNames([{ id: "fi-FI", title: "Finnish" }, { id: "en-US", title: "English (US)" }]).values()])
      .toEqual(["Suomi", "English"]);
    expect(interfaceLanguageNames([{ id: "en-US", title: "a" }, { id: "en-GB", title: "b" }]).get("en-GB")).toBe("British English");
    expect(interfaceLanguageNames([{ id: "x-invalid!", title: "Custom" }]).get("x-invalid!")).toBe("Custom");
  });
  it("labels the menu and its failure in the current interface language", () => {
    expect(localeMenuCopy("fi-FI").label).toBe("Käyttöliittymän kieli");
    expect(localeMenuCopy("en-US").failed).toBe("Unable to change the language. Try again.");
  });
});
