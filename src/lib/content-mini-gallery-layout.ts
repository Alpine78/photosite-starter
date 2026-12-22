import {
  groupJustifiedRows,
  JUSTIFIED_BANDS,
  JUSTIFIED_GAP_REM,
  JUSTIFIED_MAX_HEIGHT_REM,
  JUSTIFIED_TAIL_HEIGHT_REM,
  type JustifiedRow,
} from "@/lib/gallery-justified";
import {
  computeJustifiedLayout,
  type JustifiedLayoutItem,
} from "@/lib/gallery-justified-layout";

/** An explicit tested root-font bound, not an assumption about browser defaults. */
export const MINI_JUSTIFIED_ROOT_CEILING_PX = 32;
/** Full captions and keyboard triggers must not be squeezed into image slivers. */
export const MINI_JUSTIFIED_MIN_CELL_REM = 3;

/** Reuse curated row grouping over runs separated by small native renditions. */
function rowsForBand(
  items: readonly JustifiedLayoutItem[],
  band: (typeof JUSTIFIED_BANDS)[number],
  fittedRootFontPx?: number,
): JustifiedRow[] {
  const ratios = items.map(({ media }) => media.rendition.width / media.rendition.height);
  const isolated = new Set<number>();
  items.forEach(({ media }, index) => {
    const { width, height } = media.rendition;
    // Keep renditions that cannot reach the minimum cell size out of shared rows.
    const isolate = fittedRootFontPx === undefined
      ? height < JUSTIFIED_MAX_HEIGHT_REM * MINI_JUSTIFIED_ROOT_CEILING_PX
      : Math.min(width, height) < MINI_JUSTIFIED_MIN_CELL_REM * fittedRootFontPx;
    if (isolate) isolated.add(index);
  });

  const singleton = (index: number): JustifiedRow =>
    ({ start: index, count: 1, ratio: ratios[index], closed: true });
  const groupRuns = () => {
    const rows: JustifiedRow[] = [];
    let runStart = 0;
    const flush = (end: number) => {
      for (const row of groupJustifiedRows(ratios.slice(runStart, end), band.maxContainerRem)) {
        rows.push({ ...row, start: row.start + runStart });
      }
    };
    for (let index = 0; index < items.length; index += 1) {
      if (!isolated.has(index)) continue;
      flush(index);
      rows.push(singleton(index));
      runStart = index + 1;
    }
    flush(items.length);
    return rows;
  };

  const rowIndices = (row: JustifiedRow) => Array.from({ length: row.count }, (_, index) => row.start + index);
  const narrowIndices = (row: JustifiedRow) => {
    if (row.count === 1) return [];
    const gap = Math.min(JUSTIFIED_GAP_REM, band.minContainerRem / (2 * row.count));
    const indices = rowIndices(row);
    const intrinsicCap = fittedRootFontPx === undefined ? Infinity
      : Math.min(...indices.map((index) => items[index].media.rendition.height)) / fittedRootFontPx;
    const height = Math.min(row.closed ? JUSTIFIED_MAX_HEIGHT_REM : JUSTIFIED_TAIL_HEIGHT_REM,
      (band.minContainerRem - (row.count - 1) * gap) / row.ratio, intrinsicCap);
    return indices.filter((index) => ratios[index] * height < MINI_JUSTIFIED_MIN_CELL_REM);
  };

  let rows = groupRuns();
  if (fittedRootFontPx === undefined) {
    return rows.flatMap((row) => narrowIndices(row).length > 0
      ? rowIndices(row).map(singleton)
      : [row]);
  }

  // Only shared rows can add new singletons, so each pass removes at least one candidate.
  while (true) {
    const tooNarrow = rows.flatMap(narrowIndices);
    if (tooNarrow.length === 0) return rows;
    tooNarrow.forEach((index) => isolated.add(index));
    rows = groupRuns();
  }
}

/** Small sets render whole, with one DOM occurrence per image at every band. */
export function miniGalleryJustifiedLayout(
  items: readonly JustifiedLayoutItem[],
  /** Opt into checking cell widths at the intrinsic-bounded row height (AB#434). */
  fittedRootFontPx?: number,
) {
  return computeJustifiedLayout(items, undefined, {
    rowsByBand: JUSTIFIED_BANDS.map((band) => rowsForBand(items, band, fittedRootFontPx)),
    boundToIntrinsicSize: true,
    fullRowSingletons: true,
  });
}
