/**
 * Positional label for a client gallery image without authored alternative text
 * (AB#433). It identifies the image; it does not describe it, and it is never empty.
 */
export function clientGalleryImageLabel(template: string, position: number, total: number): string {
  return template.replace("{n}", () => String(position)).replace("{total}", () => String(total));
}
