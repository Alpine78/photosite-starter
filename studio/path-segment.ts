/**
 * "Generate from title" for a page's path segment (AB#427).
 *
 * The field stays a plain string: switching to Sanity's `slug` type would change the stored
 * shape and need a data migration. Nothing here imports the SDK, so the rules are testable
 * on their own and the presentational button stays free of it.
 */

export const MAX_GENERATED_PATH_SEGMENT_LENGTH = 96;

/** Letters that Unicode decomposition does not reduce to a base letter. */
const SPECIAL_LETTERS: Readonly<Record<string, string>> = {
  ß: "ss", æ: "ae", œ: "oe", ø: "o", đ: "d", ð: "d", þ: "th", ł: "l", ı: "i",
};

/**
 * The lowercase-hyphen form every path-segment validator accepts, or "" when no letter or
 * digit remains. Accented letters keep their base letter (ä→a, ö→o, å→a); every other
 * character separates words. A long value is cut at the last word boundary within the
 * limit, and a single word longer than the limit at the limit itself.
 */
export function pathSegmentFromTitle(text: string): string {
  const words = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[ßæœøđðþłı]/gu, (letter) => SPECIAL_LETTERS[letter] ?? letter)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (words.length <= MAX_GENERATED_PATH_SEGMENT_LENGTH) return words;
  const head = words.slice(0, MAX_GENERATED_PATH_SEGMENT_LENGTH + 1);
  const boundary = head.lastIndexOf("-");
  return (boundary > 0 ? head.slice(0, boundary) : head.slice(0, MAX_GENERATED_PATH_SEGMENT_LENGTH)).replace(/-+$/, "");
}

export type PathSegmentSource = Readonly<{
  /** The document field the segment is generated from. */
  field: "title" | "name";
  /** The published-URL freeze in `content-placement-validation.ts` covers this type. */
  fixedOncePublished: boolean;
}>;

/** Service slugs carry no redirect history and stay editable after publication (`service.ts`). */
export const PATH_SEGMENT_SOURCES: Readonly<Record<string, PathSegmentSource>> = {
  article: { field: "title", fixedOncePublished: true },
  gallery: { field: "title", fixedOncePublished: true },
  service: { field: "name", fixedOncePublished: false },
};

/** Only a document's own top-level `slug` string; gallery section and category segments stay manual. */
export function isPathSegmentField(path: readonly unknown[], schemaType: { readonly jsonType?: string }): boolean {
  return path.length === 1 && path[0] === "slug" && schemaType.jsonType === "string";
}

export function pathSegmentSourceFor(documentType: unknown): PathSegmentSource | undefined {
  return typeof documentType === "string" && Object.hasOwn(PATH_SEGMENT_SOURCES, documentType)
    ? PATH_SEGMENT_SOURCES[documentType]
    : undefined;
}

/**
 * Whether a published counterpart exists right now. Sanity reports `published: null` until
 * its first answer arrives, so "pending" is not "unpublished". This sees the current
 * published document only, not whether the document was ever published and later unpublished.
 */
export type Publication = "pending" | "published" | "unpublished";

export type GenerateState = Readonly<{ hidden: boolean; disabled: boolean; generated: string }>;

export function generateState(input: Readonly<{
  value: string | undefined;
  sourceText: unknown;
  readOnly: boolean;
  fixedOncePublished: boolean;
  publication: Publication;
}>): GenerateState {
  const generated = typeof input.sourceText === "string" ? pathSegmentFromTitle(input.sourceText) : "";
  const hidden = input.fixedOncePublished && input.publication !== "unpublished";
  return { hidden, disabled: input.readOnly || generated === "" || generated === input.value, generated };
}

export function pathSegmentCopy(locale: string, field: PathSegmentSource["field"]): string {
  const finnish = /^fi(?:-|$)/.test(locale);
  if (field === "name") return finnish ? "Luo nimestä" : "Generate from name";
  return finnish ? "Luo otsikosta" : "Generate from title";
}
