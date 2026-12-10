import type { ReactNode } from "react";
import { getPublishedId, set, useEditState, useFormValue, type StringInputProps } from "sanity";
import { generateState, pathSegmentCopy, pathSegmentSourceFor, type PathSegmentSource, type Publication } from "./path-segment";
import { PathSegmentGenerate } from "./path-segment-button";

type Props = Readonly<{ input: StringInputProps; locale: string; children: ReactNode }>;

/**
 * A document's `slug` field with "Generate from title" (AB#427). Other documents that
 * happen to have a `slug` field get their default input unchanged.
 */
export function PathSegmentField({ input, locale, children }: Props) {
  const documentType = useFormValue(["_type"]);
  const source = pathSegmentSourceFor(documentType);
  if (!source || typeof documentType !== "string") return <>{children}</>;
  return source.fixedOncePublished
    ? <FixedOncePublished input={input} locale={locale} source={source} documentType={documentType}>{children}</FixedOncePublished>
    : <Generator input={input} locale={locale} source={source} publication="unpublished">{children}</Generator>;
}

/** Articles and galleries: their address is fixed once published, so a published one gets no button. */
function FixedOncePublished({ documentType, ...props }: Props & Readonly<{ source: PathSegmentSource; documentType: string }>) {
  const id = useFormValue(["_id"]);
  if (typeof id !== "string") return <>{props.children}</>;
  return <WithPublication {...props} publishedId={getPublishedId(id)} documentType={documentType} />;
}

function WithPublication({ publishedId, documentType, ...props }: Props & Readonly<{ source: PathSegmentSource; publishedId: string; documentType: string }>) {
  // `useEditState` is marked internal in Sanity 6.18; it is the Studio's own draft/published pair.
  const state = useEditState(publishedId, documentType);
  const publication: Publication = !state.ready ? "pending" : state.published ? "published" : "unpublished";
  return <Generator {...props} publication={publication} />;
}

function Generator({ input, locale, source, publication, children }: Props & Readonly<{ source: PathSegmentSource; publication: Publication }>) {
  const sourceText = useFormValue([source.field]);
  const state = generateState({
    value: input.value, sourceText, readOnly: Boolean(input.readOnly),
    fixedOncePublished: source.fixedOncePublished, publication,
  });
  if (state.hidden) return <>{children}</>;
  return (
    <PathSegmentGenerate label={pathSegmentCopy(locale, source.field)} disabled={state.disabled}
      onGenerate={() => { input.onChange(set(state.generated)); }}>
      {children}
    </PathSegmentGenerate>
  );
}
