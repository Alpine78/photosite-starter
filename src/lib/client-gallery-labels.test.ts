import { describe, expect, it } from "vitest";
import { getBuiltInLabels } from "@/lib/deployment-config";
import { fillClientGalleryLabel, formatDownloadSize, mailtoHref, pluralClientGalleryLabel, splitClientGalleryLabel } from "./client-gallery-labels";

describe("client gallery labels (AB#435)", () => {
  it("fills placeholders literally and leaves unknown ones", () => {
    expect(fillClientGalleryLabel("Ask at {email}.", { email: "a$&b@example.test" })).toBe("Ask at a$&b@example.test.");
    expect(fillClientGalleryLabel("{missing}", {})).toBe("{missing}");
  });

  it("chooses the plural form per locale", () => {
    for (const [locale, one, many] of [
      ["fi", "1 täysikokoinen JPEG-kuva, ZIP", "16 täysikokoista JPEG-kuvaa, ZIP"],
      ["en-GB", "1 full-size JPEG photo, ZIP", "16 full-size JPEG photos, ZIP"],
    ] as const) {
      const { zipContents } = getBuiltInLabels(locale).clientGallery;
      expect(pluralClientGalleryLabel(zipContents, 1, locale)).toBe(one);
      expect(pluralClientGalleryLabel(zipContents, 16, locale)).toBe(many);
    }
  });

  it("splits a template around one placeholder", () => {
    expect(splitClientGalleryLabel("Kuvannut {name}", "name")).toEqual(["Kuvannut ", ""]);
    expect(splitClientGalleryLabel("Voit katsella {date} asti.", "date")).toEqual(["Voit katsella ", " asti."]);
    expect(splitClientGalleryLabel("No marker", "date")).toEqual(["No marker", ""]);
  });
});

describe("download size (AB#435)", () => {
  // Binary units: 1 MB = 1024 × 1024 bytes, 1 GB = 1024 MB (owner decision).
  it.each([
    [393, "0,1 MB", "0.1 MB"],
    [1_234_567, "1,2 MB", "1.2 MB"],
    [45_600_000, "43 MB", "43 MB"],
    [10 * 1024 * 1024, "10 MB", "10 MB"],
    [999 * 1024 * 1024, "999 MB", "999 MB"],
    // Would round to 1000 MB: the next unit instead.
    [999.6 * 1024 * 1024, "1 GB", "1 GB"],
    [1_430_000_000, "1,3 GB", "1.3 GB"],
    [1.5 * 1024 ** 3, "1,5 GB", "1.5 GB"],
    [12_345_000_000, "11 GB", "11 GB"],
  ])("%d bytes reads %s / %s", (bytes, finnish, english) => {
    expect(formatDownloadSize(bytes, "fi")).toBe(finnish);
    expect(formatDownloadSize(bytes, "en-GB")).toBe(english);
  });

  it("puts the size after the package description", () => {
    const { zipCaption, zipContents } = getBuiltInLabels("fi").clientGallery;
    const contents = pluralClientGalleryLabel(zipContents, 16, "fi");
    expect(fillClientGalleryLabel(zipCaption, { contents, size: formatDownloadSize(1.4 * 1024 ** 3, "fi") })).toBe("16 täysikokoista JPEG-kuvaa, ZIP 1,4 GB");
  });
});

describe("removal mailto link (AB#435)", () => {
  it("keeps a mailbox with URI delimiters one address", () => {
    expect(mailtoHref("hello@example.test")).toBe("mailto:hello@example.test");
    expect(mailtoHref("a#b?c%d@example.test")).toBe("mailto:a%23b%3Fc%25d@example.test");
  });
});
