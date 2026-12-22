import type { LightboxSlide } from "@/lib/lightbox-slides";

/** Only presentation data crosses into the customer page. */
export type ClientGalleryView = Readonly<{
  title?: string;
  images: readonly LightboxSlide[];
}> & Readonly<
  // `zipBytes` is the whole package's verified size, set together with `zipUrl` (AB#435).
  { kind: "web"; zipUrl?: string; zipBytes?: number; availableUntil?: string; description?: string; galleryDate?: string } |
  { kind: "legacy"; zipUrl?: string }
>;
