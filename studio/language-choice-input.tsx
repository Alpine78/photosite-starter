import { useId, type ComponentProps } from "react";
import { Flex, Radio, Text } from "@sanity/ui";
import { languageChoiceName, languageChoiceOptions } from "./language-choice";

export type LanguageChoiceProps = {
  label: string;
  value: string | undefined;
  languages: readonly string[];
  interfaceLocale: string;
  readOnly: boolean;
  onSelect(language: string): void;
  /** Sanity's element props for the field's first control: label target, help, focus tracking. */
  describedBy?: string;
  inputId?: string;
  // Typed from the control: the journey type check sees the app's and the Studio's React types.
  inputRef?: ComponentProps<typeof Radio>["ref"];
  onFocus?: ComponentProps<typeof Radio>["onFocus"];
  onBlur?: ComponentProps<typeof Radio>["onBlur"];
};

/** Studio-themed radio choice of the configured languages; presentational, no SDK import. */
export function LanguageChoice({ label, value, languages, interfaceLocale, readOnly, onSelect, describedBy, inputId, inputRef, onFocus, onBlur }: LanguageChoiceProps) {
  const name = useId();
  const options = languageChoiceOptions(languages, value);
  return (
    <Flex role="radiogroup" aria-label={label} aria-describedby={describedBy} gap={4} wrap="wrap" paddingY={1}>
      {options.map((code, index) => {
        const unlisted = !languages.includes(code);
        const text = languageChoiceName(code, interfaceLocale);
        return (
          <Flex key={code} as="label" align="center" gap={2}>
            <Radio name={name} value={code} checked={value === code} disabled={readOnly}
              id={index === 0 ? inputId : undefined} ref={index === 0 ? inputRef : undefined}
              onFocus={onFocus} onBlur={onBlur} onChange={() => { onSelect(code); }} />
            <Text size={1}>{unlisted && text !== code ? `${text} (${code})` : text}</Text>
          </Flex>
        );
      })}
    </Flex>
  );
}
