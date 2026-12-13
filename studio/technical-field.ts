/**
 * Compact presentation of technical identifiers and generated ordering keys (AB#301).
 *
 * Presentation only: stored field names, values, validators and references stay as they
 * are. The values themselves can still be legacy-derived until the separate identity
 * retirement (ADR-0030/0031) runs; this module only stops them dominating daily editing.
 * No SDK import, so the rules are testable on their own.
 */

/** Marker the Studio schema transform puts in a field's `options`; never stored. */
export const TECHNICAL_OPTION = "photositeTechnical";

export type TechnicalKind = "identifier" | "generated";

export function technicalKindOf(schemaType: { readonly options?: unknown }): TechnicalKind | undefined {
  const options = schemaType.options;
  if (!options || typeof options !== "object" || !(TECHNICAL_OPTION in options)) return undefined;
  const kind = (options as Record<string, unknown>)[TECHNICAL_OPTION];
  return kind === "identifier" || kind === "generated" ? kind : undefined;
}

export const isPopulated = (value: unknown): value is string => typeof value === "string" && value !== "";

export type CompactInput = Readonly<{
  kind: TechnicalKind;
  value: unknown;
  /** Identifiers only: `undefined` while Sanity has not answered, `null` when nothing is published. */
  published: Readonly<Record<string, unknown>> | null | undefined;
  fieldName: string;
  validationCount: number;
  /** The field has been focused in this form, by the editor or by Sanity on request. */
  engaged: boolean;
}>;

/**
 * Whether the field may show as a compact row. Anything that needs the editor's attention
 * keeps the ordinary input: a validation message, focus, a value that differs from the
 * published one, or a publication state that is not yet known.
 */
export function showsCompact(input: CompactInput): boolean {
  if (!isPopulated(input.value) || input.validationCount > 0 || input.engaged) return false;
  if (input.kind === "generated") return true;
  return input.published?.[input.fieldName] === input.value;
}

export type Revealed = "never" | "open" | "closed";
export type DisclosureView = "default" | Readonly<{ open: boolean; canHide: boolean }>;

/**
 * What the field renders. Until the editor first opens the row, a field that needs
 * attention renders Sanity's ordinary field. Once opened, it keeps the disclosure
 * structure for good, so a focused input is never remounted while the editor types; it
 * stays open, without a hide button, while it is focused or needs attention.
 */
export function disclosureView(input: Readonly<{ revealed: Revealed; compact: boolean; focused: boolean }>): DisclosureView {
  if (input.revealed === "never") return input.compact ? { open: false, canHide: true } : "default";
  const pinned = !input.compact || input.focused;
  return { open: input.revealed === "open" || pinned, canHide: !pinned };
}

export function technicalFieldCopy(locale: string, kind: TechnicalKind) {
  const finnish = /^fi(?:-|$)/.test(locale);
  return {
    note: kind === "identifier"
      ? finnish ? "Sama kuin julkaistussa versiossa. Pysyvää tunnistetta ei vaihdeta." : "Same as the published version. A permanent identifier is not changed."
      : finnish ? "Generoitu automaattisesti, ei muokattavissa." : "Generated automatically; not editable.",
    show: finnish ? "Näytä" : "Show",
    hide: finnish ? "Piilota" : "Hide",
  };
}
