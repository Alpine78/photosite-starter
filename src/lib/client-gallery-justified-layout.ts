import { miniGalleryJustifiedLayout } from "@/lib/content-mini-gallery-layout";

/** The browser default root font size: one rem of the engine's row height is 16 CSS pixels. */
export const CLIENT_GALLERY_ROOT_FONT_PX = 16;

/**
 * Equal-height rows for a client delivery page (AB#434), from each image's declared pixel
 * size. It is the inline-set variant of the justified engine: a row's height never exceeds
 * its smallest image's own height. At the default root font, tiny renditions get their own
 * rows and the fitted height determines whether every image in a shared row is wide enough.
 */
export function clientGalleryJustifiedLayout(images: readonly { readonly width: number; readonly height: number }[]) {
  return miniGalleryJustifiedLayout(
    images.map(({ width, height }) => ({ media: { rendition: { width, height } } })),
    CLIENT_GALLERY_ROOT_FONT_PX,
  );
}
