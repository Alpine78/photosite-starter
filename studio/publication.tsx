import type { ReactNode } from "react";
import { getPublishedId, useEditState } from "sanity";

/** `published` is the current published document; `ready: false` until Sanity has answered. */
export type PublicationState = Readonly<{ ready: boolean; published: Readonly<Record<string, unknown>> | null }>;

type Props = Readonly<{
  documentId: unknown;
  documentType: string;
  /** Called with `undefined` when the form has no document id to look up. */
  children(state: PublicationState | undefined): ReactNode;
}>;

/**
 * The published counterpart of the document being edited, for drafts and release versions
 * alike. It reports only whether a published version exists now, not publication history.
 */
export function WithPublication({ documentId, documentType, children }: Props) {
  if (typeof documentId !== "string") return <>{children(undefined)}</>;
  return <Lookup publishedId={getPublishedId(documentId)} documentType={documentType}>{children}</Lookup>;
}

function Lookup({ publishedId, documentType, children }: Readonly<{ publishedId: string; documentType: string; children: Props["children"] }>) {
  // `useEditState` is marked internal in Sanity 6.18; it is the Studio's own draft/published pair.
  const state = useEditState(publishedId, documentType);
  return <>{children({ ready: state.ready, published: state.published as PublicationState["published"] })}</>;
}
