import type { SchemaFieldDefinition, SchemaTypeDefinition } from "../sanity/schemas/schema-types";
import { TECHNICAL_OPTION, isPopulated, type TechnicalKind } from "./technical-field";

type Technical = Readonly<{ kind: TechnicalKind; title?: string }>;
const technicalFields: Readonly<Record<string, Readonly<Record<string, Technical>>>> = {
  article: { contentId: { kind: "identifier", title: "Content identifier" }, endGalleryId: { kind: "identifier", title: "Article gallery identifier" } },
  gallery: { contentId: { kind: "identifier", title: "Content identifier" } },
  category: { categoryId: { kind: "identifier", title: "Category identifier" } },
  keyword: { keywordId: { kind: "identifier", title: "Keyword identifier" } },
  media: { mediaId: { kind: "identifier", title: "Media identifier" } },
  galleryPlacement: {
    placementId: { kind: "identifier", title: "Image occurrence identifier" },
    // Written by the owner-run `npm run recompute:shuffled-order`, never authored.
    shuffledOrder: { kind: "generated" },
    shuffledOrderSeed: { kind: "generated" },
  },
  articleEndGalleryPlacement: { placementId: { kind: "identifier", title: "Image occurrence identifier" } },
};
type StudioField = SchemaFieldDefinition & {
  readonly hidden?: (context: { readonly value?: unknown }) => boolean;
};
type StudioSchema = SchemaTypeDefinition & { readonly fields: readonly StudioField[] };

const hiddenWhenEmpty = ({ value }: { readonly value?: unknown }) => !isPopulated(value);

/**
 * Studio presentation only (AB#301): technical fields move to the end of the form and are
 * marked so the localized field wrapper can show them as a compact row. Stored field names,
 * values, validators and references stay intact. A generated key is hidden while empty.
 */
export function withTechnicalIdentifiers(schema: StudioSchema): StudioSchema {
  if (schema.type !== "document" || !Object.hasOwn(technicalFields, schema.name)) return schema;
  const fields = technicalFields[schema.name];
  const technical = schema.fields.filter(({ name }) => Object.hasOwn(fields, name));
  if (!technical.length || technical.some((field) => field.options && TECHNICAL_OPTION in field.options)) return schema;
  return { ...schema,
    fields: [
      ...schema.fields.filter(({ name }) => !Object.hasOwn(fields, name)),
      ...technical.map((field) => {
        const { kind, title } = fields[field.name];
        return {
          ...field,
          title: title ?? field.title,
          options: { ...field.options, [TECHNICAL_OPTION]: kind },
          ...(kind === "generated" ? { hidden: hiddenWhenEmpty } : {}),
        };
      }),
    ],
  };
}
