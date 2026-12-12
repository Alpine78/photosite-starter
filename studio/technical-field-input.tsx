import { useState } from "react";
import { useFormValue, type FieldProps, type StringFieldProps } from "sanity";
import { WithPublication } from "./publication";
import { disclosureView, showsCompact, technicalFieldCopy, type Revealed, type TechnicalKind } from "./technical-field";
import { TechnicalFieldDisclosure } from "./technical-field-disclosure";

type Props = Readonly<{ field: FieldProps; kind: TechnicalKind; locale: string }>;

/**
 * A technical identifier or generated ordering key shown as a compact row when nothing
 * needs the editor's attention (AB#301); otherwise Sanity's ordinary field, unchanged.
 */
export function TechnicalField({ field, kind, locale }: Props) {
  const documentType = useFormValue(["_type"]);
  const documentId = useFormValue(["_id"]);
  if (kind === "generated" || typeof documentType !== "string") {
    return <Compactable field={field} kind={kind} locale={locale} published={undefined} />;
  }
  return (
    <WithPublication documentId={documentId} documentType={documentType}>
      {(state) => <Compactable field={field} kind={kind} locale={locale} published={state?.ready ? state.published : undefined} />}
    </WithPublication>
  );
}

function Compactable({ field, kind, locale, published }: Props & Readonly<{ published: Readonly<Record<string, unknown>> | null | undefined }>) {
  const focused = Boolean((field as StringFieldProps).inputProps?.focused);
  // A field focused before it was ever collapsed (by the editor, or by Sanity on a
  // validation click) keeps the ordinary field for the rest of this form.
  const [engaged, setEngaged] = useState(focused);
  const [revealed, setRevealed] = useState<Revealed>("never");
  // Recorded during render (React's pattern for state derived from props), not in an effect.
  if (focused && !engaged) setEngaged(true);
  const compact = showsCompact({
    kind, value: field.value, published, fieldName: field.name,
    validationCount: field.validation.length, engaged: revealed === "never" && (engaged || focused),
  });
  const view = disclosureView({ revealed, compact, focused });
  if (view === "default") return field.renderDefault(field);
  const copy = technicalFieldCopy(locale, kind);
  return (
    <TechnicalFieldDisclosure title={field.title ?? field.name} note={copy.note} showLabel={copy.show} hideLabel={copy.hide}
      open={view.open} canHide={view.canHide} onToggle={() => { setRevealed(view.open ? "closed" : "open"); }}>
      {view.open ? field.renderDefault(field) : null}
    </TechnicalFieldDisclosure>
  );
}
