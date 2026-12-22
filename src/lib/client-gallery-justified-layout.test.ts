import { describe, expect, it } from "vitest";
import { clientGalleryJustifiedLayout } from "./client-gallery-justified-layout";
import { miniGalleryJustifiedLayout } from "./content-mini-gallery-layout";

const size = (width: number, height: number) => ({ width, height });
const rowSizes = (rows: readonly { readonly count: number }[]) => rows.map((row) => row.count);

describe("client delivery justified rows (AB#434)", () => {
  // Alternating mid-resolution landscapes and portraits: valid web copies, shorter than 512px.
  const midResolution = Array.from({ length: 8 }, (_, index) => index % 2 === 0 ? size(640, 480) : size(320, 480));

  it("keeps mid-resolution photographs in shared rows at every band", () => {
    for (const rows of clientGalleryJustifiedLayout(midResolution).rowsByBand) {
      expect(rows.some((row) => row.count > 1)).toBe(true);
      expect(rows.flatMap((row) => Array.from({ length: row.count }, (_, i) => row.start + i)))
        .toEqual(midResolution.map((_, index) => index));
    }
  });

  it("shares rows at every band when the fitted height is below 256px", () => {
    const images = Array.from({ length: 8 }, (_, index) => index % 2 === 0 ? size(384, 240) : size(240, 360));
    const { rowsByBand, styles } = clientGalleryJustifiedLayout(images);
    for (const rows of rowsByBand) {
      expect(rows.some((row) => row.count > 1)).toBe(true);
    }
    expect(rowSizes(rowsByBand.at(-1)!)).toEqual([4, 4]);
    expect(styles[0]["--j3-width"]).toContain("240px");
  });

  it("would otherwise isolate each of them under the larger tested root-font ceiling", () => {
    for (const rows of miniGalleryJustifiedLayout(midResolution.map(({ width, height }) => ({ media: { rendition: { width, height } } }))).rowsByBand) {
      expect(rowSizes(rows).every((count) => count === 1)).toBe(true);
    }
  });

  it("still isolates a tiny image so it cannot collapse its neighbours", () => {
    const images = [size(1536, 1024), size(2048, 1), size(1024, 1536), size(32, 24), size(1, 2048), size(1536, 1024), size(1254, 1254)];
    for (const rows of clientGalleryJustifiedLayout(images).rowsByBand) {
      for (const index of [1, 3, 4]) expect(rows.find((row) => row.start <= index && row.start + row.count > index)?.count).toBe(1);
      expect(rows.some((row) => row.count > 1)).toBe(true);
    }
  });

  it("bounds a shared row by its smallest image's own height", () => {
    const { styles } = clientGalleryJustifiedLayout([size(640, 480), size(320, 300)]);
    expect(styles[0]["--j3-width"]).toContain("300px");
  });

  it("keeps compatible photos together when a narrow portrait gets its own row", () => {
    const images = [size(1536, 1024), size(1024, 1536), size(256, 2048)];
    for (const rows of clientGalleryJustifiedLayout(images).rowsByBand) {
      expect(rows.map(({ start, count }) => [start, count])).toEqual([[0, 2], [2, 1]]);
    }
  });

  it("covers every index once in order when regrouping exposes another narrow cell", () => {
    const images = [
      size(1920, 500), size(240, 1000), size(256, 2048), size(32, 24),
      size(1536, 1024), size(1024, 1536),
    ];
    const { rowsByBand } = clientGalleryJustifiedLayout(images);
    for (const rows of rowsByBand) {
      expect(rows.flatMap((row) => Array.from({ length: row.count }, (_, i) => row.start + i)))
        .toEqual(images.map((_, index) => index));
    }
    // At the widest band, removing the first outlier leaves a 12rem tail,
    // where the 240px portrait falls below 3rem and needs its own row as well.
    expect(rowSizes(rowsByBand.at(-1)!)).toEqual([1, 1, 1, 1, 2]);
  });
});
