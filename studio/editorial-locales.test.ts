import { describe, expect, it } from "vitest";
import english from "./locales/en-us";
import { editorialLocaleBundlesFor, languageTitleKey, languageTitleResources } from "./editorial-locales";

describe("editorial structure translations", () => {
  it("names each configured language in the bundle's language, falling back to the code", () => {
    expect(languageTitleResources("en-US", ["fi", "en"])).toEqual({ [languageTitleKey("fi")]: "Finnish", [languageTitleKey("en")]: "English" });
    expect(languageTitleResources("fi-FI", ["fi", "en"])).toEqual({ [languageTitleKey("fi")]: "Suomi", [languageTitleKey("en")]: "Englanti" });
    expect(languageTitleResources("fi-FI", ["not a code"])).toEqual({ [languageTitleKey("not a code")]: "not a code" });
  });
  it("keeps every static key and adds the configured language titles to both bundles", async () => {
    for (const bundle of editorialLocaleBundlesFor(["fi", "en"])) {
      const resources = await (bundle.resources as () => Promise<Record<string, string>>)();
      expect(Object.keys(resources)).toEqual(expect.arrayContaining([...Object.keys(english), languageTitleKey("fi"), languageTitleKey("en")]));
      expect(resources["structure.all-languages.title"], bundle.locale).toBeTruthy();
    }
  });
});
