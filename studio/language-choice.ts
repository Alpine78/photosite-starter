/**
 * Document language as a choice of the configured authoring languages (AB#427).
 *
 * The choice lives in the input only. A schema `options.list` would make Sanity add its
 * own allowed-values rule, so a stored language outside today's configuration would turn
 * invalid; here it stays valid under the schema's own pattern and is shown as an extra
 * choice instead of disappearing.
 */

type FieldShape = { readonly jsonType?: string; readonly options?: unknown };

/** A string field named `language`, at any depth, that does not already offer a list. */
export function offersLanguageChoice(path: readonly unknown[], schemaType: FieldShape, languages: readonly string[]): boolean {
  if (languages.length === 0 || path[path.length - 1] !== "language" || schemaType.jsonType !== "string") return false;
  const options = schemaType.options;
  return !(options && typeof options === "object" && "list" in options);
}

/** Configured languages first, then a stored value the configuration no longer lists. */
export function languageChoiceOptions(languages: readonly string[], value: string | undefined): string[] {
  return value && !languages.includes(value) ? [...languages, value] : [...languages];
}

/** The language named in the interface language ("Suomi"/"Englanti", "Finnish"/"English"). */
export function languageChoiceName(code: string, interfaceLocale: string): string {
  try {
    const name = new Intl.DisplayNames([interfaceLocale], { type: "language" }).of(code);
    if (name && name !== code) return name.charAt(0).toLocaleUpperCase(interfaceLocale) + name.slice(1);
  } catch { /* an invalid stored code is shown as written */ }
  return code;
}
