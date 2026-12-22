import type { CSSProperties } from "react";
import { GalleryLightboxTrigger } from "@/components/gallery-lightbox";
import { clientGalleryJustifiedLayout } from "@/lib/client-gallery-justified-layout";
import "@/components/gallery-justified.css";
import "@/components/client-gallery-justified.css";

/** What the delivery page needs of one image: identity, bytes, true pixel size and a name. */
export type ClientGalleryJustifiedImage = {
  readonly itemId: string;
  readonly src: string;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
};

/**
 * Equal-height rows for a client delivery page (AB#434).
 *
 * It reuses the justified row engine and its styles, in the variant bounded by each
 * image's own pixel size, so a row never scales a photograph beyond its intrinsic
 * resolution and nothing is cropped or stretched: every cell has the image's native
 * ratio. The layout is computed on the server from the declared dimensions alone, so
 * the rows are right without JavaScript and need no measurement after hydration.
 * Photographs are served as the page's own public files, not through the optimizer.
 */
export function ClientGalleryJustifiedList({ images }: { images: readonly ClientGalleryJustifiedImage[] }) {
  const layout = clientGalleryJustifiedLayout(images);
  return <div className="gallery-justified client-gallery-justified">
    <ul className="gallery-justified__list">
      {images.map((image, index) => <li key={image.itemId} className="gallery-justified__item"
        style={{ ...layout.styles[index], "--client-image-ratio": `${image.width} / ${image.height}` } as CSSProperties}>
        <div className="client-gallery-justified__picture">
          <GalleryLightboxTrigger itemId={image.itemId} index={index} label={image.alt || `${index + 1}`}>
            {/* Full-frame web copies; ADR-0028 also permits the retained original JPEGs. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.src} alt={image.alt} width={image.width} height={image.height} className="block h-auto w-full" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
          </GalleryLightboxTrigger>
        </div>
      </li>)}
    </ul>
  </div>;
}
