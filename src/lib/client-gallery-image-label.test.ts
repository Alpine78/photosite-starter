import { describe, expect, it } from "vitest";
import { getBuiltInLabels } from "@/lib/deployment-config";
import { clientGalleryImageLabel } from "./client-gallery-image-label";

describe("clientGalleryImageLabel", () => {
  it("fills the position and total", () => {
    expect(clientGalleryImageLabel("Photo {n} of {total}", 3, 200)).toBe("Photo 3 of 200");
    expect(clientGalleryImageLabel("Kuva {n} / {total}", 12, 16)).toBe("Kuva 12 / 16");
  });
  it("does not interpret replacement patterns in the template", () => {
    expect(clientGalleryImageLabel("$& {n}/{total}", 1, 2)).toBe("$& 1/2");
  });
  it("is defined in every built-in language and always carries both placeholders", () => {
    for (const locale of ["fi", "en-GB"]) {
      const template = getBuiltInLabels(locale).clientGallery.imageLabel;
      expect(template).toContain("{n}"); expect(template).toContain("{total}");
      expect(clientGalleryImageLabel(template, 1, 1).trim()).not.toBe("");
    }
  });
});
